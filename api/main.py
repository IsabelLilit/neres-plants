"""API de Nere's Plants. También entrega la tienda y el panel."""

import asyncio
import json
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select

from . import productos, reportes, seguridad
from .config import RAIZ, config
from .db import Sesion, motor
from .esquemas import ProductoNuevo
from .modelos import Base, Producto


def preparar_base() -> None:
    """Crea las tablas que falten y, si no hay productos, carga datos/plantas.json."""
    Base.metadata.create_all(motor)
    with Sesion() as sesion:
        if sesion.scalar(select(Producto.id).limit(1)) is not None:
            return
        for planta in json.loads((RAIZ / "datos" / "plantas.json").read_text(encoding="utf-8")):
            productos.crear_producto(sesion, ProductoNuevo.model_validate(planta))
            sesion.flush()  # conserva el orden del archivo
        sesion.commit()


@asynccontextmanager
async def ciclo(app: FastAPI):
    await asyncio.to_thread(preparar_base)
    tarea = asyncio.create_task(reportes.reporte_diario())
    yield
    tarea.cancel()


app = FastAPI(title="Nere's Plants", version="1.0.0", lifespan=ciclo)
# Sin credenciales y solo lectura: el panel funciona únicamente desde esta misma dirección
app.add_middleware(CORSMiddleware, allow_origins=config.origenes, allow_methods=["GET"])


@app.middleware("http")
async def sin_cache(peticion: Request, siguiente):
    respuesta = await siguiente(peticion)
    es_api = peticion.url.path.startswith("/api/")
    respuesta.headers["Cache-Control"] = "no-store" if es_api else "no-cache"
    respuesta.headers["X-Frame-Options"] = "DENY"
    respuesta.headers["X-Content-Type-Options"] = "nosniff"
    return respuesta


app.include_router(seguridad.rutas)
app.include_router(productos.publicas)
app.include_router(productos.admin)
app.include_router(reportes.rutas)


@app.get("/", include_in_schema=False)
@app.get("/index.html", include_in_schema=False)
def tienda():
    return FileResponse(RAIZ / "index.html")


@app.get("/admin", include_in_schema=False)
@app.get("/admin.html", include_in_schema=False)
def panel():
    return FileResponse(RAIZ / "admin.html")


# Solo estas carpetas: el resto del proyecto (.env, código) no se publica
for carpeta in ("css", "js", "datos", "img"):
    app.mount(f"/{carpeta}", StaticFiles(directory=RAIZ / carpeta, check_dir=False), name=carpeta)
