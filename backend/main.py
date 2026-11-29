"""API do Authentica.

Para rodar:
    uvicorn backend.main:app --reload
"""

import json
from functools import lru_cache
from pathlib import Path

from fastapi import Depends, FastAPI
from fastapi.staticfiles import StaticFiles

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
    return ClassificadorCedulas()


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


@app.post("/api/predicoes", response_model=PredicaoSaida, tags=["Predição"])
def prever_cedula(
    cedula: CedulaEntrada,
    classificador: ClassificadorCedulas = Depends(obter_classificador),
) -> PredicaoSaida:
    """Recebe as medidas de uma cédula e devolve se ela é autêntica ou falsa."""
    analise = classificador.classificar(cedula.model_dump())
    analise["confianca"] = round(analise["confianca"], 4)
    return PredicaoSaida(**analise)


# O front-end (HTML, CSS e JavaScript) é servido pela própria API
app.mount("/", StaticFiles(directory=PASTA_FRONTEND, html=True), name="frontend")
