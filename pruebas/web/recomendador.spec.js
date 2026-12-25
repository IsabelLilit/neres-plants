import { PLANTAS, expect, test } from "./base.js";
import { puntaje, recomendar } from "../../js/reglas.js";

const caja = (page) => page.locator("#test-contenido");

async function responder(page, ...respuestas){
    for (const [i, respuesta] of respuestas.entries()){
        await expect(caja(page)).toContainText(`Pregunta ${i + 1} de 3`);
        await caja(page).locator(".opcion", { has: page.getByText(respuesta, { exact: true }) }).click();
    }
}

const casos = [
    [["Poca", "Muy poco", "No"], ["Sansevieria", "Pothos"]],
    [["Mucha", "Muy poco", "Sí"], ["Suculenta"]],
    [["Media", "Algo", "No"], ["Monstera", "Orquídea"]],
    [["Media", "Algo", "Sí"], ["Orquídea"]] // la Calathea también encaja, pero está agotada
];
for (const [respuestas, esperadas] of casos){
    test(`${respuestas.join(" / ")} → ${esperadas.join(" y ")}`, async ({ page }) => {
        await page.goto("/");
        await responder(page, ...respuestas);
        await expect(caja(page).locator("h4")).toHaveText(esperadas);
        await expect(caja(page).locator("h3"))
            .toHaveText(esperadas.length > 1 ? "Tus plantas ideales" : "Tu planta ideal");
    });
}

test("si nada encaja ofrece escribir a la tienda", async ({ page, api }) => {
    api.plantas = PLANTAS.filter((p) => p.slug === "monstera");
    await page.goto("/");
    await responder(page, "Poca", "Algo", "No");
    await expect(caja(page).locator("h3")).toHaveText("Buscamos una a medida");
    await expect(caja(page).getByRole("link", { name: "Escríbenos" })).toHaveAttribute("href", "#contacto");
});

test("volver conserva la respuesta y repetir empieza de cero", async ({ page }) => {
    await page.goto("/");
    await responder(page, "Media");
    await caja(page).getByRole("button", { name: "Volver" }).click();
    await expect(caja(page).locator(".opcion[aria-pressed=true]")).toContainText("Media");
    await responder(page, "Media", "Algo", "No");
    await caja(page).getByRole("button", { name: "Hacer el test de nuevo" }).click();
    await expect(caja(page)).toContainText("Pregunta 1 de 3");
    await expect(caja(page).locator(".opcion[aria-pressed=true]")).toHaveCount(0);
});

test("reglas: nunca recomienda algo tóxico con mascotas, sin stock o con otra luz", () => {
    for (const luz of ["poca", "media", "mucha"]){
        for (const tiempo of [1, 2, 3]){
            for (const mascotas of [true, false]){
                const elegidas = recomendar(PLANTAS, { luz, tiempo, mascotas });
                expect(elegidas.length).toBeLessThanOrEqual(2);
                for (const p of elegidas){
                    expect(p.stock).toBeGreaterThan(0);
                    expect(p.luz).toContain(luz);
                    if (mascotas) expect(p.mascotas).toBe(true);
                }
            }
        }
    }
});

test("reglas: puntaje según la atención", () => {
    const planta = { luz: ["media"], tiempo: 2, mascotas: true, stock: 1 };
    const con = (tiempo) => puntaje(planta, { luz: "media", tiempo, mascotas: false });
    expect([con(1), con(2), con(3)]).toEqual([3, 6, 5]);
});
