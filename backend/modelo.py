"""Parte do backend que carrega e usa o modelo de machine learning."""

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

PASTA_PROJETO = Path(__file__).resolve().parent.parent
PASTA_MODELOS = PASTA_PROJETO / "models"

# Este é o modelo que a API usa: o pipeline (padronização + KNN) treinado no Colab
ARQUIVO_MODELO = PASTA_PROJETO / "modelo_treinado" / "authentica.joblib"
ARQUIVO_INFO = PASTA_MODELOS / "modelo_info.json"

# As 4 medidas que o modelo recebe, sempre nesta ordem
COLUNAS_ENTRADA = ["variance", "skewness", "curtosis", "entropy"]

# Tradução das classes do dataset: 0 = autêntica, 1 = falsa
NOMES_DAS_CLASSES = {0: "Autêntica", 1: "Falsa"}


class ClassificadorCedulas:
    """Classe que deixa o modelo fácil de usar pelo resto da API.

    O modelo é carregado uma única vez, quando a API inicia.
    """

    def __init__(
        self,
        caminho_modelo: Path = ARQUIVO_MODELO,
        treino: pd.DataFrame | None = None,
    ) -> None:
        if not caminho_modelo.exists():
            raise FileNotFoundError(
                f"Modelo não encontrado em {caminho_modelo}. "
                "Coloque o arquivo authentica.joblib exportado pelo Colab nessa pasta."
            )
        self.modelo = joblib.load(caminho_modelo)
        self.treino = treino
        self.algoritmo = self._ler_algoritmo()
        self.limites_de_distancia = self._ler_limites_de_distancia()

    def classificar(self, medidas: dict[str, float]) -> dict:
        """Recebe as 4 medidas da cédula e devolve a classificação com as evidências."""
        entrada = pd.DataFrame([medidas], columns=COLUNAS_ENTRADA)

        classe = int(self.modelo.predict(entrada)[0])
        confianca = float(self.modelo.predict_proba(entrada)[0][classe])

        analise = {
            "classe": classe,
            "classificacao": NOMES_DAS_CLASSES[classe],
            "confianca": confianca,
        }
        analise.update(self._analisar_vizinhos(entrada))
        return analise

    def _analisar_vizinhos(self, entrada: pd.DataFrame) -> dict:
        """Mostra quão parecida a cédula é com as cédulas usadas no treino.

        O KNN decide olhando os vizinhos mais próximos, e a distância até eles é
        a informação que a probabilidade não dá: neste dataset a probabilidade
        fica em 100% quase sempre, mas a distância varia de cédula para cédula.
        Distância pequena = cédula parecida com as conhecidas; distância grande =
        cédula fora do padrão, e aí a resposta merece desconfiança.
        """
        if not hasattr(self.modelo, "steps"):
            return {}

        final = self.modelo[-1]
        if not hasattr(final, "kneighbors"):
            return {}

        entrada_padronizada = self.modelo[:-1].transform(entrada)
        distancias, indices = final.kneighbors(entrada_padronizada)
        distancia_media = float(np.mean(distancias[0]))

        total = len(distancias[0])
        probabilidades = self.modelo.predict_proba(entrada)[0]
        indice_falsa = list(self.modelo.classes_).index(1)
        falsas = int(round(probabilidades[indice_falsa] * total))

        return {
            "vizinhos_autenticas": total - falsas,
            "vizinhos_falsas": falsas,
            "distancia_media": round(distancia_media, 4),
            "similaridade": self._rotulo_de_similaridade(distancia_media),
            "vizinhos": self._dados_dos_vizinhos(indices[0], distancias[0]),
        }

    def _dados_dos_vizinhos(self, indices, distancias) -> list[dict]:
        """Coordenadas e classe de cada vizinho, para desenhar no gráfico."""
        if self.treino is None:
            return []

        vizinhos = []
        for posicao, distancia in zip(indices, distancias):
            linha = self.treino.iloc[int(posicao)]
            vizinhos.append(
                {
                    "variance": round(float(linha["variance"]), 3),
                    "skewness": round(float(linha["skewness"]), 3),
                    "curtosis": round(float(linha["curtosis"]), 3),
                    "entropy": round(float(linha["entropy"]), 3),
                    "classe": int(linha["class"]),
                    "distancia": round(float(distancia), 4),
                }
            )
        return vizinhos

    def _rotulo_de_similaridade(self, distancia: float) -> str | None:
        """Traduz a distância em alta, média ou baixa.

        Os limites vêm do próprio treino: metade das cédulas conhecidas tem
        distância média abaixo de p50, e 9 de cada 10 abaixo de p90.
        """
        if not self.limites_de_distancia:
            return None

        distancias = self.limites_de_distancia
        if distancia <= distancias.get("p50", float("inf")):
            return "alta"
        if distancia <= distancias.get("p90", float("inf")):
            return "média"
        return "baixa"

    def _ler_algoritmo(self) -> str:
        """Lê o nome do algoritmo no resumo do treino (se ele existir)."""
        if ARQUIVO_INFO.exists():
            info = json.loads(ARQUIVO_INFO.read_text(encoding="utf-8"))
            return info.get("algoritmo", "desconhecido")
        return type(self.modelo[-1]).__name__

    def _ler_limites_de_distancia(self) -> dict:
        """Lê os limites p50 e p90 das distâncias do treino."""
        if not ARQUIVO_INFO.exists():
            return {}
        info = json.loads(ARQUIVO_INFO.read_text(encoding="utf-8"))
        return info.get("referencia_distancias", {})
