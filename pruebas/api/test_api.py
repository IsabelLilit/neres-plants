import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta

import pytest

from sqlalchemy import delete, func, select

from api import seguridad
from api.config import config
from api.db import Sesion
from api.incorporar import incorporar
from api.main import preparar_base
from api.modelos import Movimiento, Producto
from api.reportes import ruta_reporte

NUEVO = {
    "nombre": "Ficus Lyrata", "texto": "Hojas grandes.", "cuidados": "Luz indirecta.",
    "nivelLuz": 2, "nivelRiego": 2, "luz": ["media"], "tiempo": 2, "mascotas": False,
    "precio": "1000.50", "tamano": "", "stock": 4, "stockMinimo": 5, "foto": "photo-1", "alt": "Ficus",
}


def crear(admin, **cambios):
    r = admin.post("/api/admin/productos", json=NUEVO | cambios)
    assert r.status_code == 201, r.text
    return r.json()


def test_catalogo_inicial_en_orden_y_sin_datos_internos(cliente):
    plantas = cliente.get("/api/productos").json()
    assert [p["slug"] for p in plantas] == [
        "monstera", "suculenta", "orquidea", "sansevieria", "pothos", "calathea", "aspidistra"]
    assert plantas[0]["precio"] == 24900
    assert "stockMinimo" not in plantas[0]


@pytest.mark.parametrize("metodo, ruta", [
    ("GET", "productos"), ("POST", "productos"), ("PUT", "productos/1"), ("POST", "productos/1/stock"),
    ("GET", "productos/1/movimientos"), ("GET", "reporte"), ("GET", "reportes"), ("POST", "reportes"),
    ("GET", "reportes/2026-01-01"),
])
def test_todo_el_panel_exige_sesion(cliente, metodo, ruta):
    assert cliente.request(metodo, f"/api/admin/{ruta}", json=NUEVO).status_code == 401


def test_sesion_se_cierra_y_vence(admin):
    assert admin.get("/api/sesion").status_code == 204
    token = admin.cookies[seguridad.COOKIE]
    admin.delete("/api/sesion")
    # Aunque alguien conserve la cookie, ya no sirve
    assert admin.get("/api/sesion", headers={"Cookie": f"{seguridad.COOKIE}={token}"}).status_code == 401
    seguridad._sesiones["vieja"] = time.monotonic() - 1
    assert admin.get("/api/sesion", headers={"Cookie": f"{seguridad.COOKIE}=vieja"}).status_code == 401


def test_muchos_intentos_fallidos_bloquean_el_acceso(cliente):
    mala = {"usuario": "admin", "clave": "ñandú"}
    assert [cliente.post("/api/sesion", json=mala).status_code for _ in range(6)] == [401] * 5 + [429]


def test_crear_editar_y_ocultar(admin):
    p = crear(admin, nombre="Árbol de jade")
    assert p["slug"] == "arbol-de-jade"
    cambios = NUEVO | {"nombre": "Jade", "precio": None, "activo": False}
    del cambios["stock"]
    editado = admin.put(f"/api/admin/productos/{p['id']}", json=cambios).json()
    assert (editado["slug"], editado["precio"], editado["stock"]) == ("arbol-de-jade", None, 4)
    assert "arbol-de-jade" not in [x["slug"] for x in admin.get("/api/productos").json()]


def test_nombre_repetido(admin):
    crear(admin)
    assert admin.post("/api/admin/productos", json=NUEVO).status_code == 409


@pytest.mark.parametrize("campo, valor", [
    ("precio", -1), ("precio", "1.999"), ("stock", -1), ("nombre", "   "), ("nombre", "¿?"),
    ("luz", []), ("luz", ["otra"]), ("nivelLuz", 4), ("foto", "javascript:alert(1)"),
])
def test_datos_invalidos(admin, campo, valor):
    assert admin.post("/api/admin/productos", json=NUEVO | {campo: valor}).status_code == 422


def test_ajustes_de_stock(admin):
    ruta = f"/api/admin/productos/{crear(admin)['id']}"
    ajustar = lambda cambio: admin.post(f"{ruta}/stock", json={"cambio": cambio, "motivo": "Prueba"})
    assert ajustar(6).json()["stock"] == 10
    assert ajustar(-11).status_code == 409
    assert ajustar(0).status_code == 422
    assert [(m["cambio"], m["stockResultante"]) for m in admin.get(f"{ruta}/movimientos").json()] == [(6, 10), (4, 4)]
    assert admin.post("/api/admin/productos/9999/stock", json={"cambio": 1, "motivo": "x"}).status_code == 404


