/* Publica la demo visual en GitHub Pages (rama gh-pages).
   Lleva solo los archivos de esta lista: ni la API, ni el panel, ni .env. */
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { RAIZ, ejecutar, principal } from "./entorno.mjs";

const ARCHIVOS = [
    "index.html", "css/estilos.css", "css/carrito.css", "datos/plantas.json", "img/aspidistra.jpg",
    ...["carrito", "catalogo", "config", "datos", "escena", "principal", "recomendador", "reglas", "utiles"].map((n) => `js/${n}.js`)
];

principal(async () => {
    const leer = (...a) => ejecutar("git", a, { stdio: "pipe", encoding: "utf8" }).stdout.trim();
    // La demo va al mismo repositorio que la rama actual
    const remoto = leer("remote", "get-url", leer("config", `branch.${leer("branch", "--show-current")}.remote`));
    const commit = leer("rev-parse", "--short", "HEAD");
    const autor = ["-c", `user.name=${leer("config", "user.name")}`, "-c", `user.email=${leer("config", "user.email")}`];
    const carpeta = mkdtempSync(path.join(os.tmpdir(), "neres-demo-"));
    try {
        for (const a of ARCHIVOS) cpSync(path.join(RAIZ, a), path.join(carpeta, a));
        writeFileSync(path.join(carpeta, ".nojekyll"), "");
        const git = (...a) => ejecutar("git", a, { cwd: carpeta });
        git("init", "-q", "-b", "gh-pages");
        git("-c", "core.safecrlf=false", "add", "-A");
        git(...autor, "commit", "-q", "-m", `Demo visual desde ${commit}`);
        // La rama solo guarda la última versión publicada, por eso se reemplaza entera
        if (process.argv.includes("--ensayo")) return git("ls-files");
        git("push", "--force", remoto, "gh-pages");
    } finally {
        rmSync(carpeta, { recursive: true, force: true });
    }
    console.log("Demo enviada. GitHub tarda un par de minutos en mostrarla.");
});
