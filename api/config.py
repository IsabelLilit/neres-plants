"""Configuración: se lee de variables de entorno y del archivo .env."""

import os
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL

RAIZ = Path(__file__).resolve().parent.parent


def _dir_datos() -> Path:
    base = os.environ.get("LOCALAPPDATA") or Path.home() / ".local" / "share"
    return Path(base) / "neres_plants"


class Config(BaseSettings):
    model_config = SettingsConfigDict(env_file=RAIZ / ".env", env_file_encoding="utf-8", extra="ignore")

    db_host: str = "127.0.0.1"
    db_puerto: int = 3307
    db_usuario: str = "neres"
    db_clave: str
    db_nombre: str = "neres_plants"

    admin_usuario: str = "admin"
    admin_clave: str = Field(min_length=8)
    # Solo con HTTPS: el navegador no enviará la sesión por http
    cookie_segura: bool = False

    # Fuera del proyecto: Live Server publica la carpeta en la red local y recarga con cada cambio
    dir_reportes: Path = Field(default_factory=lambda: _dir_datos() / "reportes")

    # Páginas de otro puerto que pueden leer el catálogo (Live Server)
    origenes: list[str] = [
        f"http://{host}:{puerto}" for host in ("127.0.0.1", "localhost") for puerto in (5500, 5501)
    ]

    @property
    def url_db(self) -> URL:
        return URL.create(
            "mysql+pymysql",
            username=self.db_usuario,
            password=self.db_clave,
            host=self.db_host,
            port=self.db_puerto,
            database=self.db_nombre,
            query={"charset": "utf8mb4"},
        )


config = Config()