def test_ajustes_simultaneos_no_se_pisan(admin):
    ruta = f"/api/admin/productos/{crear(admin, stock=5)['id']}/stock"
    with ThreadPoolExecutor(8) as hilos:
        codigos = list(hilos.map(
            lambda _: admin.post(ruta, json={"cambio": -1, "motivo": "Venta"}).status_code, range(8)))
    assert sorted(codigos) == [200] * 5 + [409] * 3


def quitar(slug):
    with Sesion() as s:
        id = s.scalar(select(Producto.id).where(Producto.slug == slug))
        s.execute(delete(Movimiento).where(Movimiento.producto_id == id))
        s.execute(delete(Producto).where(Producto.id == id))
        s.commit()


def test_incorporar_agrega_solo_lo_que_falta_y_no_toca_lo_demas(admin):
    quitar("aspidistra")
    ficus = crear(admin)
    monstera = next(p for p in admin.get("/api/admin/productos").json() if p["slug"] == "monstera")
    cambios = monstera | {"nombre": "Monstera grande", "precio": 555, "activo": False}
    assert admin.put(f"/api/admin/productos/{monstera['id']}", json=cambios).status_code == 200
    antes = {p["id"]: p for p in admin.get("/api/admin/productos").json()}

    with Sesion() as s:
        assert incorporar(s) == ["Aspidistra"]
        assert incorporar(s) == []  # repetirlo no duplica
        assert s.scalar(select(func.count()).select_from(Producto)) == len(antes) + 1

    despues = {p["id"]: p for p in admin.get("/api/admin/productos").json()}
    nueva = next(p for p in despues.values() if p["slug"] == "aspidistra")
    assert {id: p for id, p in despues.items() if id != nueva["id"]} == antes
    assert ficus["id"] in despues
    # Sin datos ficticios fuera de la demo
    assert (nueva["precio"], nueva["stock"], nueva["mascotas"], nueva["luz"]) == (None, 0, True, ["poca", "media"])
    assert admin.get(f"/api/admin/productos/{nueva['id']}/movimientos").json() == []


def test_incorporar_en_modo_demo_y_al_reiniciar(cliente):
    quitar("aspidistra")
    preparar_base()  # encender la API no agrega nada a una base que ya tiene productos
    assert "aspidistra" not in [p["slug"] for p in cliente.get("/api/productos").json()]
    with Sesion() as s:
        assert incorporar(s, con_datos_ficticios=True) == ["Aspidistra"]
    planta = next(p for p in cliente.get("/api/productos").json() if p["slug"] == "aspidistra")
    assert (planta["precio"], planta["stock"]) == (17900, 9)
    assert cliente.get(f"/{planta['foto']}").headers["content-type"] == "image/jpeg"


def test_reporte(admin):
    p = crear(admin, stock=4)
    with Sesion() as s:  # un movimiento viejo no cuenta en la semana
        s.add(Movimiento(producto_id=p["id"], cambio=50, stock_resultante=50, motivo="Viejo",
                         fecha=datetime.now() - timedelta(days=8)))
        s.commit()
    admin.post(f"/api/admin/productos/{p['id']}/stock", json={"cambio": -1, "motivo": "Venta"})
    reporte = admin.get("/api/admin/reporte").json()
    fila = next(f for f in reporte["filas"] if f["nombre"] == p["nombre"])
    assert (fila["entradas"], fila["salidas"], fila["estado"], fila["valor"]) == (4, 1, "bajo", 3001.5)
    assert reporte["unidades"] == 8 + 25 + 3 + 12 + 18 + 0 + 9 + 3
    assert (reporte["bajos"], reporte["agotados"]) == (2, 1)


def test_reporte_automatico_al_encender(cliente):
    limite = time.monotonic() + 5
    while not ruta_reporte(date.today()).exists():
        assert time.monotonic() < limite, "no se creó el reporte del día"
        time.sleep(0.05)


def test_csv_descargable_y_sin_formulas(admin):
    crear(admin, nombre="=1+1 Ficus")
    dia = admin.post("/api/admin/reportes").json()
    assert dia in admin.get("/api/admin/reportes").json()
    csv = admin.get(f"/api/admin/reportes/{dia}").content.decode("utf-8-sig")
    assert "'=1+1 Ficus;sí;1000,50;4;5;bajo;4002,00;4;0" in csv
    assert admin.get("/api/admin/reportes/2000-01-01").status_code == 404


@pytest.mark.parametrize("ruta", ["/.env", "/api/config.py", "/js/../.env", "/js/%2e%2e/.env", "/package.json"])
def test_no_publica_archivos_privados(cliente, ruta):
    assert cliente.get(ruta).status_code == 404


def test_solo_live_server_puede_leer_desde_otra_direccion(cliente):
    def permiso(origen):
        return cliente.get("/api/productos", headers={"Origin": origen}).headers.get("access-control-allow-origin")
    assert permiso(config.origenes[0]) == "http://127.0.0.1:5500"
    assert permiso("https://otra.example") is None
