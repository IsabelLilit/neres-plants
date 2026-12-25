import { PLANTAS, expect, planta, test } from "./base.js";
import { avisoTiempo, explicar, recomendar } from "../../js/reglas.js";

const LUZ = { Poca: "poca", Media: "media", Mucha: "mucha" };
const TIEMPO = { "Muy poco": 1, "Algo": 2, "Bastante": 3 };
const MASCOTAS = { "Sí": true, "No": false };

/** Las 18 combinaciones y lo que debe salir con el catálogo de demostración. */
const COMBINACIONES = [
    ["Poca", "Muy poco", "Sí", ["Aspidistra"]],
    ["Poca", "Algo", "Sí", ["Aspidistra"]],
    ["Poca", "Bastante", "Sí", ["Aspidistra"]], // la Calathea encajaría, pero está agotada
    ["Poca", "Muy poco", "No", ["Sansevieria", "Pothos"]],
    ["Poca", "Algo", "No", ["Sansevieria", "Pothos"]],
    ["Poca", "Bastante", "No", ["Sansevieria", "Pothos"]],
    ["Media", "Muy poco", "Sí", ["Aspidistra"]],
    ["Media", "Algo", "Sí", ["Orquídea", "Aspidistra"]],
    ["Media", "Bastante", "Sí", ["Orquídea", "Aspidistra"]],
    ["Media", "Muy poco", "No", ["Sansevieria", "Pothos"]],
    ["Media", "Algo", "No", ["Monstera", "Orquídea"]],
    ["Media", "Bastante", "No", ["Monstera", "Orquídea"]],
    ["Mucha", "Muy poco", "Sí", ["Suculenta"]],
    ["Mucha", "Algo", "Sí", ["Suculenta"]],
    ["Mucha", "Bastante", "Sí", ["Suculenta"]],
    ["Mucha", "Muy poco", "No", ["Suculenta", "Sansevieria"]],
    ["Mucha", "Algo", "No", ["Suculenta", "Sansevieria"]],
    ["Mucha", "Bastante", "No", ["Suculenta", "Sansevieria"]]
];
const respuestasDe = ([luz, tiempo, mascotas]) =>
    ({ luz: LUZ[luz], tiempo: TIEMPO[tiempo], mascotas: MASCOTAS[mascotas] });

// Catálogos para provocar cada situación
const SIN_ASPIDISTRA = PLANTAS.filter((p) => p.slug !== "aspidistra");
const CON_CALATHEA = SIN_ASPIDISTRA.map((p) => p.slug === "calathea" ? { ...p, stock: 5 } : p);

const caja = (page) => page.locator("#test-contenido");
const titulo = (page) => caja(page).locator("h3");
const nombres = (page) => caja(page).locator("h4");
const cambiar = (page) => caja(page).getByRole("button", { name: "Cambiar mis respuestas" });
const marcada = (page) => caja(page).locator(".opcion[aria-pressed=true]");

async function responder(page, ...respuestas){
    for (const [i, respuesta] of respuestas.entries()){
        await expect(caja(page)).toContainText(`Pregunta ${i + 1} de 3`);
        await caja(page).locator(".opcion", { has: page.getByText(respuesta, { exact: true }) }).click();
    }
}

