"""Tablas de MySQL."""

from datetime import datetime
from decimal import Decimal

from sqlalchemy import JSON, CheckConstraint, ForeignKey, Numeric, String
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class Producto(Base):
    __tablename__ = "productos"
    __table_args__ = (
        CheckConstraint("stock >= 0", name="ck_stock"),
        CheckConstraint("stock_minimo >= 0", name="ck_stock_minimo"),
        CheckConstraint("precio >= 0", name="ck_precio"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(100), unique=True)
    nombre: Mapped[str] = mapped_column(String(80))
    texto: Mapped[str] = mapped_column(String(200))
    cuidados: Mapped[str] = mapped_column(String(300))
    nivel_luz: Mapped[int]
    nivel_riego: Mapped[int]
    luz: Mapped[list[str]] = mapped_column(JSON)
    tiempo: Mapped[int]
    mascotas: Mapped[bool]
    precio: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    tamano: Mapped[str] = mapped_column(String(80))
    stock: Mapped[int]
    stock_minimo: Mapped[int] = mapped_column(default=5)
    foto: Mapped[str] = mapped_column(String(500))
    alt: Mapped[str] = mapped_column(String(200))
    activo: Mapped[bool] = mapped_column(default=True)

    movimientos: Mapped[list["Movimiento"]] = relationship(back_populates="producto")


class Movimiento(Base):
    """Cada entrada o salida de stock. No se edita ni se borra."""

    __tablename__ = "movimientos_stock"

    id: Mapped[int] = mapped_column(primary_key=True)
    producto_id: Mapped[int] = mapped_column(ForeignKey("productos.id"))
    cambio: Mapped[int]
    stock_resultante: Mapped[int]
    motivo: Mapped[str] = mapped_column(String(200))
    fecha: Mapped[datetime] = mapped_column(default=datetime.now, index=True)

    producto: Mapped[Producto] = relationship(back_populates="movimientos")
