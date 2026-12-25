/* Deja el proyecto listo: dependencias, .env y base de datos. Se puede repetir sin perder datos. */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
    DATOS_MYSQL, ENV, PYTHON, RAIZ, apagarMysql, crearCarpetaDatos, ejecutar,
    encenderMysql, leerEnv, principal, programaMysql, sqlRoot
} from "./entorno.mjs";

const PYTHONS = [process.env.PYTHON, "C:/laragon/bin/python/python-3.10/python.exe", "python3", "python"];
const clave = () => randomBytes(12).toString("hex");

function crearVenv(){
    if (existsSync(PYTHON)) return;
    const base = PYTHONS.filter(Boolean).find((p) =>
        spawnSync(p, ["-c", "import sys; sys.exit(sys.version_info < (3, 10))"]).status === 0);
    if (!base) throw new Error("Hace falta Python 3.10 o más nuevo. Instálalo o indica su ruta en la variable PYTHON.");
    ejecutar(base, ["-m", "venv", ".venv"]);
}

function crearEnv(){
    if (existsSync(ENV)) return;
    let texto = readFileSync(path.join(RAIZ, ".env.ejemplo"), "utf8").replace(/^#.*\r?\n/, "");
    for (const nombre of ["DB_CLAVE", "MYSQL_ROOT_CLAVE", "ADMIN_CLAVE"]){
        texto = texto.replace(new RegExp(`^${nombre}=.*$`, "m"), `${nombre}=${clave()}`);
    }
    writeFileSync(ENV, texto);
}

async function crearBase(env){
    const nueva = !existsSync(path.join(DATOS_MYSQL, "mysql.ibd"));
    if (nueva){
        crearCarpetaDatos();
        ejecutar(programaMysql("mysqld"), ["--no-defaults", "--initialize-insecure", `--datadir=${DATOS_MYSQL}`, "--console"], { stdio: "pipe", encoding: "utf8" });
    }
    const encendido = await encenderMysql(env, nueva ? "" : undefined);
    const usuario = `'${env.DB_USUARIO}'@'localhost'`;
    const bases = [env.DB_NOMBRE, `${env.DB_NOMBRE}_test_api`, `${env.DB_NOMBRE}_test_panel`];
    const r = sqlRoot(env, `
        ${bases.map((b) => `CREATE DATABASE IF NOT EXISTS \`${b}\` CHARACTER SET utf8mb4;`).join("\n")}
        CREATE USER IF NOT EXISTS ${usuario};
        ALTER USER ${usuario} IDENTIFIED BY '${env.DB_CLAVE}';
        ${bases.map((b) => `GRANT ALL ON \`${b}\`.* TO ${usuario};`).join("\n")}
        ALTER USER 'root'@'localhost' IDENTIFIED BY '${env.MYSQL_ROOT_CLAVE}';
    `, nueva ? "" : undefined);
    if (encendido) apagarMysql(env);
    if (r.status !== 0) throw new Error(`No se pudo crear la base: ${r.stderr}`);
}

principal(async () => {
    console.log("1/3 Dependencias de Python…");
    crearVenv();
    ejecutar(PYTHON, ["-m", "pip", "install", "-q", "--disable-pip-version-check", "-r", "api/requirements.txt"]);
    console.log("2/3 Archivo .env…");
    crearEnv();
    console.log("3/3 Base de datos MySQL…");
    await crearBase(leerEnv());
    console.log("\nListo. Enciende la tienda con: npm start\nEl usuario y la contraseña del panel están en .env (ADMIN_USUARIO y ADMIN_CLAVE).");
});
