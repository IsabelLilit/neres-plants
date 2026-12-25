/* ---------- Planta animada de la portada (GSAP) ----------
   Reacciona a las respuestas del test. Si GSAP no carga, la escena queda quieta con el brote. */
export function crearEscena(leerRespuestas){
    const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const listo = Boolean(window.gsap && document.querySelector(".escena"));
    if (!listo) return { intro(){}, actualizar(){}, planta(){} };
    if (window.DrawSVGPlugin) gsap.registerPlugin(DrawSVGPlugin);

    const d = (t) => (sinMovimiento ? 0 : t);
    const LUZ = {
        ninguna: { sol: .6, y: 0, escala: 1, rayo: .1, sombra: 0 },
        poca: { sol: 0, y: 40, escala: .85, rayo: 0, sombra: .75 },
        media: { sol: .85, y: 10, escala: 1, rayo: .15, sombra: .06 },
        mucha: { sol: 1, y: -6, escala: 1.2, rayo: .32, sombra: 0 }
    };
    const GOTAS = { 1: 2, 2: 4, 3: 6 };
    let plantaVisible = "brote";
    let ultimoTiempo = null;

    function intro(){
        if (sinMovimiento) return;
        gsap.timeline({ delay: .35 })
            .from("#e-sol-marco, #e-ventana", { autoAlpha: 0, duration: .5 })
            .from("#e-maceta", { y: 12, autoAlpha: 0, duration: .45, ease: "power2.out" }, "-=.25")
            .from("#p-brote .trazo", { drawSVG: "0%", duration: .6, ease: "power1.inOut" })
            .from("#p-brote .hoja", { scale: 0, transformOrigin: "50% 100%", duration: .45, stagger: .12, ease: "back.out(1.7)" }, "-=.25");
    }

    function luz(estado){
        const v = LUZ[estado] || LUZ.ninguna;
        gsap.to("#e-sol", { autoAlpha: v.sol, y: v.y, scale: v.escala, svgOrigin: "62 52", duration: d(.7), ease: "power2.inOut" });
        gsap.to("#e-rayo", { opacity: v.rayo, duration: d(.7) });
        gsap.to("#e-sombra", { opacity: v.sombra, duration: d(.7) });
    }

    function riego(tiempo){
        if (tiempo === ultimoTiempo) return;
        ultimoTiempo = tiempo;
        const gotas = gsap.utils.toArray("#e-gotas circle");
        gsap.killTweensOf(gotas);
        gsap.set(gotas, { autoAlpha: 0, y: 0 });
        if (!tiempo){
            gsap.to("#e-regadera", { autoAlpha: 0, rotation: 0, svgOrigin: "359 93", duration: d(.3) });
            return;
        }
        gsap.to("#e-regadera", { autoAlpha: 1, rotation: -14, svgOrigin: "359 93", duration: d(.5), ease: "power2.out" });
        gotas.slice(0, GOTAS[tiempo]).forEach((gota, i) => {
            if (sinMovimiento){
                gsap.set(gota, { autoAlpha: 1, y: 16 + i * 3 });
                return;
            }
            gsap.fromTo(gota, { autoAlpha: 0, y: 0 }, {
                autoAlpha: 1, y: 34, duration: .55, ease: "power1.in",
                delay: .45 + i * .12, repeat: 2, repeatDelay: .25,
                onComplete: () => gsap.to(gota, { autoAlpha: 0, duration: .2 })
            });
        });
    }

    function mascota(tiene){
        gsap.to("#e-gato", { autoAlpha: tiene ? 1 : 0, x: tiene ? 0 : 18, duration: d(.5), ease: "power2.out" });
    }

    function planta(id){
        if (!document.getElementById(`p-${id}`) || id === plantaVisible) return;
        const salir = `#p-${plantaVisible}`;
        const entrar = `#p-${id}`;
        plantaVisible = id;
        const tl = gsap.timeline();
        tl.to(salir, { autoAlpha: 0, scale: .6, transformOrigin: "50% 100%", duration: d(.3), ease: "power2.in" })
          .fromTo(entrar, { autoAlpha: 0, scale: .3, transformOrigin: "50% 100%" },
                  { autoAlpha: 1, scale: 1, transformOrigin: "50% 100%", duration: d(.7), ease: "back.out(1.4)" });
        const trazos = document.querySelectorAll(`${entrar} .trazo`);
        if (trazos.length && !sinMovimiento) tl.fromTo(trazos, { drawSVG: "0%" }, { drawSVG: "100%", duration: .6 }, "<");
    }

    function actualizar(){
        const respuestas = leerRespuestas();
        luz(respuestas.luz);
        riego(respuestas.tiempo);
        mascota(respuestas.mascotas === true);
    }

    return { intro, actualizar, planta };
}
