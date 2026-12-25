"""Reporte de inventario: en vivo, en CSV y automático una vez por día.

También se puede generar a mano con: python -m api.reportes
"""

import asyncio
import csv
import logging
import os
import tempfile
from datetime import date, datetime, timedelta
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from .config import config
from .db import DB, Sesion
from .esquemas import FilaReporte, Reporte
from .modelos import Movimiento, Producto
from .seguridad import Admin

DIAS = 7
REVISAR_CADA = 10 * 60
registro = logging.getLogger("uvicorn.error")
rutas = APIRouter(prefix="/api/admin", tags=["reportes"], dependencies=[Admin])


def calcular(sesion: Session) -> Reporte:
    ahora = datetime.now()
    cambio = Movimiento.cambio
    movidos = (
        select(
            Movimiento.producto_id,
            func.sum(case((cambio > 0, cambio), else_=0)).label("entradas"),
            func.sum(case((cambio < 0, -cambio), else_=0)).label("salidas"),
        )
        .where(Movimiento.fecha >= ahora - timedelta(days=DIAS))
        .group_by(Movimiento.producto_id)
        .subquery()
    )
    consulta = (
        select(Producto, movidos.c.entradas, movidos.c.salidas)
        .outerjoin(movidos, movidos.c.producto_id == Producto.id)
        .order_by(Producto.nombre)
    )
    filas = []
    for p, entradas, salidas in sesion.execute(consulta):
        estado = "agotado" if p.stock == 0 else "bajo" if p.stock <= p.stock_minimo else "ok"
        filas.append(
            FilaReporte(
                nombre=p.nombre,
                activo=p.activo,
                precio=p.precio,
                stock=p.stock,
                stock_minimo=p.stock_minimo,
                estado=estado,
                valor=(p.precio or 0) * p.stock,
                entradas=entradas or 0,
                salidas=salidas or 0,
            )
        )
    # Las alertas solo cuentan lo que está a la venta
    return Reporte(
        generado=ahora,
        dias=DIAS,
        productos=len(filas),
        unidades=sum(f.stock for f in filas),
        valor_total=round(sum(f.valor for f in filas), 2),
        bajos=sum(f.activo and f.estado == "bajo" for f in filas),
        agotados=sum(f.activo and f.estado == "agotado" for f in filas),
        filas=filas,
    )


def _celda(texto: str) -> str:
    """Evita que Excel ejecute como fórmula un nombre que empiece con =, +, - o @."""
    return f"'{texto}" if texto.startswith(("=", "+", "-", "@", "\t", "\r")) else texto


def _numero(valor: float | None) -> str:
    return "" if valor is None else f"{valor:.2f}".replace(".", ",")


def ruta_reporte(dia: date) -> Path:
    return config.dir_reportes / f"inventario-{dia.isoformat()}.csv"


def guardar(sesion: Session) -> Path:
    """Escribe el CSV de hoy (separado por ; y con coma decimal, para Excel en español)."""
    reporte = calcular(sesion)
    destino = ruta_reporte(reporte.generado.date())
    destino.parent.mkdir(parents=True, exist_ok=True)
    # Se escribe aparte y se renombra, para no dejar nunca un reporte a medias
    descriptor, temporal = tempfile.mkstemp(dir=destino.parent, suffix=".tmp")
    try:
        with open(descriptor, "w", encoding="utf-8-sig", newline="") as archivo:
            hoja = csv.writer(archivo, delimiter=";")
            hoja.writerow(
                ["Producto", "A la venta", "Precio", "Stock", "Mínimo", "Estado", "Valor",
                 f"Entradas ({DIAS} días)", f"Salidas ({DIAS} días)"]
            )
            for f in reporte.filas:
                hoja.writerow(
                    [_celda(f.nombre), "sí" if f.activo else "no", _numero(f.precio), f.stock,
                     f.stock_minimo, f.estado, _numero(f.valor), f.entradas, f.salidas]
                )
            hoja.writerow(["TOTAL", "", "", reporte.unidades, "", "", _numero(reporte.valor_total), "", ""])
        os.replace(temporal, destino)
    except BaseException:
        Path(temporal).unlink(missing_ok=True)
        raise
    return destino


def _guardar_si_falta() -> None:
    if ruta_reporte(date.today()).exists():
        return
    with Sesion() as sesion:
        registro.info("Reporte de inventario guardado en %s", guardar(sesion))


async def reporte_diario() -> None:
    """Mientras la API esté encendida, crea el reporte de cada día."""
    while True:
        try:
            await asyncio.to_thread(_guardar_si_falta)
        except Exception:
            registro.exception("No se pudo crear el reporte; se reintenta en %s s", REVISAR_CADA)
        await asyncio.sleep(REVISAR_CADA)


@rutas.get("/reporte", response_model=Reporte)
def reporte_en_vivo(sesion: DB):
    return calcular(sesion)


@rutas.get("/reportes", response_model=list[date])
def guardados():
    fechas = [date.fromisoformat(a.stem.removeprefix("inventario-"))
              for a in config.dir_reportes.glob("inventario-????-??-??.csv")]
    return sorted(fechas, reverse=True)[:30]


@rutas.post("/reportes", response_model=date, status_code=201)
def generar(sesion: DB):
    guardar(sesion)
    return date.today()


@rutas.get("/reportes/{dia}")
def descargar(dia: date):
    archivo = ruta_reporte(dia)
    if not archivo.exists():
        raise HTTPException(404, "No hay reporte de ese día")
    return FileResponse(archivo, media_type="text/csv", filename=archivo.name)


if __name__ == "__main__":
    with Sesion() as s:
        print(guardar(s))
