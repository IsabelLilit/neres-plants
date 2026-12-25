"""Forma de los datos que entran y salen de la API (en JSON van en camelCase)."""

from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from pydantic.alias_generators import to_camel

Nivel = Annotated[int, Field(ge=1, le=3)]
Existencias = Annotated[int, Field(ge=0, le=100_000)]
Luz = Literal["poca", "media", "mucha"]


def Texto(maximo: int, minimo: int = 1):
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=minimo, max_length=maximo)]


# Id de Unsplash, dirección https o archivo de la carpeta img/
Foto = Annotated[str, StringConstraints(max_length=500, pattern=r"^(photo-[\w-]+|https://\S+|img/[\w./-]+)$")]


class Esquema(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)


class ProductoEditable(Esquema):
    """Lo que se puede cambiar desde el formulario. El stock tiene su propia ruta."""

    nombre: Texto(80)
    texto: Texto(200)
    cuidados: Texto(300)
    nivel_luz: Nivel
    nivel_riego: Nivel
    luz: Annotated[list[Luz], Field(min_length=1, max_length=3)]
    tiempo: Nivel
    mascotas: bool
    precio: Annotated[Decimal, Field(ge=0, max_digits=10, decimal_places=2)] | None = None
    tamano: Texto(80, 0) = ""
    stock_minimo: Existencias = 5
    foto: Foto
    alt: Texto(200)
    activo: bool = True


class ProductoNuevo(ProductoEditable):
    stock: Existencias = 0


class ProductoPublico(Esquema):
    slug: str
    nombre: str
    texto: str
    cuidados: str
    nivel_luz: int
    nivel_riego: int
    luz: list[str]
    tiempo: int
    mascotas: bool
    precio: float | None
    tamano: str
    stock: int
    foto: str
    alt: str


class ProductoAdmin(ProductoPublico):
    id: int
    stock_minimo: int
    activo: bool


class AjusteStock(Esquema):
    cambio: Annotated[int, Field(ge=-100_000, le=100_000)]
    motivo: Texto(200)


class MovimientoSalida(Esquema):
    fecha: datetime
    cambio: int
    stock_resultante: int
    motivo: str


class Credenciales(Esquema):
    usuario: Annotated[str, Field(max_length=100)]
    clave: Annotated[str, Field(max_length=200)]


class FilaReporte(Esquema):
    nombre: str
    activo: bool
    precio: float | None
    stock: int
    stock_minimo: int
    estado: Literal["ok", "bajo", "agotado"]
    valor: float
    entradas: int
    salidas: int


class Reporte(Esquema):
    generado: datetime
    dias: int
    productos: int
    unidades: int
    valor_total: float
    bajos: int
    agotados: int
    filas: list[FilaReporte]
