import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete

from api import reportes, seguridad
from api.config import config
from api.db import Sesion, motor
from api.main import app
from api.modelos import Base, Movimiento, Producto

assert config.db_nombre.endswith("_test_api"), "Estas pruebas borran tablas: ejecútalas con «npm run test:todo»"


@pytest.fixture(scope="session", autouse=True)
def tablas():
    Base.metadata.drop_all(motor)
    Base.metadata.create_all(motor)


@pytest.fixture
def cliente(tmp_path, monkeypatch):
    """API con el catálogo inicial y la carpeta de reportes vacía."""
    # Vaciar las tablas es mucho más rápido que volver a crearlas
    with Sesion() as sesion:
        sesion.execute(delete(Movimiento))
        sesion.execute(delete(Producto))
        sesion.commit()
    monkeypatch.setattr(config, "dir_reportes", tmp_path)
    seguridad._sesiones.clear()
    seguridad._fallos.clear()
    with TestClient(app) as c:
        yield c


@pytest.fixture
def admin(cliente):
    datos = {"usuario": config.admin_usuario, "clave": config.admin_clave}
    assert cliente.post("/api/sesion", json=datos).status_code == 204
    return cliente
