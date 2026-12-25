/* Recorrido completo con la API y MySQL de verdad (base neres_plants_test_panel). */
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test("entrar, crear, editar, mover stock y descargar el reporte", async ({ page }) => {
    await page.goto("/admin");
    await page.getByLabel("Usuario").fill("admin");
    await page.getByLabel("Contraseña").fill("equivocada");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.locator("#aviso")).toHaveText("Usuario o contraseña incorrectos");
    await page.getByLabel("Contraseña").fill(process.env.ADMIN_CLAVE);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.locator("#productos tr")).toHaveCount(7);

    // Crear
    await page.getByRole("button", { name: "Nuevo producto" }).click();
    const formulario = page.getByRole("dialog", { name: "Nuevo producto" });
    await formulario.getByLabel("Nombre").fill("Ficus <b>Lyrata</b>");
    await formulario.getByLabel("Precio").fill("1000.50");
    await formulario.getByLabel("Stock inicial").fill("4");
    await formulario.getByLabel("Descripción", { exact: true }).fill("Hojas grandes.");
    await formulario.getByLabel("Cuidados").fill("Luz indirecta.");
    await formulario.getByLabel("Foto (").fill("photo-1");
    await formulario.getByLabel("Descripción de la foto").fill("Ficus");
    await formulario.getByRole("button", { name: "Guardar" }).click();
    await expect(formulario.locator(".error")).toHaveText("Marca al menos un lugar donde anda bien.");
    await formulario.getByLabel("Luz media").check();
    await formulario.getByRole("button", { name: "Guardar" }).click();
    const fila = page.locator("#productos tr", { hasText: "Ficus <b>Lyrata</b>" });
    await expect(fila).toContainText("$1.000,50");
    await expect(fila).toContainText("Stock bajo");

    // Mover stock
    await fila.getByRole("button", { name: /Ajustar stock/ }).click();
    const stock = page.getByRole("dialog", { name: /Stock de Ficus/ });
    await expect(stock.locator("#movimientos")).toContainText("Stock inicial");
    await stock.getByLabel("Movimiento").selectOption("Salida (resta)");
    await stock.getByLabel("Unidades").fill("9");
    await stock.getByLabel("Motivo").fill("Venta");
    await stock.getByRole("button", { name: "Guardar" }).click();
    await expect(stock.locator(".error")).toContainText("Solo hay 4 unidades");
    await stock.getByLabel("Unidades").fill("4");
    await stock.getByRole("button", { name: "Guardar" }).click();
    await expect(fila).toContainText("Agotado");
    await expect(fila).toContainText("+4 / −4");

    // Editar: ocultarlo de la tienda
    await fila.getByRole("button", { name: /Editar/ }).click();
    const edicion = page.getByRole("dialog", { name: /Editar Ficus/ });
    await expect(edicion.getByLabel("Precio")).toHaveValue("1000.5");
    await edicion.getByLabel("A la venta").uncheck();
    await edicion.getByRole("button", { name: "Guardar" }).click();
    await expect(fila).toContainText("No está a la venta");

    // Reporte
    await page.getByRole("button", { name: "Actualizar el de hoy" }).click();
    await expect(page.locator("#aviso")).toHaveText("Reporte de hoy actualizado.");
    const [descarga] = await Promise.all([
        page.waitForEvent("download"),
        page.locator("#reportes a").first().click()
    ]);
    expect(readFileSync(await descarga.path(), "utf8")).toContain("Ficus <b>Lyrata</b>;no;1000,50;0;5;agotado");

    // La tienda, servida por la API, muestra solo lo que está a la venta
    await page.goto("/");
    await expect(page.locator("#catalogo")).toHaveAttribute("data-origen", "api");
    await expect(page.locator("#catalogo .planta")).toHaveCount(7);

    // Salir
    await page.goto("/admin");
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await page.reload();
    await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
});
