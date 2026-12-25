import { TELEFONO_WHATSAPP } from "./config.js";
import { avisoTiempo, explicar, motivo, recomendar } from "./reglas.js";
import { crearEscena } from "./escena.js";
import { atributosPedido, esc, urlFoto } from "./utiles.js";

const preguntas = [
    {
        clave: "luz",
        titulo: "¿Cuánta luz entra donde la vas a poner?",
        opciones: [
            { valor: "poca", titulo: "Poca", detalle: "Lejos de la ventana o en un pasillo" },
            { valor: "media", titulo: "Media", detalle: "Cerca de una ventana, sin sol directo" },
            { valor: "mucha", titulo: "Mucha", detalle: "Le da el sol varias horas al día" }
        ]
    },
    {
        clave: "tiempo",
        titulo: "¿Cuánto tiempo le puedes dedicar?",
        opciones: [
            { valor: 1, titulo: "Muy poco", detalle: "Me voy a olvidar de regarla" },
            { valor: 2, titulo: "Algo", detalle: "Riego una vez por semana" },
            { valor: 3, titulo: "Bastante", detalle: "Me gusta estar pendiente de mis plantas" }
        ]
    },
    {
        clave: "mascotas",
        titulo: "¿Tienes perros o gatos en casa?",
        opciones: [
            { valor: true, titulo: "Sí", detalle: "Necesito una planta segura para ellos" },
            { valor: false, titulo: "No", detalle: "Cualquier planta me sirve" }
        ]
    }
];

const TITULOS = {
    exactas: ["Tu planta ideal", "Tus plantas ideales"],
    alternativas: ["Una alternativa para ti", "Dos alternativas para ti"]
};

const DIBUJO_VACIO = `
    <svg class="vacio-dibujo" viewBox="0 0 120 96" aria-hidden="true" focusable="false">
        <circle cx="60" cy="48" r="46" fill="var(--verde-suave)"/>
        <path d="M60 62 V38" stroke="var(--verde-vivo)" stroke-width="3" stroke-linecap="round" stroke-dasharray="4 6"/>
        <use href="#hoja" fill="none" stroke="var(--verde-vivo)" stroke-width="2" stroke-dasharray="4 4" transform="translate(60 44) rotate(-55) scale(.75)"/>
        <use href="#hoja" fill="none" stroke="var(--verde-vivo)" stroke-width="2" stroke-dasharray="4 4" transform="translate(60 40) rotate(50) scale(.75)"/>
        <rect x="38" y="62" width="44" height="7" rx="2" fill="var(--tierra)"/>
        <path d="M41 69 h38 l-4 20 h-30z" fill="var(--tierra)"/>
    </svg>`;

