/* Carrito de demostración: vive en este navegador, no cobra ni descuenta stock. */
import { esc, formatoPrecio } from "./utiles.js";

const CLAVE = "neres-carrito";

function leer(){
    try {
        const guardado = JSON.parse(localStorage.getItem(CLAVE));
        return new Map(Object.entries(guardado ?? {}).filter(([, n]) => Number.isInteger(n) && n > 0));
    } catch {
        return new Map(); // almacenamiento bloqueado o dañado: carrito vacío
    }
}

function guardar(lineas){
    try {
        localStorage.setItem(CLAVE, JSON.stringify(Object.fromEntries(lineas)));
    } catch { /* sin almacenamiento, el carrito dura lo que la página abierta */ }
}

/** `recargar()` debe devolver las plantas al día; se usa para comprobar precio y stock al finalizar. */
export function iniciarCarrito(recargar){
    const dialogo = document.getElementById("carrito");
    const contenido = document.getElementById("carrito-contenido");
    const cuenta = document.getElementById("carrito-cuenta");
    const mensaje = document.getElementById("carrito-mensaje");
    let lineas = leer();
    let plantas = new Map();

    /** Ajusta el carrito al stock actual. */
    function ajustar(){
        for (const [slug, cantidad] of lineas){
            const p = plantas.get(slug);
            const maximo = p && p.precio !== null ? p.stock : 0;
            if (cantidad <= maximo) continue;
            maximo ? lineas.set(slug, maximo) : lineas.delete(slug);
        }
    }

    const total = () => [...lineas].reduce(
        (suma, [slug, n]) => suma + Math.round(plantas.get(slug).precio * 100) * n, 0) / 100;

    function linea([slug, cantidad]){
        const p = plantas.get(slug);
        const nombre = esc(p.nombre);
        return `
            <li class="carrito-linea" data-slug="${esc(slug)}">
                <div>
                    <strong>${nombre}</strong>
                    <span>${esc(formatoPrecio(p.precio))} por unidad</span>
                </div>
                <div class="cantidad">
                    <button type="button" data-cambio="-1" aria-label="Quitar una unidad de ${nombre}">−</button>
                    <span aria-label="Cantidad de ${nombre}">${cantidad}</span>
                    <button type="button" data-cambio="1" aria-label="Agregar una unidad de ${nombre}" ${cantidad >= p.stock ? "disabled" : ""}>+</button>
                </div>
                <span class="carrito-subtotal">${esc(formatoPrecio(Math.round(p.precio * 100) * cantidad / 100))}</span>
                <button type="button" class="volver" data-eliminar aria-label="Eliminar ${nombre} del carrito">Eliminar</button>
            </li>`;
    }

    function dibujar(){
        cuenta.textContent = [...lineas.values()].reduce((a, b) => a + b, 0);
        contenido.innerHTML = lineas.size
            ? `<ul class="carrito-lineas">${[...lineas].map(linea).join("")}</ul>
               <p class="carrito-total"><span>Total</span><strong id="carrito-total">${esc(formatoPrecio(total()))}</strong></p>
               <button type="button" class="boton" data-finalizar>Simular compra</button>`
            : `<p class="carrito-vacio">Tu carrito está vacío.</p>`;
    }

    function actualizar(){
        guardar(lineas);
        dibujar();
    }

    function cambiar(slug, diferencia){
        const p = plantas.get(slug);
        if (!p) return;
        const cantidad = (lineas.get(slug) ?? 0) + diferencia;
        if (cantidad > p.stock){
            mensaje.textContent = `No hay más unidades de ${p.nombre}.`;
            return;
        }
        mensaje.textContent = "";
        cantidad > 0 ? lineas.set(slug, cantidad) : lineas.delete(slug);
        actualizar();
    }

    /** Cantidades y precios actuales, para detectar si algo cambió. */
    const resumen = () => JSON.stringify([...lineas].map(([slug, n]) => [slug, n, plantas.get(slug).precio]));

    async function finalizar(boton){
        boton.disabled = true;
        mensaje.textContent = "Comprobando stock…";
        try {
            const antes = resumen();
            await recargar(); // llama a usarPlantas(), que ajusta cantidades
            if (resumen() !== antes){
                mensaje.textContent = "Cambió el precio o el stock. Revisa tu carrito antes de seguir.";
                return;
            }
            lineas = new Map();
            actualizar();
            mensaje.textContent = "¡Compra simulada! Esto es una demostración: no se cobró ni se reservó nada.";
        } catch {
            mensaje.textContent = "No pudimos comprobar el stock. Inténtalo de nuevo.";
            boton.disabled = false;
        } finally {
            document.getElementById("cerrar-carrito").focus(); // el botón pulsado pudo desaparecer
        }
    }

    contenido.addEventListener("click", (evento) => {
        const boton = evento.target.closest("button");
        if (!boton) return;
        if ("finalizar" in boton.dataset) return finalizar(boton);
        const { slug } = boton.closest(".carrito-linea").dataset;
        const cambio = "eliminar" in boton.dataset ? -lineas.get(slug) : Number(boton.dataset.cambio);
        const selector = "cambio" in boton.dataset ? `[data-cambio="${boton.dataset.cambio}"]` : null;
        cambiar(slug, cambio);
        // Al redibujar se pierde el foco: se devuelve al mismo botón o, si ya no está, a "Cerrar"
        const mismo = selector && [...contenido.querySelectorAll(".carrito-linea")]
            .find((l) => l.dataset.slug === slug)?.querySelector(selector);
        (mismo && !mismo.disabled ? mismo : document.getElementById("cerrar-carrito")).focus();
    });
    document.getElementById("abrir-carrito").addEventListener("click", () => {
        mensaje.textContent = "";
        dialogo.showModal();
    });
    document.getElementById("cerrar-carrito").addEventListener("click", () => dialogo.close());
    dialogo.addEventListener("click", (evento) => {
        if (evento.target === dialogo) dialogo.close(); // clic en el fondo
    });

    return {
        usarPlantas(lista){
            plantas = new Map(lista.map((p) => [p.slug, p]));
            ajustar();
            actualizar();
        },
        anadir(slug){
            cambiar(slug, 1);
            dialogo.showModal();
        }
    };
}
