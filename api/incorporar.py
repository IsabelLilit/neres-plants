"""Agrega a MySQL las plantas de datos/plantas.json que todavía no estén.

Solo inserta: nunca borra ni modifica productos existentes, y repetirlo no duplica nada.
Los precios y el stock del archivo son ficticios, así que las plantas nuevas entran
sin precio y sin stock, salvo que se pida lo contrario:

    python -m api.incorporar          # sin precio y con stock 0
    python -m api.incorporar --demo   # con el precio y el stock ficticios
"""

import json
import sys

from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import RAIZ
from .db import Sesion, motor
from .esquemas import ProductoNuevo
from .modelos import Base, Producto
from .productos import crear_producto, crear_slug


def incorporar(sesion: Session, con_datos_ficticios: bool = False) -> list[str]:
    """Devuelve los nombres agregados. Se guardan todas las plantas o ninguna."""
    existentes = set(sesion.scalars(select(Producto.slug)))
    agregadas = []
    for planta in json.loads((RAIZ / "datos" / "plantas.json").read_text(encoding="utf-8")):
        if not con_datos_ficticios:
            planta |= {"precio": None, "stock": 0}
        datos = ProductoNuevo.model_validate(planta)
        # El slug es único en la base e identifica a la planta aunque le cambien el nombre
        if crear_slug(datos.nombre) in existentes:
            continue
        crear_producto(sesion, datos)
        sesion.flush()  # conserva el orden del archivo
        agregadas.append(datos.nombre)
    sesion.commit()
    return agregadas


if __name__ == "__main__":
    Base.metadata.create_all(motor)
    with Sesion() as s:
        nuevas = incorporar(s, con_datos_ficticios="--demo" in sys.argv[1:])
    print(f"Plantas agregadas: {', '.join(nuevas)}" if nuevas else "No había plantas nuevas que agregar.")
