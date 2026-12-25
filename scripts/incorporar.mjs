/* Agrega a MySQL las plantas nuevas de datos/plantas.json, sin tocar las que ya están. */
import { PYTHON, apagarMysql, ejecutar, encenderMysql, leerEnv, principal } from "./entorno.mjs";

principal(async () => {
    const env = leerEnv();
    const encendido = await encenderMysql(env);
    try {
        ejecutar(PYTHON, ["-m", "api.incorporar", ...process.argv.slice(2)], { env: { ...process.env, PYTHONUTF8: "1" } });
    } finally {
        if (encendido) apagarMysql(env);
    }
});
