/* Crea ahora el reporte de inventario de hoy, aunque la API esté apagada. */
import { PYTHON, apagarMysql, ejecutar, encenderMysql, leerEnv, principal } from "./entorno.mjs";

principal(async () => {
    const env = leerEnv();
    const encendido = await encenderMysql(env);
    try {
        ejecutar(PYTHON, ["-m", "api.reportes"]);
    } finally {
        if (encendido) apagarMysql(env);
    }
});
