import { direccionApi } from "./config.js";

const ESPERA_API = 3000;

/**
 * Pide las plantas a la API. Si no responde, usa datos/plantas.json,
 * así la página funciona también sin servidor.
 * @returns {Promise<{plantas: object[], origen: "api" | "archivo"}>}
 */
export async function cargarPlantas(){
    const api = direccionApi();
    if (api !== null){
        try {
            const respuesta = await fetch(`${api}/api/productos`, { signal: AbortSignal.timeout(ESPERA_API) });
            if (!respuesta.ok) throw new Error(`La API respondió ${respuesta.status}`);
            return { plantas: await respuesta.json(), origen: "api" };
        } catch (error){
            console.info("API no disponible, se usa datos/plantas.json.", error.message);
        }
    }
    const respuesta = await fetch("datos/plantas.json");
    if (!respuesta.ok) throw new Error("No se pudo cargar el catálogo");
    return { plantas: await respuesta.json(), origen: "archivo" };
}
