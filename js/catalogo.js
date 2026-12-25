import { TELEFONO_WHATSAPP } from "./config.js";
import { atributosPedido, esc, formatoPrecio, urlFoto } from "./utiles.js";

const nombresLuz = ["", "poca", "media", "mucha"];
const nombresRiego = ["", "poco", "medio", "frecuente"];
const POCAS_UNIDADES = 3;

const iconos = {
    sol: '<circle class="relleno" cx="8" cy="8" r="3.2"/><path d="M8 1v1.6M8 13.4V15M1 8h1.6M13.4 8H15M3 3l1.1 1.1M11.9 11.9L13 13M3 13l1.1-1.1M11.9 4.1L13 3"/>',
    agua: '<path class="relleno" d="M8 1.8C8 1.8 3.2 7.3 3.2 10.2a4.8 4.8 0 0 0 9.6 0C12.8 7.3 8 1.8 8 1.8Z"/>'
};
const huella = `<svg class="huella" viewBox="0 0 16 16" aria-hidden="true"><ellipse cx="8" cy="11.2" rx="3.6" ry="3"/><circle cx="3.4" cy="7" r="1.6"/><circle cx="6.3" cy="4" r="1.6"/><circle cx="9.7" cy="4" r="1.6"/><circle cx="12.6" cy="7" r="1.6"/></svg>`;

const reglasFiltro = {
    "poca-luz": (p) => p.luz.includes("poca"),
    "mucha-luz": (p) => p.luz.includes("mucha"),
    "mascotas": (p) => p.mascotas,
    "facil": (p) => p.tiempo === 1
};

function escala(nivel, tipo){
    const puntos = [1, 2, 3].map((i) =>
        `<svg viewBox="0 0 16 16" class="${i <= nivel ? "lleno" : ""}">${iconos[tipo]}</svg>`);
    return `<span class="escala" aria-hidden="true">${puntos.join("")}</span>`;
}

function ficha(p){
    return `
        <div class="ficha" role="group" aria-label="Cuidados de ${esc(p.nombre)}: luz ${nombresLuz[p.nivelLuz]}, riego ${nombresRiego[p.nivelRiego]}">
            <div class="ficha-fila"><span>Luz</span>${escala(p.nivelLuz, "sol")}<span>${nombresLuz[p.nivelLuz]}</span></div>
            <div class="ficha-fila"><span>Riego</span>${escala(p.nivelRiego, "agua")}<span>${nombresRiego[p.nivelRiego]}</span></div>
            <p class="ficha-nota">${esc(p.cuidados)}</p>
            <p class="ficha-mascota ${p.mascotas ? "apta" : "toxica"}">${huella}${p.mascotas ? "Apta para perros y gatos" : "Tóxica para perros y gatos"}</p>
        </div>`;
}

function textoStock(p){
    if (p.stock === 0) return "Agotada por ahora";
    if (p.stock <= POCAS_UNIDADES) return p.stock === 1 ? "Queda 1 unidad" : `Quedan ${p.stock} unidades`;
    return "Disponible";
}

function tarjeta(p){
    const tamano = p.tamano ? `<small>${esc(p.tamano)}</small>` : "";
    const precio = p.precio === null
        ? `<p class="precio sin-precio">Consulta el precio${tamano}</p>`
        : `<p class="precio">${esc(formatoPrecio(p.precio))}${tamano}</p>`;
    // Sin precio o sin stock no se puede añadir al carrito, pero sí consultar
    const comprable = p.precio !== null && p.stock > 0;
    const accion = comprable
        ? `<button type="button" class="boton boton-pedido" data-anadir="${esc(p.slug)}" aria-label="Añadir ${esc(p.nombre)} al carrito">Añadir</button>`
        : `<a class="boton boton-borde boton-pedido" ${atributosPedido([p.nombre])}>${TELEFONO_WHATSAPP ? "Pedir por WhatsApp" : "Consultar"}</a>`;
    return `
        <article class="planta" data-slug="${esc(p.slug)}">
            <div class="foto-marco">
                <img src="${esc(urlFoto(p.foto, 700))}" alt="${esc(p.alt)}" width="700" height="875" loading="lazy">
            </div>
            <h3>${esc(p.nombre)}</h3>
            <p>${esc(p.texto)}</p>
            ${ficha(p)}
            <p class="stock ${p.stock === 0 ? "agotada" : ""}">${textoStock(p)}</p>
            <div class="compra">${precio}${accion}</div>
        </article>`;
}

/** Dibuja el catálogo con sus filtros. `alAnadir(slug)` se llama al pulsar "Añadir". */
export function iniciarCatalogo(alAnadir){
    const contenedor = document.getElementById("catalogo");
    const resultado = document.getElementById("filtros-resultado");
    const botones = document.querySelectorAll(".filtro");
    const activos = new Set();
    let plantas = null;

    function dibujar(animar = false){
        if (!plantas) return;
        const visibles = plantas.filter((p) => [...activos].every((f) => reglasFiltro[f](p)));
        const vacio = activos.size
            ? `Ninguna planta cumple todos esos filtros. <button type="button" data-limpiar>Quitar filtros</button>`
            : "Todavía no hay plantas en el catálogo.";
        contenedor.innerHTML = visibles.length
            ? visibles.map(tarjeta).join("")
            : `<p class="sin-resultados">${vacio}</p>`;
        resultado.textContent = activos.size ? `${visibles.length} de ${plantas.length} plantas` : "";
        if (!animar) return;
        contenedor.querySelectorAll(".planta").forEach((elemento, i) => {
            elemento.classList.add("reaparece");
            elemento.style.setProperty("--retraso", `${Math.min(i, 5) * 40}ms`);
        });
    }

    botones.forEach((boton) => boton.addEventListener("click", () => {
        const clave = boton.dataset.filtro;
        const activo = !activos.has(clave);
        activo ? activos.add(clave) : activos.delete(clave);
        boton.setAttribute("aria-pressed", activo);
        dibujar(true);
    }));

    contenedor.addEventListener("click", (evento) => {
        const anadir = evento.target.closest("[data-anadir]");
        if (anadir) return alAnadir(anadir.dataset.anadir);
        if (evento.target.closest("[data-limpiar]")){
            activos.clear();
            botones.forEach((b) => b.setAttribute("aria-pressed", "false"));
            dibujar(true);
        }
    });

    return {
        mostrar(nuevas){
            plantas = nuevas;
            dibujar();
        },
        mostrarError(){
            contenedor.innerHTML = `<p class="sin-resultados">No pudimos cargar el catálogo. Recarga la página para intentarlo de nuevo.</p>`;
        }
    };
}
