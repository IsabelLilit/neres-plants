"""Rutas de productos: catálogo público y administración."""

import re
import unicodedata

from fastapi import APIRouter, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .db import DB
from .esquemas import (
    AjusteStock,
    MovimientoSalida,
    ProductoAdmin,
    ProductoEditable,
    ProductoNuevo,
    ProductoPublico,
)
from .modelos import Movimiento, Producto
from .seguridad import Admin

publicas = APIRouter(prefix="/api/productos", tags=["catálogo"])
admin = APIRouter(prefix="/api/admin/productos", tags=["panel"], dependencies=[Admin])


def crear_slug(nombre: str) -> str:
    sin_tildes = unicodedata.normalize("NFD", nombre).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", sin_tildes.lower()).strip("-")


def crear_producto(sesion: Session, datos: ProductoNuevo) -> Producto:
    """Agrega el producto y su primer movimiento. No hace commit."""
    producto = Producto(slug=crear_slug(datos.nombre), **datos.model_dump())
    if datos.stock:
        producto.movimientos.append(
            Movimiento(cambio=datos.stock, stock_resultante=datos.stock, motivo="Stock inicial")
        )
    sesion.add(producto)
    return producto


def _buscar(sesion: Session, id: int, bloquear: bool = False) -> Producto:
    producto = sesion.get(Producto, id, with_for_update=bloquear)
    if producto is None:
        raise HTTPException(404, "Ese producto no existe")
    return producto


@publicas.get("", response_model=list[ProductoPublico])
def catalogo(sesion: DB):
    return sesion.scalars(select(Producto).where(Producto.activo).order_by(Producto.id)).all()


@admin.get("", response_model=list[ProductoAdmin])
def listar(sesion: DB):
    return sesion.scalars(select(Producto).order_by(Producto.nombre)).all()


@admin.post("", response_model=ProductoAdmin, status_code=201)
def crear(datos: ProductoNuevo, sesion: DB):
    if not crear_slug(datos.nombre):
        raise HTTPException(422, "El nombre necesita al menos una letra o un número")
    producto = crear_producto(sesion, datos)
    try:
        sesion.commit()
    except IntegrityError:
        raise HTTPException(409, "Ya existe un producto con ese nombre") from None
    return producto


@admin.put("/{id}", response_model=ProductoAdmin)
def editar(id: int, datos: ProductoEditable, sesion: DB):
    producto = _buscar(sesion, id)
    # El slug no cambia: los carritos guardados lo usan para reconocer la planta
    for campo, valor in datos.model_dump().items():
        setattr(producto, campo, valor)
    sesion.commit()
    return producto


@admin.post("/{id}/stock", response_model=ProductoAdmin)
def ajustar_stock(id: int, ajuste: AjusteStock, sesion: DB):
    """Suma o resta unidades. Bloquea la fila para que dos ajustes a la vez no se pisen."""
    if ajuste.cambio == 0:
        raise HTTPException(422, "El cambio no puede ser cero")
    producto = _buscar(sesion, id, bloquear=True)
    nuevo = producto.stock + ajuste.cambio
    if nuevo < 0:
        raise HTTPException(409, f"Solo hay {producto.stock} unidades de {producto.nombre}")
    producto.stock = nuevo
    sesion.add(
        Movimiento(producto_id=id, cambio=ajuste.cambio, stock_resultante=nuevo, motivo=ajuste.motivo)
    )
    sesion.commit()
    return producto


@admin.get("/{id}/movimientos", response_model=list[MovimientoSalida])
def movimientos(id: int, sesion: DB):
    _buscar(sesion, id)
    consulta = select(Movimiento).where(Movimiento.producto_id == id).order_by(Movimiento.id.desc())
    return sesion.scalars(consulta.limit(50)).all()
