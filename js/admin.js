import { esc, formatoPrecio } from "./utiles.js";

const $ = (id) => document.getElementById(id);
const aviso = $("aviso");
const formAcceso = $("acceso");
const formProducto = $("form-producto");
const formStock = $("form-stock");
const ESTADOS = { ok: "Disponible", bajo: "Stock bajo", agotado: "Agotado" };
let productos = [];
let editando = null; // producto abierto en un diálogo; null al crear uno nuevo

/* ---------- API ---------- */
class ErrorApi extends Error {
    constructor(estado, mensaje){
        super(mensaje);
        this.estado = estado;
    }
}

async function api(ruta, metodo = "GET", datos){
    const respuesta = await fetch(`/api/${ruta}`, {
        method: metodo,
        headers: datos ? { "Content-Type": "application/json" } : {},
        body: datos && JSON.stringify(datos)
    });
    if (respuesta.status === 204) return null;
    const cuerpo = await respuesta.json().catch(() => null);
    if (respuesta.ok) return cuerpo;
    const detalle = cuerpo?.detail;
    throw new ErrorApi(respuesta.status, Array.isArray(detalle)
        ? `Revisa estos campos: ${[...new Set(detalle.map((d) => d.loc[1] ?? d.loc[0]))].join(", ")}`
        : detalle ?? `La API respondió con un error (${respuesta.status})`);
}

/** Ejecuta una acción, muestra su error donde corresponde y vuelve al acceso si venció la sesión. */
async function intentar(accion, dondeError = aviso){
    dondeError.textContent = "";
    aviso.classList.remove("mal");
    try {
        await accion();
    } catch (error){
        if (error instanceof ErrorApi && error.estado === 401 && formAcceso.hidden){
            document.querySelectorAll("dialog[open]").forEach((d) => d.close());
            mostrarAcceso();
            dondeError = aviso;
        }
        if (dondeError === aviso) aviso.classList.add("mal");
        dondeError.textContent = error instanceof ErrorApi ? error.message : "No hay conexión con la API.";
    }
}

/** Igual que intentar(), pero para formularios: evita que se envíen dos veces. */
function alEnviar(formulario, accion, dondeError = formulario.querySelector(".error")){
    formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        const boton = formulario.querySelector("button.boton");
        boton.disabled = true;
        await intentar(accion, dondeError);
        boton.disabled = false;
    });
}

/* ---------- Acceso ---------- */
function mostrarAcceso(){
    formAcceso.hidden = false;
    $("panel").hidden = $("salir").hidden = true;
    formAcceso.reset();
    formAcceso.elements.usuario.focus();
}

async function mostrarPanel(){
    await cargar();
    formAcceso.hidden = true;
    $("panel").hidden = $("salir").hidden = false;
}

alEnviar(formAcceso, async () => {
    const { usuario, clave } = formAcceso.elements;
    await api("sesion", "POST", { usuario: usuario.value, clave: clave.value });
    await mostrarPanel();
}, aviso);

$("salir").addEventListener("click", () => intentar(async () => {
    await api("sesion", "DELETE");
    mostrarAcceso();
}));

/* ---------- Listado ---------- */
async function cargar(){
    const [lista, reporte, fechas] = await Promise.all([
        api("admin/productos"), api("admin/reporte"), api("admin/reportes")
    ]);
    productos = lista;
    const resumen = {
        "Unidades en stock": reporte.unidades.toLocaleString("es"),
        "Valor del inventario": formatoPrecio(reporte.valorTotal),
        "Con stock bajo": reporte.bajos,
        "Agotados": reporte.agotados
    };
    $("resumen").innerHTML = Object.entries(resumen)
        .map(([titulo, valor]) => `<div><dt>${titulo}</dt><dd>${esc(valor)}</dd></div>`).join("");

    const filas = new Map(reporte.filas.map((f) => [f.nombre, f]));
    $("productos").innerHTML = productos.map((p) => fila(p, filas.get(p.nombre))).join("")
        || `<tr><td colspan="6">Todavía no hay productos.</td></tr>`;
    $("reportes").innerHTML = fechas
        .map((f) => `<li><a href="/api/admin/reportes/${f}" download>Inventario del ${f.split("-").reverse().join("/")}</a></li>`).join("")
        || "<li>Todavía no hay reportes.</li>";
}

