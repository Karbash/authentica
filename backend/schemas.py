"""Formatos dos dados que entram e saem da API."""

from pydantic import BaseModel, Field

EXEMPLO_DE_CEDULA = {
    "variance": 3.6216,
    "skewness": 8.6661,
    "curtosis": -2.8073,
    "entropy": -0.44699,
}


class CedulaEntrada(BaseModel):
    """As 4 medidas retiradas da imagem da cédula."""

    variance: float = Field(description="Variância dos pixels")
    skewness: float = Field(description="Assimetria dos pixels")
    curtosis: float = Field(description="Curtose dos pixels")
    entropy: float = Field(description="Entropia da imagem")

    model_config = {"json_schema_extra": {"examples": [EXEMPLO_DE_CEDULA]}}


class Vizinho(BaseModel):
    """Uma das cédulas mais parecidas com a consultada."""

    variance: float
    skewness: float
    classe: int = Field(description="0 = autêntica, 1 = falsa")
    distancia: float = Field(description="Distância até a cédula consultada")
    componente_1: float | None = Field(
        default=None, description="Posição no eixo horizontal do gráfico"
    )
    componente_2: float | None = Field(
        default=None, description="Posição no eixo vertical do gráfico"
    )


class PredicaoSaida(BaseModel):
    """O que a API responde depois de olhar a cédula."""

    classe: int = Field(description="0 = autêntica, 1 = falsa", examples=[0])
    classificacao: str = Field(description="Nome da classe", examples=["Autêntica"])
    confianca: float = Field(
        description="Probabilidade da classe prevista, de 0 a 1", examples=[1.0]
    )
    vizinhos_autenticas: int | None = Field(
        default=None,
        description="Quantos dos vizinhos mais parecidos são autênticas",
        examples=[3],
    )
    vizinhos_falsas: int | None = Field(
        default=None,
        description="Quantos dos vizinhos mais parecidos são falsas",
        examples=[0],
    )
    distancia_media: float | None = Field(
        default=None,
        description=(
            "Distância média até os vizinhos mais parecidos, nas medidas padronizadas. "
            "Quanto menor, mais parecida a cédula é com as do treino"
        ),
        examples=[0.1234],
    )
    similaridade: str | None = Field(
        default=None,
        description="Leitura da distância em palavras: alta, média ou baixa",
        examples=["alta"],
    )
    vizinhos: list[Vizinho] = Field(
        default_factory=list,
        description="As cédulas mais parecidas, para desenhar no gráfico",
    )
    ponto: dict | None = Field(
        default=None,
        description="Posição da cédula consultada no plano do gráfico",
        examples=[{"componente_1": 0.51, "componente_2": -0.12}],
    )