/** Test de tres preguntas. `leerPlantas()` devuelve una promesa con las plantas al día. */
export function iniciarRecomendador(leerPlantas){
    const contenido = document.getElementById("test-contenido");
    let paso = 0;
    let respuestas = {};
    let anchoBarra = 0;
    let esperando = false;
    const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // La barra arranca en el ancho anterior y se llena hasta el nuevo
    function animarBarra(nuevo){
        const barra = contenido.querySelector(".barra span");
        barra.style.width = `${anchoBarra}%`;
        anchoBarra = nuevo;
        void barra.offsetWidth; // fija el ancho anterior para que la transición arranque desde ahí
        barra.style.width = `${nuevo}%`;
    }

    function enfocarTitulo(){
        const titulo = contenido.querySelector("h3");
        titulo.setAttribute("tabindex", "-1");
        titulo.focus({ preventScroll: true });
    }

    function mostrarPregunta(enfocar = true, direccion = "adelante"){
        const pregunta = preguntas[paso];
        const total = preguntas.length;
        const animacion = enfocar ? `entra-paso ${direccion === "atras" ? "atras" : ""}` : "";
        contenido.innerHTML = `
            <div class="progreso"><span>Pregunta ${paso + 1} de ${total}</span></div>
            <div class="barra"><span></span></div>
            <div class="pregunta ${animacion}">
                <h3>${pregunta.titulo}</h3>
                <div class="opciones">
                    ${pregunta.opciones.map((o, i) => `
                        <button type="button" class="opcion" data-indice="${i}"
                            aria-pressed="${respuestas[pregunta.clave] === o.valor}">
                            <strong>${o.titulo}</strong>
                            <span>${o.detalle}</span>
                        </button>
                    `).join("")}
                </div>
            </div>
            <div class="test-acciones">
                <button type="button" class="volver" ${paso === 0 ? "hidden" : ""}>Volver</button>
            </div>
        `;
        animarBarra((paso / total) * 100);
        Escena.planta("brote");
        Escena.actualizar();
        contenido.querySelectorAll(".opcion").forEach((boton) => {
            boton.addEventListener("click", () => {
                if (esperando) return;
                esperando = true;
                respuestas[pregunta.clave] = pregunta.opciones[boton.dataset.indice].valor;
                contenido.querySelectorAll(".opcion").forEach((b) => b.setAttribute("aria-pressed", b === boton));
                boton.classList.add("elegida");
                // Una pausa corta para que se vea qué opción quedó marcada
                setTimeout(() => {
                    paso++;
                    const mostrar = paso < preguntas.length ? mostrarPregunta() : mostrarResultado();
                    Promise.resolve(mostrar).catch(mostrarFallo).finally(() => { esperando = false; });
                }, sinMovimiento ? 0 : 180);
            });
        });
        const volver = contenido.querySelector(".volver");
        volver.addEventListener("click", () => {
            if (esperando) return;
            paso--;
            mostrarPregunta(true, "atras");
        });
        if (enfocar) enfocarTitulo();
    }

    function tarjeta(planta, i){
        const aviso = avisoTiempo(planta, respuestas);
        return `
            <div class="recomendacion entra-item" style="--retraso: ${150 + i * 130}ms">
                <img src="${esc(urlFoto(planta.foto, 300))}" alt="${esc(planta.alt)}" width="120" height="140">
                <div>
                    <h4>${esc(planta.nombre)}</h4>
                    <p class="porque">${esc(motivo(planta, respuestas))}</p>
                    ${aviso ? `<p class="mas-tiempo">${esc(aviso)}</p>` : ""}
                    <p>${esc(planta.cuidados)}</p>
                </div>
            </div>`;
    }

    function botonPedido(plantas){
        const varias = plantas.length > 1;
        const texto = `${TELEFONO_WHATSAPP ? "Pedir" : "Consultar por"} ${varias ? "estas plantas" : "esta planta"}${TELEFONO_WHATSAPP ? " por WhatsApp" : ""}`;
        return `<a class="boton" ${atributosPedido(plantas.map((p) => p.nombre))}>${texto}</a>`;
    }

    async function mostrarResultado(){
        const todas = await leerPlantas();
        const resultado = recomendar(todas, respuestas);
        const { tipo, plantas } = resultado;
        const cambiar = `<button type="button" class="volver" data-cambiar>Cambiar mis respuestas</button>`;
        const vistas = {
            exactas: () => `
                <p>Según lo que contaste sobre tu espacio y tu rutina.</p>
                <div class="recomendaciones">${plantas.map(tarjeta).join("")}</div>
                <div class="test-acciones">
                    ${botonPedido(plantas)}
                    <button type="button" class="volver" data-repetir>Hacer el test de nuevo</button>
                </div>`,
            alternativas: () => `
                <p>${esc(explicar(todas, respuestas, resultado))}</p>
                <div class="recomendaciones">${plantas.map(tarjeta).join("")}</div>
                <div class="test-acciones">${botonPedido(plantas)}${cambiar}</div>`,
            vacio: () => `
                <p>${esc(explicar(todas, respuestas, resultado))}</p>
                <p>Prueba con otro lugar de tu casa o escríbenos y buscamos una a tu medida.</p>
                <div class="test-acciones">
                    <button type="button" class="boton" data-cambiar>Cambiar mis respuestas</button>
                    <a class="boton boton-borde" href="#contacto">Consultar otras opciones</a>
                </div>`
        };
        const titulo = tipo === "vacio" ? "Todavía no tenemos tu planta" : TITULOS[tipo][plantas.length - 1];

        contenido.innerHTML = `
            <div class="progreso"><span>Listo</span></div>
            <div class="barra"><span></span></div>
            <div class="resultado ${tipo === "vacio" ? "resultado-vacio" : ""} entra-paso">
                ${tipo === "vacio" ? DIBUJO_VACIO : ""}
                <h3>${titulo}</h3>
                ${vistas[tipo]()}
            </div>
        `;
        animarBarra(100);
        Escena.actualizar();
        Escena.planta(plantas.length ? plantas[0].slug : "brote");
        contenido.querySelector("[data-repetir]")?.addEventListener("click", () => {
            respuestas = {};
            volverAlInicio();
        });
        // Vuelve a la primera pregunta con las respuestas anteriores marcadas
        contenido.querySelector("[data-cambiar]")?.addEventListener("click", volverAlInicio);
        enfocarTitulo();
    }

    function volverAlInicio(){
        paso = 0;
        mostrarPregunta(true, "atras");
    }

    function mostrarFallo(){
        contenido.innerHTML = `<div class="resultado"><h3>No pudimos cargar las plantas</h3><p>Recarga la página para intentarlo de nuevo.</p></div>`;
        enfocarTitulo();
    }

    const Escena = crearEscena(() => respuestas);
    mostrarPregunta(false);
    Escena.intro();
}
