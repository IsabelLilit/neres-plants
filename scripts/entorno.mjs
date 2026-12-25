/* Piezas compartidas por los scripts: rutas, .env y el MySQL propio del proyecto. */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, openSync, readFileSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const ENV = path.join(RAIZ, ".env");
const windows = process.platform === "win32";
export const PYTHON = path.join(RAIZ, ".venv", windows ? "Scripts/python.exe" : "bin/python");
// Fuera del proyecto, para que Live Server no recargue con cada escritura de la base
const DATOS = path.join(process.env.LOCALAPPDATA ?? path.join(os.homedir(), ".local/share"), "neres_plants");
export const DATOS_MYSQL = path.join(DATOS, "mysql");

const CARPETAS_MYSQL = [
    process.env.MYSQL_BIN,
    "C:/Program Files/MySQL/MySQL Server 8.0/bin",
    "C:/laragon/bin/mysql/mysql-8.0.30-winx64/bin",
    "/usr/sbin", "/usr/bin", "/usr/local/bin", "/opt/homebrew/bin"
];

export function programaMysql(nombre){
    const archivo = windows ? `${nombre}.exe` : nombre;
    const ruta = CARPETAS_MYSQL.filter(Boolean).map((c) => path.join(c, archivo)).find(existsSync);
    if (!ruta) throw new Error(`No encuentro ${archivo}. Instala MySQL 8 o indica su carpeta en la variable MYSQL_BIN.`);
    return ruta;
}

export function leerEnv(){
    if (!existsSync(ENV)) throw new Error("Falta el archivo .env. Ejecuta primero: npm run preparar");
    return Object.fromEntries(readFileSync(ENV, "utf8").split(/\r?\n/)
        .filter((l) => l.includes("=") && !l.startsWith("#"))
        .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()]));
}

export function ejecutar(programa, argumentos, opciones = {}){
    const r = spawnSync(programa, argumentos, { cwd: RAIZ, stdio: "inherit", ...opciones });
    if (r.error) throw r.error;
    if (r.status !== 0) throw new Error(`Falló: ${path.basename(programa)} (código ${r.status})\n${r.stderr ?? ""}`);
    return r;
}

export const puertoAbierto = (puerto) => new Promise((listo) => {
    const s = net.connect({ host: "127.0.0.1", port: Number(puerto) });
    s.setTimeout(1000, () => { s.destroy(); listo(false); });
    s.once("connect", () => { s.destroy(); listo(true); });
    s.once("error", () => listo(false));
});

/** Ejecuta SQL como root. La clave va por variable de entorno para que no se vea en la lista de procesos. */
export function sqlRoot(env, sql, clave = env.MYSQL_ROOT_CLAVE){
    return spawnSync(programaMysql("mysql"),
        ["--no-defaults", "--protocol=TCP", "-h127.0.0.1", `-P${env.DB_PUERTO}`, "-uroot", "-N", "-B"],
        { input: sql, encoding: "utf8", env: { ...process.env, MYSQL_PWD: clave } });
}

/** Enciende el MySQL del proyecto si está apagado. Devuelve true si lo encendió esta llamada. */
export async function encenderMysql(env, clave = env.MYSQL_ROOT_CLAVE){
    if (await puertoAbierto(env.DB_PUERTO)){
        if (sqlRoot(env, "SELECT 1", clave).status === 0) return false;
        throw new Error(`El puerto ${env.DB_PUERTO} lo usa otro programa. Cambia DB_PUERTO en .env.`);
    }
    if (!existsSync(path.join(DATOS_MYSQL, "mysql.ibd"))) throw new Error("Falta la base de datos. Ejecuta primero: npm run preparar");
    const registro = openSync(path.join(DATOS, "mysql.log"), "a");
    spawn(programaMysql("mysqld"), [
        "--no-defaults", `--datadir=${DATOS_MYSQL}`, `--port=${env.DB_PUERTO}`,
        "--bind-address=127.0.0.1", "--mysqlx=OFF", "--console"
    ], { detached: true, windowsHide: true, stdio: ["ignore", registro, registro] }).unref();
    for (let i = 0; i < 120; i++){
        await new Promise((r) => setTimeout(r, 250));
        if (await puertoAbierto(env.DB_PUERTO) && sqlRoot(env, "SELECT 1", clave).status === 0) return true;
    }
    throw new Error(`MySQL no arrancó. Mira ${path.join(DATOS, "mysql.log")}`);
}

export function apagarMysql(env){
    sqlRoot(env, "SHUTDOWN");
}

export function crearCarpetaDatos(){
    mkdirSync(DATOS, { recursive: true });
}

/** Ejecuta la función principal y muestra los errores sin la traza de Node. */
export async function principal(funcion){
    try {
        await funcion();
    } catch (error){
        console.error(`\nError: ${error.message}`);
        process.exitCode = 1;
    }
}
