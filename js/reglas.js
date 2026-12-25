/* Reglas del recomendador, separadas de la pantalla para poder leerlas y probarlas solas. */

export function puntaje(planta, respuestas){
    if (planta.stock === 0) return -1;
    if (respuestas.mascotas && !planta.mascotas) return -1;
    if (!planta.luz.includes(respuestas.luz)) return -1;
    let puntos = 3;
    if (respuestas.tiempo >= planta.tiempo) puntos += 2;
    if (respuestas.tiempo === planta.tiempo) puntos += 1;
    return puntos;
}

/** Las dos plantas que mejor encajan, de mayor a menor puntaje. */
export function recomendar(plantas, respuestas){
    return plantas
        .map((planta) => ({ planta, puntos: puntaje(planta, respuestas) }))
        .filter((x) => x.puntos >= 0)
        .sort((a, b) => b.puntos - a.puntos)
        .slice(0, 2)
        .map((x) => x.planta);
}

export function motivo(planta, respuestas){
    const partes = [`anda bien con ${respuestas.luz} luz`];
    if (planta.tiempo === 1) partes.push("pide muy poca atención");
    else if (respuestas.tiempo >= planta.tiempo) partes.push("encaja con el tiempo que tienes");
    if (respuestas.mascotas) partes.push("es segura para tus mascotas");
    const texto = partes.join(", ");
    const extra = respuestas.tiempo < planta.tiempo ? " Pide un poco más de atención de la que contaste." : "";
    return `${texto.charAt(0).toUpperCase()}${texto.slice(1)}.${extra}`;
}
