from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from .config import config

motor = create_engine(config.url_db, pool_pre_ping=True)
Sesion = sessionmaker(motor, expire_on_commit=False)


def _sesion() -> Iterator[Session]:
    with Sesion() as sesion:
        yield sesion


DB = Annotated[Session, Depends(_sesion)]
