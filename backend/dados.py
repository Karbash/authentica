"""Leitura dos dados usados no treino/teste e cálculo do desempenho do modelo."""

from functools import lru_cache
from pathlib import Path

import pandas as pd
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

# Para o gráfico: o par de medidas que melhor separa as classes em duas dimensões
EIXOS_DO_GRAFICO = ["variance", "skewness"]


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


def pontos_do_treino() -> list[dict]:
    """Pontos do treino reduzidos às duas medidas do gráfico."""
    treino = carregar_treino()
    return [
        {
            "variance": round(float(variance), 3),
            "skewness": round(float(skewness), 3),
            "classe": int(classe),
        }
        for variance, skewness, classe in zip(
            treino["variance"], treino["skewness"], treino["class"]
        )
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
        "eixos_do_grafico": EIXOS_DO_GRAFICO,
    }
