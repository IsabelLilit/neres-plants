/* Todas las pruebas a la vez: tienda, panel y API. Usa bases de prueba, nunca la de la tienda.
   Con --evidencia guarda además los resultados en docs/evidencia. */
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { PYTHON, RAIZ, apagarMysql, encenderMysql, leerEnv, principal, sqlRoot } from "./entorno.mjs";

const PLAYWRIGHT = path.join(RAIZ, "node_modules/@playwright/test/cli.js");

/** Quita colores y rutas personales antes de guardar o mostrar una salida. */
const limpiar = (texto) => texto
    .replace(/\x1b\[[0-9;]*m/g, "")
    .replaceAll(RAIZ, ".")
    .replaceAll(os.tmpdir(), "<temporal>")
    .replaceAll(os.homedir(), "~")
    .replace(/\r\n/g, "\n");

/** Junta la salida de cada grupo para que no se mezclen. */
const correr = (nombre, programa, argumentos, extra = {}) => new Promise((listo) => {
    const p = spawn(programa, argumentos, { cwd: RAIZ, env: { ...process.env, PYTHONUTF8: "1", ...extra } });
    let salida = "";
    p.stdout.on("data", (d) => { salida += d; });
    p.stderr.on("data", (d) => { salida += d; });
    p.on("error", (e) => { salida += e.message; });
    p.on("close", (codigo) => {
        const bien = codigo === 0;
        salida = limpiar(salida);
        console.log(`\n=== ${nombre}: ${bien ? "bien" : "FALLÓ"} ===\n${salida}`);
        listo({ nombre, bien, salida });
    });
});

const version = (programa, ...argumentos) => {
    const r = spawnSync(programa, argumentos, { cwd: RAIZ, encoding: "utf8" });
    return (r.stdout || r.stderr || "?").trim();
};

function guardarEvidencia(resultados){
    const carpeta = path.join(RAIZ, "docs/evidencia");
    mkdirSync(carpeta, { recursive: true });
    const contar = (salida, palabra) => Number(salida.match(new RegExp(`(\\d+) ${palabra}`))?.[1] ?? 0);
    const filas = resultados.map(({ nombre, bien, salida }) => {
        const archivo = `${nombre.toLowerCase()}.txt`;
        writeFileSync(path.join(carpeta, archivo), salida);
        return { pasaron: contar(salida, "passed"), fallaron: contar(salida, "failed"),
            texto: `| ${nombre} | ${bien ? "✅ Bien" : "❌ Falló"} | ${contar(salida, "passed")} | ${contar(salida, "failed")} | [${archivo}](${archivo}) |` };
    });
    const suma = (campo) => filas.reduce((total, f) => total + f[campo], 0);
    const codigo = ["api", "js", "css", "datos", "pruebas", "index.html", "admin.html"];
    const cambios = version("git", "status", "--porcelain", "--", ...codigo);
    const limpio = cambios === "?" ? "" : " (con cambios sin confirmar)";
    writeFileSync(path.join(carpeta, "README.md"), `# Resultados de las pruebas

Archivo generado por \`npm run evidencia\`. No lo edites a mano.

- **Fecha:** ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC
- **Código probado:** commit \`${version("git", "rev-parse", "--short", "HEAD")}\`${limpio}
- **Entorno:** ${os.type()} ${os.release()}, Node ${process.version}, ${version(PYTHON, "--version")}, ${version(PYTHON, "-c", "import fastapi; print('FastAPI', fastapi.__version__)")}, Playwright ${version(process.execPath, PLAYWRIGHT, "--version").replace("Version ", "")}, MySQL ${sqlRoot(leerEnv(), "SELECT VERSION()").stdout.trim()}

| Grupo | Resultado | Pasaron | Fallaron | Salida completa |
| --- | --- | ---: | ---: | --- |
${filas.map((f) => f.texto).join("\n")}
| **Total** | | **${suma("pasaron")}** | **${suma("fallaron")}** | |
`);
    console.log("Evidencia guardada en docs/evidencia");
}

principal(async () => {
    const env = leerEnv();
    const encendido = await encenderMysql(env);
    const temporal = mkdtempSync(path.join(os.tmpdir(), "neres-"));
    try {
        const basePanel = `${env.DB_NOMBRE}_test_panel`;
        const limpia = sqlRoot(env, `DROP DATABASE IF EXISTS \`${basePanel}\`; CREATE DATABASE \`${basePanel}\` CHARACTER SET utf8mb4;`);
        if (limpia.status !== 0) throw new Error(limpia.stderr);
        const acceso = { ADMIN_USUARIO: "admin", ADMIN_CLAVE: "clave-de-prueba" };
        const resultados = await Promise.all([
            correr("Tienda", process.execPath, [PLAYWRIGHT, "test", "--output=test-results/tienda"]),
            correr("Panel", process.execPath, [PLAYWRIGHT, "test", "--output=test-results/panel"], {
                ...acceso, PRUEBAS_PANEL: "1", PRUEBAS_PYTHON: PYTHON, DB_NOMBRE: basePanel, DIR_REPORTES: temporal
            }),
            correr("API", PYTHON, ["-m", "pytest", "-v", "pruebas/api", "-p", "no:cacheprovider"], {
                ...acceso, DB_NOMBRE: `${env.DB_NOMBRE}_test_api`, DIR_REPORTES: temporal
            })
        ]);
        if (process.argv.includes("--evidencia")) guardarEvidencia(resultados);
        if (resultados.some((r) => !r.bien)) process.exitCode = 1;
    } finally {
        rmSync(temporal, { recursive: true, force: true });
        if (encendido) apagarMysql(env);
    }
});
