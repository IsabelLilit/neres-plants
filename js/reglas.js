/* Reglas del recomendador, separadas de la pantalla para poder leerlas y probarlas solas. */

const MAXIMO = 2;
const ATENCION = { 2: "algo de atención", 3: "bastante atención" };
const TIEMPO = { 1: "muy poco tiempo", 2: "algo de tiempo", 3: "bastante tiempo" };

const disponible = (planta) => planta.stock > 0;
const segura = (planta, respuestas) => !respuestas.mascotas || planta.mascotas === true;
const toleraLuz = (planta, respuestas) => planta.luz.includes(respuestas.luz);
const alcanzaTiempo = (planta, respuestas) => planta.tiempo <= respuestas.tiempo;

/**
 * Elige hasta dos plantas. Luz, mascotas y stock nunca se negocian; el tiempo de cuidado,
 * solo cuando no hay ninguna coincidencia exacta.
 * @returns {{tipo: "exactas" | "alternativas" | "vacio", plantas: object[]}}
 */
export function recomendar(plantas, respuestas){
    const aptas = plantas.filter((p) =>
        disponible(p) && segura(p, respuestas) && toleraLuz(p, respuestas));
    // Primero la que pide una atención más parecida a la que la persona puede dar
    const distancia = (p) => Math.abs(p.tiempo - respuestas.tiempo);
    const mejores = (lista) => [...lista].sort((a, b) => distancia(a) - distancia(b)).slice(0, MAXIMO);

    const exactas = aptas.filter((p) => alcanzaTiempo(p, respuestas));
    if (exactas.length) return { tipo: "exactas", plantas: mejores(exactas) };
    if (aptas.length) return { tipo: "alternativas", plantas: mejores(aptas) };
    return { tipo: "vacio", plantas: [] };
}

/** Por qué se recomienda esta planta. */
export function motivo(planta, respuestas){
    const partes = [`anda bien con ${respuestas.luz} luz`];
    if (planta.tiempo === 1) partes.push("pide muy poca atención");
    else if (alcanzaTiempo(planta, respuestas)) partes.push("encaja con el tiempo que tienes");
    if (respuestas.mascotas) partes.push("es segura para tus mascotas");
    const texto = partes.join(", ");
    return `${texto.charAt(0).toUpperCase()}${texto.slice(1)}.`;
}

/** Aviso para las alternativas, o "" si la planta encaja con el tiempo de la persona. */
export const avisoTiempo = (planta, respuestas) => alcanzaTiempo(planta, respuestas)
    ? ""
    : `Requiere más tiempo de cuidado: pide ${ATENCION[planta.tiempo]}.`;

/** Explica, con las respuestas de la persona, por qué no hubo coincidencias exactas. */
export function explicar(plantas, respuestas, { tipo, plantas: elegidas }){
    const { luz, mascotas } = respuestas;
    const lugar = `un lugar con ${luz} luz`;
    if (tipo === "alternativas"){
        return `No tenemos una planta disponible para ${lugar} que se conforme con ${TIEMPO[respuestas.tiempo]}`
            + `${mascotas ? " y sea segura para tus mascotas" : ""}. `
            + (elegidas.length > 1
                ? `Estas opciones sí toleran esa luz${mascotas ? " y no son tóxicas para perros ni gatos" : ""}, pero necesitan más cuidados.`
                : `Esta opción sí tolera esa luz${mascotas ? " y no es tóxica para perros ni gatos" : ""}, pero necesita más cuidados.`);
    }
    const conEsaLuz = plantas.filter((p) => toleraLuz(p, respuestas));
    const agotadas = conEsaLuz.filter((p) => segura(p, respuestas) && !disponible(p)).map((p) => p.nombre);
    if (agotadas.length){
        const nombres = new Intl.ListFormat("es").format(agotadas);
        return agotadas.length > 1
            ? `${nombres} irían bien en ${lugar}${mascotas ? " y son seguras para tus mascotas" : ""}, pero están agotadas por ahora.`
            : `${nombres} iría bien en ${lugar}${mascotas ? " y es segura para tus mascotas" : ""}, pero está agotada por ahora.`;
    }
    if (conEsaLuz.length){
        return `Las plantas que tenemos para ${lugar} no son seguras para perros y gatos, así que preferimos no recomendártelas.`;
    }
    return `Ahora mismo no tenemos plantas que anden bien en ${lugar}.`;
}
