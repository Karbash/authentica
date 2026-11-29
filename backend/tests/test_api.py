"""Testes rápidos da API: o modelo está ligado ao endpoint?"""

from fastapi.testclient import TestClient

from backend.main import app

cliente = TestClient(app)


def test_health_mostra_modelo_carregado():
    resposta = cliente.get("/api/health")
    assert resposta.status_code == 200
    assert resposta.json()["status"] == "ok"


def test_predicao_de_cedula_autentica():
    resposta = cliente.post(
        "/api/predicoes",
        json={
            "variance": 3.6216,
            "skewness": 8.6661,
            "curtosis": -2.8073,
            "entropy": -0.44699,
        },
    )
    assert resposta.status_code == 200
    corpo = resposta.json()
    assert corpo["classificacao"] == "Autêntica"
    assert 0 <= corpo["confianca"] <= 1

    # A resposta precisa mostrar em que o modelo se apoiou, não só a classe
    assert corpo["vizinhos_autenticas"] + corpo["vizinhos_falsas"] == 3
    assert corpo["distancia_media"] >= 0
    assert corpo["similaridade"] in {"alta", "média", "baixa"}


def test_cedula_fora_do_padrao_avisa_similaridade_baixa():
    """Medidas muito distantes do treino não podem sair com cara de certeza."""
    resposta = cliente.post(
        "/api/predicoes",
        json={"variance": 100, "skewness": 100, "curtosis": 100, "entropy": 100},
    )
    assert resposta.status_code == 200
    corpo = resposta.json()
    assert corpo["similaridade"] == "baixa"
    assert corpo["distancia_media"] > 1
