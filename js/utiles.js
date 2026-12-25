import { MONEDA, TELEFONO_WHATSAPP } from "./config.js";

const ENTIDADES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Escapa un texto para meterlo en HTML: los datos pueden venir del panel. */
export const esc = (texto) => String(texto ?? "").replace(/[&<>"']/g, (c) => ENTIDADES[c]);

export function formatoPrecio(valor){
    const decimales = Number.isInteger(valor) ? 0 : 2;
    return MONEDA.simbolo + valor.toLocaleString(MONEDA.formato, {
        minimumFractionDigits: decimales,
        maximumFractionDigits: decimales
    });
}

/** La foto puede ser un id de Unsplash ("photo-..."), una dirección https o un archivo del proyecto. */
export const urlFoto = (foto, ancho) => foto.startsWith("photo-")
    ? `https://images.unsplash.com/${foto}?w=${ancho}&q=80&auto=format&fit=crop`
    : foto;

/** Atributos del enlace para pedir por WhatsApp o, si no hay número, ir a contacto. */
export function atributosPedido(nombres){
    const lista = nombres.join(" y ");
    if (!TELEFONO_WHATSAPP) return `href="#contacto" aria-label="${esc(`Consultar por ${lista}`)}"`;
    const mensaje = encodeURIComponent(`Hola Nere's Plants, quiero pedir: ${lista}.`);
    return `href="https://wa.me/${TELEFONO_WHATSAPP}?text=${mensaje}" target="_blank" rel="noopener"
        aria-label="${esc(`Pedir ${lista} por WhatsApp (se abre en otra pestaña)`)}"`;
}