/** Contraste (WCAG) entre el texto de un elemento y el primer fondo opaco que tiene detrás. */
const contraste = (elemento) => elemento.evaluate((e) => {
    const rgb = (color) => color.match(/[\d.]+/g).map(Number);
    const brillo = (color) => {
        const [r, g, b] = rgb(color).map((v) => v / 255).map((v) => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    let fondo = e;
    while (rgb(getComputedStyle(fondo).backgroundColor)[3] === 0) fondo = fondo.parentElement;
    const [a, b] = [getComputedStyle(e).color, getComputedStyle(fondo).backgroundColor].map(brillo).sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
});

/* ---------- Las 18 combinaciones ---------- */
test("la tabla cubre las 18 combinaciones sin repetir", () => {
    expect(new Set(COMBINACIONES.map((c) => c.slice(0, 3).join())).size).toBe(18);
});

for (const luz of Object.keys(LUZ)){
    test(`en pantalla: las 6 combinaciones con luz «${luz}»`, async ({ page }) => {
        await page.goto("/");
        for (const combinacion of COMBINACIONES.filter((c) => c[0] === luz)){
            const [, tiempo, mascotas, esperadas] = combinacion;
            await test.step(`${luz} / ${tiempo} / ${mascotas}`, async () => {
                await responder(page, luz, tiempo, mascotas);
                await expect(nombres(page)).toHaveText(esperadas);
                await expect(titulo(page))
                    .toHaveText(esperadas.length > 1 ? "Tus plantas ideales" : "Tu planta ideal");
                await expect(caja(page).locator(".mas-tiempo")).toHaveCount(0);
                await caja(page).getByRole("button", { name: "Hacer el test de nuevo" }).click();
                await expect(marcada(page)).toHaveCount(0);
            });
        }
    });
}

const CATALOGOS = {
    "de demostración": PLANTAS,
    "sin aspidistra": SIN_ASPIDISTRA,
    "sin aspidistra y con calathea": CON_CALATHEA,
    "todo agotado": PLANTAS.map((p) => ({ ...p, stock: 0 })),
    "vacío": []
};
for (const [nombre, catalogo] of Object.entries(CATALOGOS)){
    test(`reglas: 18 combinaciones con el catálogo ${nombre}`, () => {
        for (const combinacion of COMBINACIONES){
            const r = respuestasDe(combinacion);
            const { tipo, plantas } = recomendar(catalogo, r);
            const caso = combinacion.slice(0, 3).join(" / ");
            expect(plantas.length, caso).toBeLessThanOrEqual(2);
            for (const p of plantas){
                expect(p.stock, caso).toBeGreaterThan(0);
                expect(p.luz, caso).toContain(r.luz);
                if (r.mascotas) expect(p.mascotas, caso).toBe(true);
                expect(p.tiempo > r.tiempo, caso).toBe(tipo === "alternativas");
                expect(avisoTiempo(p, r) !== "", caso).toBe(tipo === "alternativas");
            }
            // El tipo debe corresponder a lo que de verdad hay en el catálogo
            const aptas = catalogo.filter((p) => p.stock > 0 && p.luz.includes(r.luz) && (p.mascotas || !r.mascotas));
            const esperado = aptas.some((p) => p.tiempo <= r.tiempo) ? "exactas" : aptas.length ? "alternativas" : "vacio";
            expect(tipo, caso).toBe(esperado);
            if (tipo !== "exactas") expect(explicar(catalogo, r, { tipo, plantas }), caso).toContain(`${r.luz} luz`);
        }
    });
}

test("reglas: con una coincidencia exacta no se mezclan alternativas", () => {
    const base = { luz: ["media"], mascotas: true, stock: 1 };
    const facil = { ...base, tiempo: 1 }, exigente = { ...base, tiempo: 3 };
    const elegir = (tiempo) => recomendar([exigente, facil], { luz: "media", tiempo, mascotas: true });
    expect(elegir(1)).toEqual({ tipo: "exactas", plantas: [facil] });
    expect(elegir(2)).toEqual({ tipo: "exactas", plantas: [facil] });
    expect(elegir(3)).toEqual({ tipo: "exactas", plantas: [exigente, facil] });
});

/* ---------- Alternativas ---------- */
test("sin coincidencia exacta ofrece una alternativa segura y avisa del tiempo", async ({ page, api }) => {
    api.plantas = CON_CALATHEA;
    await page.goto("/");
    await responder(page, "Poca", "Muy poco", "Sí");
    await expect(titulo(page)).toHaveText("Una alternativa para ti");
    await expect(nombres(page)).toHaveText(["Calathea"]);
    await expect(caja(page)).toContainText("un lugar con poca luz que se conforme con muy poco tiempo y sea segura para tus mascotas");
    await expect(caja(page).locator(".mas-tiempo")).toHaveText("Requiere más tiempo de cuidado: pide bastante atención.");
    expect(await contraste(caja(page).locator(".mas-tiempo"))).toBeGreaterThanOrEqual(4.5);

    // Con más tiempo, la misma planta pasa a ser una coincidencia exacta
    await cambiar(page).click();
    await expect(marcada(page)).toContainText("Poca");
    await responder(page, "Poca", "Bastante", "Sí");
    await expect(titulo(page)).toHaveText("Tu planta ideal");
    await expect(nombres(page)).toHaveText(["Calathea"]);
    await expect(caja(page).locator(".mas-tiempo")).toHaveCount(0);
});

test("dos alternativas: primero la que pide menos tiempo", async ({ page, api }) => {
    api.plantas = [{ ...planta("calathea"), stock: 2 }, planta("orquidea"), planta("monstera")];
    await page.goto("/");
    await responder(page, "Media", "Muy poco", "Sí");
    await expect(titulo(page)).toHaveText("Dos alternativas para ti");
    await expect(nombres(page)).toHaveText(["Orquídea", "Calathea"]);
    await expect(caja(page).locator(".mas-tiempo")).toHaveText([/algo de atención/, /bastante atención/]);
});

/* ---------- Resultados vacíos ---------- */
test("sin opciones explica que la adecuada está agotada y deja cambiar las respuestas", async ({ page, api }) => {
    api.plantas = SIN_ASPIDISTRA;
    await page.goto("/");
    await responder(page, "Poca", "Muy poco", "Sí");
    await expect(titulo(page)).toHaveText("Todavía no tenemos tu planta");
    await expect(titulo(page)).toBeFocused();
    await expect(nombres(page)).toHaveCount(0);
    await expect(caja(page)).toContainText("Calathea iría bien en un lugar con poca luz y es segura para tus mascotas, pero está agotada por ahora.");
    await expect(caja(page).getByRole("link", { name: "Consultar otras opciones" })).toHaveAttribute("href", "#contacto");
    for (const elemento of await caja(page).locator("h3, .resultado p, .test-acciones > *").all()){
        expect(await contraste(elemento), await elemento.textContent()).toBeGreaterThanOrEqual(4.5);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

    // Con el teclado: vuelve a la primera pregunta y conserva cada respuesta
    await cambiar(page).press("Enter");
    await expect(titulo(page)).toBeFocused();
    await expect(marcada(page)).toContainText("Poca");
    await responder(page, "Media");
    await expect(marcada(page)).toContainText("Muy poco");
    await caja(page).locator(".opcion", { hasText: "Algo" }).click();
    await expect(marcada(page)).toContainText("Sí");
    await caja(page).locator(".opcion", { hasText: "Sí" }).click();
    await expect(nombres(page)).toHaveText(["Orquídea"]);
});

test("sin opciones explica que las que hay no son seguras, sin nombrarlas", async ({ page, api }) => {
    api.plantas = [planta("sansevieria"), planta("pothos")];
    await page.goto("/");
    await responder(page, "Poca", "Bastante", "Sí");
    await expect(caja(page)).toContainText("no son seguras para perros y gatos");
    await expect(caja(page)).not.toContainText(/Sansevieria|Pothos/);
});

test("sin opciones explica que no hay plantas para esa luz", async ({ page, api }) => {
    api.plantas = [planta("monstera")];
    await page.goto("/");
    await responder(page, "Mucha", "Algo", "No");
    await expect(caja(page)).toContainText("no tenemos plantas que anden bien en un lugar con mucha luz");
});

/* ---------- Stock y navegación ---------- */
test("usa el stock más reciente: no recomienda lo que se agotó con la página abierta", async ({ page, api }) => {
    api.plantas = structuredClone(PLANTAS);
    await page.goto("/");
    await page.getByRole("button", { name: "Añadir Suculenta al carrito" }).click();
    api.plantas.find((p) => p.slug === "aspidistra").stock = 0;
    await page.getByRole("button", { name: "Simular compra" }).click(); // vuelve a pedir el catálogo
    await expect(page.locator("#carrito-mensaje")).toContainText("¡Compra simulada!");
    await page.locator("#cerrar-carrito").click();
    await responder(page, "Poca", "Muy poco", "Sí");
    await expect(titulo(page)).toHaveText("Todavía no tenemos tu planta");
    await expect(caja(page)).toContainText("Calathea y Aspidistra irían bien");
});

test("volver conserva la respuesta y repetir empieza de cero", async ({ page }) => {
    await page.goto("/");
    await responder(page, "Media");
    await caja(page).getByRole("button", { name: "Volver" }).click();
    await expect(marcada(page)).toContainText("Media");
    await responder(page, "Media", "Algo", "No");
    await caja(page).getByRole("button", { name: "Hacer el test de nuevo" }).click();
    await expect(caja(page)).toContainText("Pregunta 1 de 3");
    await expect(marcada(page)).toHaveCount(0);
});
