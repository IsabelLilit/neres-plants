/* Enciende MySQL y la API. Ctrl+C apaga las dos cosas. */
import { spawn } from "node:child_process";
import { PYTHON, RAIZ, apagarMysql, encenderMysql, leerEnv, principal, puertoAbierto } from "./entorno.mjs";

principal(async () => {
    const env = leerEnv();
    if (await puertoAbierto(8000)) throw new Error("El puerto 8000 ya está en uso. ¿La tienda ya está encendida?");
    const encendido = await encenderMysql(env);
    console.log("\nTienda: http://127.0.0.1:8000\nPanel:  http://127.0.0.1:8000/admin\nCtrl+C para apagar.\n");

    const api = spawn(PYTHON, ["-m", "uvicorn", "api.main:app", "--port", "8000"], { cwd: RAIZ, stdio: "inherit" });
    // Ctrl+C también le llega a uvicorn: aquí solo se espera a que termine
    process.on("SIGINT", () => {});
    process.on("SIGTERM", () => api.kill());
    process.exitCode = await new Promise((listo) => api.on("exit", (codigo) => listo(codigo ?? 0)));
    if (encendido) apagarMysql(env);
});
