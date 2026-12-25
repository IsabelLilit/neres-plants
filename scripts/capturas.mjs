/* Capturas para el README. Usa la base de prueba con los datos ficticios, nunca la de la tienda. */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "@playwright/test";
import { PYTHON, RAIZ, apagarMysql, encenderMysql, leerEnv, principal, puertoAbierto, sqlRoot } from "./entorno.mjs";

const PUERTO = 8010;
const SITIO = `http://127.0.0.1:${PUERTO}`;
const DESTINO = path.join(RAIZ, "docs/capturas");
const CLAVE = "clave-de-prueba"; // solo existe mientras corre este script

async function esperarFotos(pagina){
    await pagina.evaluate(async () => {
        document.querySelectorAll("img").forEach((i) => { i.loading = "eager"; });
        await document.fonts.ready;
    });
    await pagina.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth), null, { timeout: 30_000 });
}

async function capturar(navegador){
    const foto = (pagina, nombre) => pagina.screenshot({
        path: path.join(DESTINO, nombre), ...(nombre.endsWith(".jpg") ? { type: "jpeg", quality: 85 } : {})
    });
    const abrir = (width, height) => navegador.newPage({ viewport: { width, height }, reducedMotion: "reduce", locale: "es" });

    const tienda = await abrir(1280, 800);
    await tienda.goto(SITIO);
    await esperarFotos(tienda);
    for (const respuesta of ["Media", "Algo", "No"]){
        await tienda.locator(".opcion", { has: tienda.getByText(respuesta, { exact: true }) }).click();
    }
    await tienda.locator(".recomendacion").first().waitFor();
    await esperarFotos(tienda);
    await tienda.waitForTimeout(500);
    await foto(tienda, "tienda.jpg");
    await tienda.locator("#plantas").evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
    await foto(tienda, "catalogo.jpg");
    await tienda.locator("[data-anadir=monstera]").click();
    await tienda.getByRole("button", { name: "Agregar una unidad de Monstera" }).click();
    await foto(tienda, "carrito.jpg");

    const celular = await abrir(390, 800);
    await celular.goto(SITIO);
    await esperarFotos(celular);
    await foto(celular, "celular.jpg");

    const panel = await abrir(1280, 860);
    await panel.goto(`${SITIO}/admin`);
    await panel.getByLabel("Usuario").fill("admin");
    await panel.getByLabel("Contraseña").fill(CLAVE);
    await panel.getByRole("button", { name: "Entrar" }).click();
    for (const [planta, unidades, motivo] of [["Monstera", 2, "Venta"], ["Pothos", 5, "Venta"], ["Orquídea", 1, "Planta dañada"]]){
        await panel.getByRole("button", { name: `Ajustar stock de ${planta}` }).click();
        await panel.getByLabel("Movimiento").selectOption("-1");
        await panel.getByLabel("Unidades").fill(String(unidades));
        await panel.getByLabel("Motivo").fill(motivo);
        await panel.locator("#form-stock").getByRole("button", { name: "Guardar" }).click();
        await panel.locator("#aviso", { hasText: planta }).waitFor();
    }
    await foto(panel, "panel.png");
    await panel.getByRole("button", { name: "Ajustar stock de Monstera" }).click();
    await panel.locator("#dialogo-stock[open]").waitFor();
    await foto(panel, "panel-stock.png");

    const swagger = await abrir(1280, 1000);
    await swagger.goto(`${SITIO}/docs`);
    await swagger.locator(".opblock").first().waitFor();
    await foto(swagger, "swagger.png");
}

principal(async () => {
    const env = leerEnv();
    if (await puertoAbierto(PUERTO)) throw new Error(`El puerto ${PUERTO} está en uso.`);
    mkdirSync(DESTINO, { recursive: true });
    const encendido = await encenderMysql(env);
    const temporal = mkdtempSync(path.join(os.tmpdir(), "neres-"));
    let api, navegador;
    try {
        const base = `${env.DB_NOMBRE}_test_panel`;
        const r = sqlRoot(env, `DROP DATABASE IF EXISTS \`${base}\`; CREATE DATABASE \`${base}\` CHARACTER SET utf8mb4;`);
        if (r.status !== 0) throw new Error(r.stderr);
        api = spawn(PYTHON, ["-m", "uvicorn", "api.main:app", "--port", String(PUERTO), "--log-level", "warning"], {
            cwd: RAIZ, stdio: "inherit",
            env: { ...process.env, DB_NOMBRE: base, ADMIN_USUARIO: "admin", ADMIN_CLAVE: CLAVE, DIR_REPORTES: temporal }
        });
        for (let i = 0; !(await puertoAbierto(PUERTO)); i++){
            if (i > 80 || api.exitCode !== null) throw new Error("La API no arrancó.");
            await new Promise((listo) => setTimeout(listo, 250));
        }
        navegador = await chromium.launch({ channel: process.platform === "win32" ? "msedge" : undefined });
        await capturar(navegador);
        console.log("Capturas guardadas en docs/capturas");
    } finally {
        await navegador?.close();
        if (api && api.exitCode === null){
            const fin = new Promise((listo) => api.once("exit", listo));
            api.kill();
            await fin;
        }
        rmSync(temporal, { recursive: true, force: true });
        if (encendido) apagarMysql(env);
    }
});
