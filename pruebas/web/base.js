/* Punto de partida de las pruebas de la tienda: sin internet y con la API que diga cada prueba. */
import { readFileSync } from "node:fs";
import { test as original, expect } from "@playwright/test";

export { expect };
export const PLANTAS = JSON.parse(readFileSync(new URL("../../datos/plantas.json", import.meta.url), "utf8"));
export const planta = (slug) => PLANTAS.find((p) => p.slug === slug);

export const test = original.extend({
    // Lista de plantas que devuelve la API, o null si está apagada. Se puede cambiar durante la prueba.
    api: async ({}, use) => use({ plantas: null }),
    page: async ({ page, api, baseURL }, use) => {
        const errores = [];
        page.on("pageerror", (e) => errores.push(e.message));
        await page.route((url) => url.origin !== baseURL, (ruta) => ruta.abort());
        await page.route("http://127.0.0.1:8000/api/productos", (ruta) => api.plantas
            ? ruta.fulfill({ json: api.plantas, headers: { "Access-Control-Allow-Origin": baseURL } })
            : ruta.abort());
        await use(page);
        expect(errores, "errores de JavaScript en la página").toEqual([]);
    }
});