function fila(p, datos){
    const estado = !p.activo ? ["oculto", "No está a la venta"]
        : p.stock === 0 ? ["agotado", ESTADOS.agotado]
        : p.stock <= p.stockMinimo ? ["bajo", ESTADOS.bajo] : ["ok", ESTADOS.ok];
    const nombre = esc(p.nombre);
    return `
        <tr data-id="${p.id}">
            <th scope="row">${nombre}<small>${esc(p.tamano)}</small></th>
            <td class="numero">${p.precio === null ? "Consultar" : esc(formatoPrecio(p.precio))}</td>
            <td class="numero">${p.stock}<small>mínimo ${p.stockMinimo}</small></td>
            <td><span class="estado ${estado[0]}">${estado[1]}</span></td>
            <td class="numero">+${datos?.entradas ?? 0} / −${datos?.salidas ?? 0}</td>
            <td>
                <button type="button" class="volver" data-accion="stock" aria-label="Ajustar stock de ${nombre}">Stock</button>
                <button type="button" class="volver" data-accion="editar" aria-label="Editar ${nombre}">Editar</button>
            </td>
        </tr>`;
}

$("productos").addEventListener("click", (evento) => {
    const boton = evento.target.closest("[data-accion]");
    if (!boton) return;
    const producto = productos.find((p) => p.id === Number(boton.closest("tr").dataset.id));
    boton.dataset.accion === "stock" ? intentar(() => abrirStock(producto)) : abrirProducto(producto);
});

/* ---------- Crear y editar ---------- */
function abrirProducto(producto){
    editando = producto;
    formProducto.reset();
    formProducto.querySelector(".error").textContent = "";
    $("titulo-producto").textContent = producto ? `Editar ${producto.nombre}` : "Nuevo producto";
    $("campo-stock").hidden = Boolean(producto); // el stock existente se cambia con movimientos
    if (producto){
        for (const campo of formProducto.elements){
            if (!(campo.name in producto)) continue;
            if (campo.name === "luz") campo.checked = producto.luz.includes(campo.value);
            else if (campo.type === "checkbox") campo.checked = producto[campo.name];
            else campo.value = producto[campo.name] ?? "";
        }
    }
    $("dialogo-producto").showModal();
}

$("nuevo").addEventListener("click", () => abrirProducto(null));

alEnviar(formProducto, async () => {
    const campos = formProducto.elements;
    const datos = Object.fromEntries(
        ["nombre", "tamano", "texto", "cuidados", "foto", "alt"].map((c) => [c, campos[c].value.trim()]));
    for (const c of ["nivelLuz", "nivelRiego", "tiempo", "stockMinimo"]) datos[c] = Number(campos[c].value);
    datos.precio = campos.precio.value === "" ? null : campos.precio.value;
    datos.luz = [...campos.luz].filter((c) => c.checked).map((c) => c.value);
    datos.mascotas = campos.mascotas.checked;
    datos.activo = campos.activo.checked;
    if (!datos.luz.length) throw new ErrorApi(422, "Marca al menos un lugar donde anda bien.");
    if (editando) await api(`admin/productos/${editando.id}`, "PUT", datos);
    else await api("admin/productos", "POST", { ...datos, stock: Number(campos.stock.value) });
    $("dialogo-producto").close();
    await intentar(cargar);
    if (!aviso.textContent) aviso.textContent = `${datos.nombre}: cambios guardados.`;
});

/* ---------- Stock ---------- */
async function abrirStock(producto){
    const movimientos = await api(`admin/productos/${producto.id}/movimientos`);
    editando = producto;
    formStock.reset();
    formStock.querySelector(".error").textContent = "";
    $("titulo-stock").textContent = `Stock de ${producto.nombre}: ${producto.stock}`;
    $("movimientos").innerHTML = movimientos.map((m) => `
        <li>${new Date(m.fecha).toLocaleString("es", { dateStyle: "short", timeStyle: "short" })}:
            <strong>${m.cambio > 0 ? "+" : "−"}${Math.abs(m.cambio)}</strong> (quedaron ${m.stockResultante}). ${esc(m.motivo)}</li>`).join("")
        || "<li>Sin movimientos.</li>";
    $("dialogo-stock").showModal();
}

alEnviar(formStock, async () => {
    const { signo, unidades, motivo } = formStock.elements;
    const producto = await api(`admin/productos/${editando.id}/stock`, "POST", {
        cambio: Number(signo.value) * Number(unidades.value),
        motivo: motivo.value
    });
    $("dialogo-stock").close();
    await intentar(cargar);
    if (!aviso.textContent) aviso.textContent = `${producto.nombre}: ahora hay ${producto.stock} unidades.`;
});

/* ---------- Reportes ---------- */
$("generar").addEventListener("click", () => intentar(async () => {
    await api("admin/reportes", "POST");
    await cargar();
    aviso.textContent = "Reporte de hoy actualizado.";
}));

document.querySelectorAll("[data-cerrar]").forEach((b) =>
    b.addEventListener("click", () => b.closest("dialog").close()));

/* ---------- Inicio ---------- */
api("sesion").then(() => intentar(mostrarPanel), (error) => {
    mostrarAcceso();
    if (error instanceof ErrorApi && error.estado === 401) return;
    aviso.classList.add("mal");
    aviso.textContent = "El panel necesita la API. Enciéndela con «npm start» y abre http://127.0.0.1:8000/admin";
});
