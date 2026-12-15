"""Testes da API: o endpoint de predição está ligado ao modelo?"""

from fastapi.testclient import TestClient

from backend.main import app

cliente = TestClient(app)

CEDULA_AUTENTICA = {
    "variance": 3.6216,
    "skewness": 8.6661,
    "curtosis": -2.8073,
    "entropy": -0.44699,
}
CEDULA_FALSA = {
    "variance": -1.3971,
    "skewness": 3.3191,
    "curtosis": -1.3927,
    "entropy": -1.9948,
}


def test_classifica_cedula_autentica():
    resposta = cliente.post("/api/predicoes", json=CEDULA_AUTENTICA)
    assert resposta.status_code == 200
    assert resposta.json() == {"classe": 0, "classificacao": "Autêntica"}


def test_classifica_cedula_falsa():
    resposta = cliente.post("/api/predicoes", json=CEDULA_FALSA)
    assert resposta.status_code == 200
    assert resposta.json() == {"classe": 1, "classificacao": "Falsa"}


def test_recusa_entrada_incompleta():
    resposta = cliente.post("/api/predicoes", json={"variance": 1.0})
    assert resposta.status_code == 422
