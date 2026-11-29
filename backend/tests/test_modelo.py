"""Teste que protege a qualidade do modelo do Authentica.

A ideia: se alguém trocar o arquivo do modelo por um pior, este teste falha
e o deploy não deve acontecer.

Os limites foram escolhidos a partir do treino (acurácia e F1 de 1,00 no
conjunto de teste) com uma folga, porque números perfeitos podem ser apenas
sorte com este dataset pequeno.
"""

from pathlib import Path

import joblib
import pandas as pd
import pytest
from sklearn.metrics import accuracy_score, f1_score, recall_score

# O teste usa o mesmo arquivo que a API carrega (um lugar só para mudar)
from backend.modelo import ARQUIVO_MODELO, COLUNAS_ENTRADA

RAIZ = Path(__file__).resolve().parents[2]
ARQUIVO_DADOS_TESTE = RAIZ / "models" / "dados_teste.csv"

COLUNA_ALVO = "class"

# Requisitos de desempenho do modelo
ACURACIA_MINIMA = 0.95
F1_MINIMO = 0.95
RECALL_FALSAS_MINIMO = 0.90  # não deixar passar cédula falsa como autêntica


@pytest.fixture(scope="module")
def modelo():
    assert ARQUIVO_MODELO.exists(), "O arquivo do modelo não foi encontrado."
    return joblib.load(ARQUIVO_MODELO)


@pytest.fixture(scope="module")
def dados_teste():
    assert ARQUIVO_DADOS_TESTE.exists(), "Os dados de teste não foram encontrados."
    return pd.read_csv(ARQUIVO_DADOS_TESTE)


@pytest.fixture(scope="module")
def previsoes(modelo, dados_teste):
    return modelo.predict(dados_teste[COLUNAS_ENTRADA])


def test_modelo_atinge_acuracia_minima(dados_teste, previsoes):
    acuracia = accuracy_score(dados_teste[COLUNA_ALVO], previsoes)
    assert acuracia >= ACURACIA_MINIMA, (
        f"Acurácia {acuracia:.3f} abaixo do mínimo de {ACURACIA_MINIMA}"
    )


def test_modelo_atinge_f1_minimo(dados_teste, previsoes):
    f1 = f1_score(dados_teste[COLUNA_ALVO], previsoes)
    assert f1 >= F1_MINIMO, f"F1 {f1:.3f} abaixo do mínimo de {F1_MINIMO}"


def test_modelo_encontra_as_cedulas_falsas(dados_teste, previsoes):
    """Recall da classe 1 (falsa): quanto das falsas o modelo realmente acha."""
    recall = recall_score(dados_teste[COLUNA_ALVO], previsoes)
    assert recall >= RECALL_FALSAS_MINIMO, (
        f"Recall de falsas {recall:.3f} abaixo do mínimo de {RECALL_FALSAS_MINIMO}"
    )


def test_modelo_aceita_as_4_medidas(modelo):
    """O modelo precisa funcionar com exatamente as 4 medidas que a API envia."""
    cedula_exemplo = pd.DataFrame(
        [[3.6216, 8.6661, -2.8073, -0.44699]], columns=COLUNAS_ENTRADA
    )
    classe = modelo.predict(cedula_exemplo)[0]
    assert int(classe) == 0, "A cédula de exemplo deveria ser classificada como autêntica"
