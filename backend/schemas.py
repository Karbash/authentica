"""Formato dos dados que entram e saem da API."""

from pydantic import BaseModel, Field


class CedulaEntrada(BaseModel):
    """As quatro medidas extraídas da imagem da cédula."""

    variance: float = Field(description="Variância da imagem")
    skewness: float = Field(description="Assimetria da imagem")
    curtosis: float = Field(description="Curtose da imagem")
    entropy: float = Field(description="Entropia da imagem")


class PredicaoSaida(BaseModel):
    """Resultado da classificação."""

    classe: int = Field(description="0 = autêntica, 1 = falsa")
    classificacao: str = Field(description="Nome da classe")
