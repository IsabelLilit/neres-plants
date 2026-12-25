# Arquitectura

```text
Navegador ── index.html ── GET /api/productos ─┐
          │      └─ si la API no responde: datos/plantas.json
          └─ admin.html ── /api/admin/... ─────┤
                                               └─ FastAPI ── MySQL (puerto 3307)
                                                     └─ un reporte CSV por día
```

## Páginas (`js/`)

| Archivo | Qué hace |
| --- | --- |
| `principal.js` | Une las piezas de la tienda |
| `config.js` | WhatsApp, moneda, dirección de la API |
| `datos.js` | Pide las plantas a la API o al archivo de respaldo |
| `catalogo.js` | Tarjetas y filtros |
| `reglas.js` | Puntaje del recomendador, sin nada de pantalla |
| `recomendador.js`, `escena.js` | Preguntas del test y dibujo animado |
| `carrito.js` | Carrito, guardado en `localStorage` |
| `admin.js` | Panel |
| `utiles.js` | Precios, fotos, enlaces y `esc()` |

Todo texto que venga de los datos debe pasar por `esc()` antes de ir a `innerHTML`.

**Recomendador.** Descarta las plantas sin stock, las que no toleran la luz elegida y, si hay mascotas, las tóxicas. Luego suma 3 puntos por la luz, 2 si la persona tiene tiempo suficiente y 1 más si coincide exacto. Muestra las dos mejores.

## API (`api/`)

| Ruta | Uso |
| --- | --- |
| `GET /api/productos` | Catálogo público: solo lo que está a la venta |
| `POST`, `GET`, `DELETE /api/sesion` | Entrar, comprobar y salir |
| `GET`, `POST /api/admin/productos` | Listar y crear |
| `PUT /api/admin/productos/{id}` | Editar (no cambia el stock) |
| `POST /api/admin/productos/{id}/stock` | Sumar o restar unidades |
| `GET /api/admin/productos/{id}/movimientos` | Últimos 50 movimientos |
| `GET /api/admin/reporte` | Inventario en este momento |
| `GET`, `POST /api/admin/reportes` | Listar los CSV, o crear el de hoy |
| `GET /api/admin/reportes/{fecha}` | Descargar un CSV |

Las rutas `/api/admin` exigen sesión. La sesión va en una cookie que JavaScript no puede leer, dura 8 horas y se pierde al reiniciar la API.

## Base de datos

- `productos`: datos, precio, stock y stock mínimo de cada planta.
- `movimientos_stock`: cada entrada o salida, con motivo, fecha y stock resultante.

Las tablas se crean solas al encender. Si `productos` está vacía, se carga `datos/plantas.json`; después ese archivo ya no cambia la base. Si modificas `modelos.py`, las tablas existentes **no** se actualizan solas: hay que hacerlo con `ALTER TABLE`.

## Dónde se guarda

La base y los reportes están en `%LOCALAPPDATA%\neres_plants`, fuera del proyecto, porque Live Server publica la carpeta en la red local y recarga la página con cada cambio. Es un MySQL propio, independiente de los de Laragon y XAMPP.

El archivo `.env` tiene las claves de esa base. No lo borres sin guardar una copia y no lo subas a GitHub (ya está en `.gitignore`).

## Si se publica en internet

Hace falta HTTPS con `COOKIE_SEGURA=true` en `.env`, un solo proceso de la API (las sesiones están en memoria) y copias de seguridad de MySQL.
