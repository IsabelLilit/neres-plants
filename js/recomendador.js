import { TELEFONO_WHATSAPP } from "./config.js";
import { motivo, recomendar } from "./reglas.js";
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

/** Test de tres preguntas. `plantasListas` es una promesa con las plantas del catálogo. */
export function iniciarRecomendador(plantasListas){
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

    async function mostrarResultado(){
        const ordenadas = recomendar(await plantasListas, respuestas);

        const recomendaciones = ordenadas.length
            ? ordenadas.map((planta, i) => `
                <div class="recomendacion entra-item" style="--retraso: ${150 + i * 130}ms">
                    <img src="${esc(urlFoto(planta.foto, 300))}" alt="${esc(planta.alt)}" width="120" height="140">
                    <div>
                        <h4>${esc(planta.nombre)}</h4>
                        <p class="porque">${esc(motivo(planta, respuestas))}</p>
                        <p>${esc(planta.cuidados)}</p>
                    </div>
                </div>
            `).join("")
            : `<p>Ninguna de nuestras destacadas encaja del todo. Escríbenos y te buscamos una a medida.</p>`;

        contenido.innerHTML = `
            <div class="progreso"><span>Listo</span></div>
            <div class="barra"><span></span></div>
            <div class="resultado entra-paso">
                <h3>${ordenadas.length > 1 ? "Tus plantas ideales" : ordenadas.length ? "Tu planta ideal" : "Buscamos una a medida"}</h3>
                <p>Según lo que contaste sobre tu espacio y tu rutina.</p>
                <div class="recomendaciones">${recomendaciones}</div>
                <div class="test-acciones">
                    ${ordenadas.length
                        ? `<a class="boton" ${atributosPedido(ordenadas.map((p) => p.nombre))}>${TELEFONO_WHATSAPP ? (ordenadas.length > 1 ? "Pedir estas plantas por WhatsApp" : "Pedir esta planta por WhatsApp") : (ordenadas.length > 1 ? "Consultar por estas plantas" : "Consultar por esta planta")}</a>`
                        : `<a class="boton" href="#contacto">Escríbenos</a>`}
                    <button type="button" class="volver">Hacer el test de nuevo</button>
                </div>
            </div>
        `;
        animarBarra(100);
        Escena.actualizar();
        Escena.planta(ordenadas.length ? ordenadas[0].slug : "brote");
        contenido.querySelector(".volver").addEventListener("click", () => {
            paso = 0;
            respuestas = {};
            mostrarPregunta(true, "atras");
        });
        enfocarTitulo();
    }

    function mostrarFallo(){
        contenido.innerHTML = `<div class="resultado"><h3>No pudimos cargar las plantas</h3><p>Recarga la página para intentarlo de nuevo.</p></div>`;
        enfocarTitulo();
    }

    const Escena = crearEscena(() => respuestas);
    mostrarPregunta(false);
    Escena.intro();
}
