"""Leitura dos dados usados no treino/teste e cálculo do desempenho do modelo."""

from functools import lru_cache
from pathlib import Path

import pandas as pd
from sklearn.decomposition import PCA
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)

PASTA_PROJETO = Path(__file__).resolve().parent.parent
PASTA_MODELOS = PASTA_PROJETO / "models"

ARQUIVO_TREINO = PASTA_MODELOS / "dados_treino.csv"
ARQUIVO_TESTE = PASTA_MODELOS / "dados_teste.csv"

COLUNAS_ENTRADA = ["variance", "skewness", "curtosis", "entropy"]
COLUNA_ALVO = "class"

# O gráfico mostra as cédulas em duas dimensões que resumem as quatro medidas,
# na mesma escala que o KNN usa para comparar (padronizada)
_cache_pca: dict[int, PCA] = {}


def _pca_do_modelo(modelo) -> PCA:
    """PCA ajustado no treino já padronizado, como o modelo enxerga os dados."""
    chave = id(modelo)
    if chave not in _cache_pca:
        treino = carregar_treino()
        padronizado = modelo[:-1].transform(treino[COLUNAS_ENTRADA])
        _cache_pca[chave] = PCA(n_components=2, random_state=42).fit(padronizado)
    return _cache_pca[chave]


def projetar(modelo, medidas: dict) -> dict:
    """Leva uma cédula (4 medidas) para o plano do gráfico."""
    padronizada = modelo[:-1].transform(pd.DataFrame([medidas])[COLUNAS_ENTRADA])
    coordenadas = _pca_do_modelo(modelo).transform(padronizada)[0]
    return {
        "componente_1": round(float(coordenadas[0]), 3),
        "componente_2": round(float(coordenadas[1]), 3),
    }


def resumo_da_projecao(modelo) -> dict:
    """Quanta informação das quatro medidas os dois eixos conseguem mostrar."""
    pca = _pca_do_modelo(modelo)
    return {
        "explicacao": round(float(pca.explained_variance_ratio_.sum()), 4),
        "eixos": ["Componente 1", "Componente 2"],
    }


@lru_cache
def carregar_treino() -> pd.DataFrame:
    """Cédulas usadas para treinar o modelo."""
    if not ARQUIVO_TREINO.exists():
        raise FileNotFoundError(f"Dados de treino não encontrados em {ARQUIVO_TREINO}.")
    return pd.read_csv(ARQUIVO_TREINO)


@lru_cache
def carregar_teste() -> pd.DataFrame:
    """Cédulas separadas para medir o desempenho."""
    if not ARQUIVO_TESTE.exists():
        raise FileNotFoundError(f"Dados de teste não encontrados em {ARQUIVO_TESTE}.")
    return pd.read_csv(ARQUIVO_TESTE)


def pontos_do_treino(modelo) -> list[dict]:
    """Cédulas do treino no plano do gráfico (duas componentes)."""
    treino = carregar_treino()
    padronizado = modelo[:-1].transform(treino[COLUNAS_ENTRADA])
    coordenadas = _pca_do_modelo(modelo).transform(padronizado)

    return [
        {
            "componente_1": round(float(linha[0]), 3),
            "componente_2": round(float(linha[1]), 3),
            "classe": int(classe),
        }
        for linha, classe in zip(coordenadas, treino[COLUNA_ALVO])
    ]


def desempenho(modelo) -> dict:
    """Matriz de confusão e métricas do modelo no conjunto de teste."""
    teste = carregar_teste()
    reais = teste[COLUNA_ALVO]
    previstas = modelo.predict(teste[COLUNAS_ENTRADA])

    matriz = confusion_matrix(reais, previstas)

    return {
        "matriz_confusao": {
            "rotulos": ["Autêntica", "Falsa"],
            "valores": matriz.astype(int).tolist(),
        },
        "metricas": {
            "acuracia": round(float(accuracy_score(reais, previstas)), 4),
            "precisao_falsas": round(
                float(precision_score(reais, previstas, zero_division=0)), 4
            ),
            "recall_falsas": round(
                float(recall_score(reais, previstas, zero_division=0)), 4
            ),
            "f1_falsas": round(float(f1_score(reais, previstas, zero_division=0)), 4),
        },
        "total_treino": int(len(carregar_treino())),
        "total_teste": int(len(teste)),
        "grafico": resumo_da_projecao(modelo),
    }
