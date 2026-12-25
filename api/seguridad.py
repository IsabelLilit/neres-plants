"""Acceso al panel: un usuario (definido en .env) y sesiones en memoria.

Al reiniciar la API hay que volver a entrar. Pensado para un solo proceso.
"""

import hmac
import secrets
import time
from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response

from .config import config
from .esquemas import Credenciales

COOKIE = "neres_sesion"
DURACION = 8 * 60 * 60
MAX_FALLOS = 5
ESPERA = 60

_sesiones: dict[str, float] = {}  # token -> cuándo vence
_fallos: list[float] = []


def exigir_admin(neres_sesion: Annotated[str | None, Cookie()] = None) -> None:
    vence = _sesiones.get(neres_sesion or "")
    if vence is None or vence < time.monotonic():
        _sesiones.pop(neres_sesion or "", None)
        raise HTTPException(401, "Inicia sesión para continuar")


Admin = Depends(exigir_admin)
rutas = APIRouter(prefix="/api/sesion", tags=["sesión"])


def _iguales(a: str, b: str) -> bool:
    return hmac.compare_digest(a.encode(), b.encode())


@rutas.post("", status_code=204)
def entrar(datos: Credenciales, respuesta: Response) -> None:
    ahora = time.monotonic()
    _fallos[:] = [t for t in _fallos if t > ahora - ESPERA]
    if len(_fallos) >= MAX_FALLOS:
        raise HTTPException(429, "Demasiados intentos. Espera un minuto.")

    usuario_ok = _iguales(datos.usuario, config.admin_usuario)
    clave_ok = _iguales(datos.clave, config.admin_clave)
    if not (usuario_ok and clave_ok):
        _fallos.append(ahora)
        raise HTTPException(401, "Usuario o contraseña incorrectos")

    _fallos.clear()
    for token in [t for t, vence in _sesiones.items() if vence < ahora]:
        _sesiones.pop(token, None)
    token = secrets.token_urlsafe(32)
    _sesiones[token] = ahora + DURACION
    respuesta.set_cookie(
        COOKIE, token, max_age=DURACION, httponly=True, samesite="strict", secure=config.cookie_segura
    )


@rutas.get("", status_code=204, dependencies=[Admin])
def comprobar() -> None:
    """204 si hay sesión abierta, 401 si no."""


@rutas.delete("", status_code=204)
def salir(respuesta: Response, neres_sesion: Annotated[str | None, Cookie()] = None) -> None:
    _sesiones.pop(neres_sesion or "", None)
    respuesta.delete_cookie(COOKIE)
