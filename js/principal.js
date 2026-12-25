import { PRECIOS_DEMOSTRACION, esLocal } from "./config.js";
import { iniciarCarrito } from "./carrito.js";
import { iniciarCatalogo } from "./catalogo.js";
import { cargarPlantas } from "./datos.js";
import { iniciarRecomendador } from "./recomendador.js";

/* ---------- Catálogo, carrito y test ---------- */
const carrito = iniciarCarrito(refrescar);
const catalogo = iniciarCatalogo((slug) => carrito.anadir(slug));

async function refrescar(){
    const { plantas, origen } = await cargarPlantas();
    catalogo.mostrar(plantas);
    carrito.usarPlantas(plantas);
    plantasAlDia = Promise.resolve(plantas);
    document.getElementById("catalogo").dataset.origen = origen;

    const avisos = [];
    if (PRECIOS_DEMOSTRACION) avisos.push("Precios y stock de demostración.");
    if (esLocal && origen === "archivo") avisos.push("La API está apagada: se muestra el catálogo de datos/plantas.json.");
    const aviso = document.getElementById("aviso-catalogo");
    aviso.textContent = avisos.join(" ");
    aviso.hidden = !avisos.length;
    return plantas;
}

// Promesa con las plantas más recientes: el test la lee al mostrar el resultado
let plantasAlDia = refrescar();
plantasAlDia.catch(() => catalogo.mostrarError());

/* En pantallas chicas la escena se muda a la tarjeta del test para verla mientras se responde */
const escena = document.querySelector(".escena");
const celular = window.matchMedia("(max-width: 720px)");
function ubicarEscena(){
    if (celular.matches) document.querySelector(".test-caja").prepend(escena);
    else document.querySelector(".hero-texto").append(escena);
}
ubicarEscena();
celular.addEventListener("change", ubicarEscena);

iniciarRecomendador(() => plantasAlDia);

/* ---------- Menú en celular ---------- */
const botonMenu = document.querySelector(".menu-boton");
const menu = document.getElementById("menu");

function cambiarMenu(abierto){
    menu.classList.toggle("abierto", abierto);
    botonMenu.setAttribute("aria-expanded", abierto);
    botonMenu.textContent = abierto ? "Cerrar" : "Menú";
}

botonMenu.addEventListener("click", () => cambiarMenu(!menu.classList.contains("abierto")));
menu.querySelectorAll("a").forEach((enlace) => enlace.addEventListener("click", () => cambiarMenu(false)));
