// COMPLETAR: número de WhatsApp con código de país, sin "+" ni espacios (por ejemplo "5491112345678").
// Mientras esté vacío, los botones de pedido llevan a la sección de contacto.
export const TELEFONO_WHATSAPP = "";

// COMPLETAR: cámbialo a false cuando hayas puesto tus precios reales.
export const PRECIOS_DEMOSTRACION = true;

// COMPLETAR: símbolo de tu moneda y formato de los números ("es-ES", "es-MX", "es-AR"...).
export const MONEDA = { simbolo: "$", formato: "es-AR" };

// Dirección de la API cuando la tienda esté publicada en internet. Vacía: se usa datos/plantas.json.
const API_PUBLICADA = "";

// Puertos de servidores que solo entregan archivos (Live Server y el de las pruebas).
const PUERTOS_SOLO_ARCHIVOS = ["5500", "5501", "4173"];

export const esLocal = ["localhost", "127.0.0.1"].includes(location.hostname);

/** Dirección base de la API, o null si no hay ninguna a la que preguntar. */
export function direccionApi(){
    if (!esLocal) return API_PUBLICADA || null;
    return PUERTOS_SOLO_ARCHIVOS.includes(location.port) ? "http://127.0.0.1:8000" : "";
}
