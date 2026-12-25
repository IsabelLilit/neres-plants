import { defineConfig, devices } from "@playwright/test";

// En Windows usa el Edge ya instalado. En otros sistemas: npx playwright install chromium
const canal = process.platform === "win32" ? "msedge" : undefined;
const conPanel = Boolean(process.env.PRUEBAS_PANEL); // lo activa scripts/probar.mjs

const tienda = { testDir: "pruebas/web" };
const base = { channel: canal, reducedMotion: "reduce", locale: "es" };

export default defineConfig({
    reporter: "list",
    forbidOnly: Boolean(process.env.CI),
    workers: 2,
    timeout: 60_000,
    projects: conPanel
        ? [{ name: "panel", testDir: "pruebas/panel", use: { ...base, baseURL: "http://127.0.0.1:8010" } }]
        : [
            { name: "web", ...tienda, use: { ...devices["Desktop Chrome"], ...base, baseURL: "http://127.0.0.1:4173" } },
            { name: "celular", ...tienda, use: { ...devices["Pixel 7"], ...base, baseURL: "http://127.0.0.1:4173" } }
        ],
    webServer: conPanel
        ? {
            command: `"${process.env.PRUEBAS_PYTHON}" -m uvicorn api.main:app --port 8010`,
            url: "http://127.0.0.1:8010/api/productos",
            reuseExistingServer: false
        }
        : {
            command: "npx http-server . -a 127.0.0.1 -p 4173 -c-1 --silent",
            url: "http://127.0.0.1:4173/index.html",
            reuseExistingServer: false
        }
});
