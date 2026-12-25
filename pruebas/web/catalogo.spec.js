import { PLANTAS, expect, planta, test } from "./base.js";

const tarjetas = (page) => page.locator("#catalogo .planta");
const nombres = (page) => page.locator("#catalogo .planta h3");
const filtro = (page, nombre) => page.getByRole("button", { name: nombre, exact: true });

test("sin API muestra las plantas del archivo y lo avisa", async ({ page }) => {
    await page.goto("/");
    await expect(nombres(page)).toHaveText(PLANTAS.map((p) => p.nombre));
    await expect(page.locator("#aviso-catalogo")).toContainText("La API está apagada");
});

test("con API muestra sus precios y stock", async ({ page, api }) => {
    api.plantas = [{ ...planta("monstera"), precio: 1234.5, stock: 1 }];
    await page.goto("/");
    await expect(tarjetas(page)).toHaveCount(1);
    await expect(tarjetas(page).locator(".precio")).toContainText("$1.234,50");
    await expect(tarjetas(page).locator(".stock")).toHaveText("Queda 1 unidad");
    await expect(page.locator("#aviso-catalogo")).not.toContainText("apagada");
});

const casos = {
    "Poca luz": ["Sansevieria", "Pothos", "Calathea"],
    "Mucho sol": ["Suculenta", "Sansevieria"],
    "Apta para mascotas": ["Suculenta", "Orquídea", "Calathea"],
    "Fácil de cuidar": ["Suculenta", "Sansevieria", "Pothos"]
};
for (const [nombre, esperadas] of Object.entries(casos)){
    test(`filtro «${nombre}»`, async ({ page }) => {
        await page.goto("/");
        await filtro(page, nombre).click();
        await expect(nombres(page)).toHaveText(esperadas);
        await expect(filtro(page, nombre)).toHaveAttribute("aria-pressed", "true");
        await expect(page.locator("#filtros-resultado")).toHaveText(`${esperadas.length} de 6 plantas`);
        await filtro(page, nombre).click();
        await expect(tarjetas(page)).toHaveCount(6);
    });
}

test("los filtros se combinan y se pueden quitar cuando no queda nada", async ({ page }) => {
    await page.goto("/");
    await filtro(page, "Apta para mascotas").click();
    await filtro(page, "Poca luz").click();
    await expect(nombres(page)).toHaveText(["Calathea"]);
    await filtro(page, "Fácil de cuidar").click();
    await expect(page.locator("#catalogo")).toContainText("Ninguna planta cumple");
    await page.getByRole("button", { name: "Quitar filtros" }).click();
    await expect(tarjetas(page)).toHaveCount(6);
    await expect(page.locator(".filtro[aria-pressed=true]")).toHaveCount(0);
});

test("sin stock o sin precio solo se puede consultar", async ({ page, api }) => {
    api.plantas = [{ ...planta("calathea"), stock: 0 }, { ...planta("pothos"), precio: null }];
    await page.goto("/");
    await expect(page.locator("[data-slug=calathea] .stock")).toHaveText("Agotada por ahora");
    await expect(page.locator("[data-slug=pothos] .precio")).toContainText("Consulta el precio");
    await expect(page.locator("[data-anadir]")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Consultar por Pothos" })).toHaveAttribute("href", "#contacto");
});

test("el texto de un producto nunca se interpreta como HTML", async ({ page, api }) => {
    const malo = `<img src=x onerror="window.atacado=true">`;
    api.plantas = [{ ...planta("monstera"), nombre: malo, texto: malo, cuidados: malo, alt: malo, tamano: malo }];
    await page.goto("/");
    await expect(nombres(page)).toHaveText(malo);
    await expect(page.locator("#catalogo img")).toHaveCount(1);
    expect(await page.evaluate(() => window.atacado)).toBeUndefined();
});
