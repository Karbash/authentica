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

    # Os três vizinhos vão junto, para a página de detalhes desenhar o gráfico
    assert len(corpo["vizinhos"]) == 3
    assert {"classe", "distancia", "componente_1", "componente_2"} <= set(
        corpo["vizinhos"][0]
    )
    assert {"componente_1", "componente_2"} == set(corpo["ponto"])


def test_desempenho_traz_a_matriz_do_conjunto_de_teste():
    resposta = cliente.get("/api/desempenho")
    assert resposta.status_code == 200

    corpo = resposta.json()
    valores = corpo["matriz_confusao"]["valores"]

    assert sum(sum(linha) for linha in valores) == corpo["total_teste"] == 275
    assert corpo["metricas"]["acuracia"] >= 0.95


def test_dados_do_treino_alimentam_o_grafico():
    resposta = cliente.get("/api/dados")
    assert resposta.status_code == 200

    corpo = resposta.json()
    assert len(corpo["pontos"]) == 1097
    assert set(corpo["pontos"][0]) == {"componente_1", "componente_2", "classe"}
    assert 0.5 < corpo["explicacao"] <= 1


def test_pagina_de_desempenho_abre():
    resposta = cliente.get("/desempenho")
    assert resposta.status_code == 200
    assert "Como o modelo decidiu" in resposta.text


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
