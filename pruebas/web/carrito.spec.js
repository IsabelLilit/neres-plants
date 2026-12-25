import { PLANTAS, expect, planta, test } from "./base.js";

const carrito = (page) => page.getByRole("dialog", { name: "Tu carrito" });
const anadir = (page, nombre) => page.getByRole("button", { name: `Añadir ${nombre} al carrito` }).click();
const cerrar = (page) => carrito(page).getByRole("button", { name: "Cerrar" }).click();
const total = (page) => page.locator("#carrito-total");

test.beforeEach(({ api }) => { api.plantas = structuredClone(PLANTAS); });

test("suma, resta y elimina", async ({ page }) => {
    await page.goto("/");
    await anadir(page, "Monstera");
    await cerrar(page);
    await anadir(page, "Pothos");
    await carrito(page).getByRole("button", { name: "Agregar una unidad de Pothos" }).click();
    await expect(total(page)).toHaveText("$44.700"); // 24.900 + 2 × 9.900
    await expect(page.locator("#carrito-cuenta")).toHaveText("3");
    await carrito(page).getByRole("button", { name: "Quitar una unidad de Pothos" }).click();
    await expect(total(page)).toHaveText("$34.800");
    await carrito(page).getByRole("button", { name: "Eliminar Monstera del carrito" }).click();
    await expect(total(page)).toHaveText("$9.900");
});

test("no deja pasar del stock y se conserva al recargar", async ({ page }) => {
    await page.goto("/");
    await anadir(page, "Orquídea"); // hay 3
    const mas = carrito(page).getByRole("button", { name: "Agregar una unidad de Orquídea" });
    await mas.click();
    await mas.click();
    await expect(mas).toBeDisabled();
    await page.reload();
    await expect(page.locator("#carrito-cuenta")).toHaveText("3");
    await anadir(page, "Orquídea");
    await expect(page.locator("#carrito-mensaje")).toHaveText("No hay más unidades de Orquídea.");
    await expect(page.locator("#carrito-cuenta")).toHaveText("3");
});

test("la compra simulada vacía el carrito", async ({ page }) => {
    await page.goto("/");
    await anadir(page, "Suculenta");
    await expect(carrito(page)).toContainText("Carrito de demostración");
    await carrito(page).getByRole("button", { name: "Simular compra" }).click();
    await expect(page.locator("#carrito-mensaje")).toContainText("¡Compra simulada!");
    await expect(carrito(page)).toContainText("Tu carrito está vacío.");
    await expect(page.locator("#carrito-cuenta")).toHaveText("0");
});

test("si cambia el precio antes de finalizar, avisa y no completa la compra", async ({ page, api }) => {
    await page.goto("/");
    await anadir(page, "Monstera");
    api.plantas = [{ ...planta("monstera"), precio: 30000 }];
    await carrito(page).getByRole("button", { name: "Simular compra" }).click();
    await expect(page.locator("#carrito-mensaje")).toContainText("Cambió el precio o el stock");
    await expect(total(page)).toHaveText("$30.000");
});

test("un carrito guardado dañado no rompe la página", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("neres-carrito", "{roto"));
    await page.goto("/");
    await expect(page.locator("#catalogo .planta")).toHaveCount(PLANTAS.length);
    await expect(page.locator("#carrito-cuenta")).toHaveText("0");
});
