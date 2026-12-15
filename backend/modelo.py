"""Carga do modelo de machine learning e classificação das cédulas."""

from pathlib import Path

import joblib
import pandas as pd

PASTA_MODELO = Path(__file__).resolve().parent.parent / "modelo"
ARQUIVO_MODELO = PASTA_MODELO / "authentica.joblib"

# Medidas que o modelo recebe, na mesma ordem usada no treino
COLUNAS_ENTRADA = ["variance", "skewness", "curtosis", "entropy"]

NOMES_DAS_CLASSES = {0: "Autêntica", 1: "Falsa"}


def carregar_modelo(caminho: Path = ARQUIVO_MODELO):
    """Carrega o pipeline (padronização + modelo) exportado pelo notebook."""
    if not caminho.exists():
        raise FileNotFoundError(f"Modelo não encontrado em {caminho}")
    return joblib.load(caminho)


def classificar(modelo, medidas: dict[str, float]) -> int:
    """Devolve a classe prevista para uma cédula: 0 (autêntica) ou 1 (falsa)."""
    entrada = pd.DataFrame([medidas], columns=COLUNAS_ENTRADA)
    return int(modelo.predict(entrada)[0])
