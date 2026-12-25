# Nere's Plants

Tienda de plantas con catálogo, test para elegir planta, carrito de demostración y panel de inventario.

**[Ver la demo](https://isabellilit.github.io/neres-plants/)** · [Resultados de las pruebas](docs/evidencia/README.md) · [Arquitectura en detalle](docs/ARQUITECTURA.md)

> Proyecto de portafolio. La tienda, los precios, el stock y los datos de contacto son ficticios, y el carrito no cobra ni envía nada.
> La demo muestra solo la tienda. El panel, la API y MySQL se ejecutan en local.

![Portada de la tienda con el resultado del test: Monstera y Orquídea](docs/capturas/tienda.jpg)

## Qué incluye

- **Catálogo** con filtros por luz, mascotas y facilidad de cuidado.
- **Recomendador:** tres preguntas y hasta dos plantas sugeridas. Nunca propone una tóxica a quien tiene mascotas, una agotada o una que no tolere la luz. Si nada encaja del todo, explica por qué.
- **Carrito de demostración** que respeta el stock y avisa si cambió un precio.
- **Panel de inventario** con historial de entradas y salidas, y un reporte diario en CSV para Excel.
- **API documentada** con FastAPI y MySQL.
- **Pruebas automáticas** de la tienda, el panel y la API.

| Parte | Tecnología |
| --- | --- |
| Páginas | HTML, CSS y JavaScript (módulos, sin compilación), GSAP |
| API | Python, FastAPI, SQLAlchemy |
| Base de datos | MySQL 8 |
| Pruebas | Playwright y pytest |

## Capturas

| Catálogo | Carrito |
| --- | --- |
| ![Catálogo con filtros y fotos de plantas](docs/capturas/catalogo.jpg) | ![Carrito abierto con dos monsteras y el total](docs/capturas/carrito.jpg) |

| Panel de inventario | Movimientos de stock |
| --- | --- |
| ![Panel con resumen del inventario y tabla de productos](docs/capturas/panel.png) | ![Formulario de stock con los últimos movimientos](docs/capturas/panel-stock.png) |

| API en Swagger | En el celular |
| --- | --- |
| ![Lista de rutas de la API en Swagger](docs/capturas/swagger.png) | <img src="docs/capturas/celular.jpg" alt="La tienda en un celular" width="260"> |

## Arquitectura

```mermaid
flowchart LR
    visitante(["Visitante"]) --> tienda["Tienda<br>index.html"]
    persona(["Administrador"]) --> panel["Panel<br>admin.html"]
    tienda -->|"GET /api/productos"| api["API<br>FastAPI"]
    tienda -.->|"si no hay API"| respaldo[("datos/plantas.json")]
    panel -->|"/api/admin con sesión"| api
    api --> mysql[("MySQL<br>productos y movimientos")]
    api -->|"una vez por día"| csv["Reporte CSV"]
```

En GitHub Pages no hay API, así que la demo sigue la línea punteada y lee `datos/plantas.json`. Es la misma página, sin cambios. Los detalles están en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

## Ejecutar en local con la API y MySQL

### 1. Requisitos

- [Node.js 20](https://nodejs.org/) o más nuevo
- [Python 3.10](https://www.python.org/downloads/) o más nuevo
- [MySQL 8](https://dev.mysql.com/downloads/mysql/). Basta con tenerlo instalado: no hace falta configurarlo ni encenderlo

En Windows también sirven el Python y el MySQL que trae Laragon.

### 2. Descargar y preparar

```powershell
git clone https://github.com/IsabelLilit/neres-plants.git
cd neres-plants
npm.cmd install
npm.cmd run preparar
```

`preparar` instala las dependencias de Python en `.venv`, crea un archivo `.env` con contraseñas al azar y crea una base MySQL solo para este proyecto, en el puerto 3307. No toca otras bases que tengas.

> En Windows se usa `npm.cmd` porque PowerShell suele bloquear `npm`. En otras terminales escribe `npm`.

### 3. Encender

```powershell
npm.cmd start
```

Enciende MySQL y la API juntos. La primera vez carga las siete plantas ficticias. Ctrl+C apaga todo.

| Qué | Dónde |
| --- | --- |
| Tienda | http://127.0.0.1:8000 |
| Panel | http://127.0.0.1:8000/admin |
| Swagger | http://127.0.0.1:8000/docs |

Para entrar al panel usa `ADMIN_USUARIO` y `ADMIN_CLAVE` del archivo `.env`.

### Si algo falla

| Mensaje | Solución |
| --- | --- |
| No encuentro mysqld.exe | Indica la carpeta `bin` de MySQL: `$env:MYSQL_BIN = "C:\ruta\bin"` |
| Hace falta Python 3.10 | Indica el programa: `$env:PYTHON = "C:\ruta\python.exe"` |
| El puerto 3307 lo usa otro programa | Cambia `DB_PUERTO` en `.env` |
| El puerto 8000 ya está en uso | La tienda ya está encendida en otra terminal |

## Credenciales

El repositorio no contiene ninguna. `.env` se crea en cada equipo con claves distintas y está en `.gitignore`; [`.env.ejemplo`](.env.ejemplo) solo muestra qué variables hay. La base y los reportes se guardan fuera de la carpeta del proyecto. La clave que aparece en `scripts/` es de usar y tirar: solo existe mientras corren las pruebas o las capturas.

## Pruebas

```powershell
npm.cmd test               # tienda, en escritorio y celular
npm.cmd run test:todo      # además, panel y API con MySQL
npm.cmd run evidencia      # lo mismo, y guarda los resultados en docs/evidencia
```

Usan bases aparte, nunca la de la tienda. En Windows se ejecutan con Edge; en otros sistemas, instala antes el navegador con `npx playwright install chromium`.

## Administrar la tienda

- **Productos y precios:** en el panel, «Nuevo producto» o «Editar». Sin precio, la tienda muestra «Consulta el precio». Para retirar una planta, desmarca «A la venta».
- **Stock:** cambia con entradas y salidas, cada una con su motivo.
- **Reporte:** se crea uno por día mientras la tienda está encendida. A mano: `npm.cmd run reporte`.
- **Plantas nuevas del archivo:** `npm.cmd run incorporar` agrega a MySQL las que falten de `datos/plantas.json`, sin borrar, cambiar ni duplicar las que ya tienes. Entran sin precio y sin stock, porque los del archivo son ficticios; complétalos en el panel. Con `npm.cmd run incorporar -- --demo` entran con los ficticios.
- **WhatsApp y moneda:** en `js/config.js`.

## Mantener este repositorio

```powershell
npm.cmd run capturas       # rehace las capturas con datos ficticios
npm.cmd run publicar       # actualiza la demo de GitHub Pages
```

`publicar` envía a la rama `gh-pages` solo la tienda: ni la API, ni el panel, ni `.env`.

## Carpetas

```text
index.html, admin.html   Páginas de la tienda y del panel
css/, js/                Estilos y código de las páginas
datos/plantas.json       Catálogo ficticio: inicial y de respaldo
img/                     Fotos propias del proyecto
api/                     API, base de datos y reportes
scripts/                 Preparar, encender, probar y publicar
pruebas/                 web (tienda), panel y api
docs/                    Arquitectura, capturas y evidencia
```

Fotos provisorias de [Unsplash](https://unsplash.com/): Fujiphilm, Wander Fleur, Earl Wilcox, Kara Eads y feey. La de la aspidistra es de frau-doktor, de dominio público, en [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Aspidistra-elatior.jpg).

Cuidados y toxicidad de la aspidistra: [ASPCA](https://www.aspca.org/pet-care/aspca-poison-control/toxic-and-non-toxic-plants/cast-iron-plant) y [NC State Extension](https://plants.ces.ncsu.edu/plants/aspidistra-elatior/common-name/cast-iron-plant/).
