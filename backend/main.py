"""API do Authentica.

Para rodar:
    uvicorn backend.main:app --reload
"""

import json
from functools import lru_cache
from pathlib import Path

from fastapi import Depends, FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.dados import (
    carregar_treino,
    desempenho,
    pontos_do_treino,
    projetar,
    resumo_da_projecao,
)
from backend.modelo import ARQUIVO_INFO, ClassificadorCedulas
from backend.schemas import CedulaEntrada, PredicaoSaida

PASTA_FRONTEND = Path(__file__).resolve().parent.parent / "frontend"

app = FastAPI(
    title="Authentica",
    description="Classifica cédulas de dinheiro como autênticas ou falsas.",
    version="1.0.0",
)


@lru_cache
def obter_classificador() -> ClassificadorCedulas:
    """Carrega o modelo só uma vez e reaproveita nas próximas requisições."""
    return ClassificadorCedulas(treino=carregar_treino())


@app.get("/api/health", tags=["Sistema"])
def verificar_saude() -> dict:
    """Mostra se a API está no ar e se o modelo foi carregado."""
    classificador = obter_classificador()
    return {"status": "ok", "modelo_carregado": classificador.algoritmo}


@app.get("/api/modelo/info", tags=["Modelo"])
def informacoes_do_modelo() -> dict:
    """Devolve o resumo do modelo que está sendo usado."""
    classificador = obter_classificador()
    info = {"algoritmo": classificador.algoritmo}
    if ARQUIVO_INFO.exists():
        info.update(json.loads(ARQUIVO_INFO.read_text(encoding="utf-8")))
    return info


@app.get("/api/desempenho", tags=["Modelo"])
def desempenho_do_modelo() -> dict:
    """Matriz de confusão e métricas no conjunto de teste."""
    classificador = obter_classificador()
    resultado = desempenho(classificador.modelo)
    resultado["algoritmo"] = classificador.algoritmo
    resultado["parametros"] = informacoes_do_modelo().get("parametros", {})
    return resultado


@app.get("/api/dados", tags=["Modelo"])
def dados_do_treino() -> dict:
    """Pontos do treino no plano do gráfico da página de desempenho."""
    classificador = obter_classificador()
    return {
        **resumo_da_projecao(classificador.modelo),
        "pontos": pontos_do_treino(classificador.modelo),
    }


@app.post("/api/predicoes", response_model=PredicaoSaida, tags=["Predição"])
def prever_cedula(
    cedula: CedulaEntrada,
    classificador: ClassificadorCedulas = Depends(obter_classificador),
) -> PredicaoSaida:
    """Recebe as medidas de uma cédula e devolve se ela é autêntica ou falsa."""
    medidas = cedula.model_dump()
    analise = classificador.classificar(medidas)
    analise["confianca"] = round(analise["confianca"], 4)

    # leva a cédula e os vizinhos para o plano do gráfico
    analise["ponto"] = projetar(classificador.modelo, medidas)
    analise["vizinhos"] = [
        {**vizinho, **projetar(classificador.modelo, vizinho)}
        for vizinho in analise.get("vizinhos", [])
    ]

    return PredicaoSaida(**analise)


@app.get("/desempenho", include_in_schema=False)
def pagina_de_desempenho() -> FileResponse:
    """Página que mostra como o modelo decidiu e o desempenho no teste."""
    return FileResponse(PASTA_FRONTEND / "desempenho.html")


# O front-end (HTML, CSS e JavaScript) é servido pela própria API
app.mount("/", StaticFiles(directory=PASTA_FRONTEND, html=True), name="frontend")
