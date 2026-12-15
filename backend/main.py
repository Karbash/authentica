"""API do Authentica.

Para rodar, na raiz do projeto:
    uvicorn backend.main:app --reload
"""

from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from backend.modelo import NOMES_DAS_CLASSES, carregar_modelo, classificar
from backend.schemas import CedulaEntrada, PredicaoSaida

PASTA_FRONTEND = Path(__file__).resolve().parent.parent / "frontend"

app = FastAPI(
    title="Authentica",
    description="Classifica cédulas como autênticas ou falsas.",
)

# O modelo é carregado uma única vez, quando a API inicia
modelo = carregar_modelo()


@app.post("/api/predicoes", response_model=PredicaoSaida)
def prever(cedula: CedulaEntrada):
    """Recebe as medidas de uma cédula e devolve a classe prevista."""
    classe = classificar(modelo, cedula.model_dump())
    return PredicaoSaida(classe=classe, classificacao=NOMES_DAS_CLASSES[classe])


# O front-end é servido pela própria API (precisa ficar depois das rotas)
app.mount("/", StaticFiles(directory=PASTA_FRONTEND, html=True), name="frontend")
