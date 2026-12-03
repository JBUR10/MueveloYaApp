// Solo web. Safari a veces entrega medidas de ventana incorrectas durante la
// primera carga (la página aún se está ajustando) y no avisa cuando se
// corrigen, así que los tamaños que dependen del ancho/alto de la ventana
// quedan mal hasta recargar. Aquí se vuelven a leer esas medidas cuando la
// página termina de cargar y unos instantes después.
import { useEffect } from "react";

export function useSincronizarViewport() {
  useEffect(() => {
    // react-native-web escucha 'resize' en visualViewport (o en window si no
    // existe) y vuelve a leer las medidas reales al recibirlo.
    const objetivo: EventTarget = window.visualViewport ?? window;
    const releer = () => objetivo.dispatchEvent(new Event("resize"));

    const temporizadores = [0, 150, 500, 1500].map((ms) =>
      setTimeout(releer, ms),
    );
    const cuadro = requestAnimationFrame(() => requestAnimationFrame(releer));

    window.addEventListener("load", releer);
    window.addEventListener("pageshow", releer);
    window.addEventListener("orientationchange", releer);

    return () => {
      temporizadores.forEach(clearTimeout);
      cancelAnimationFrame(cuadro);
      window.removeEventListener("load", releer);
      window.removeEventListener("pageshow", releer);
      window.removeEventListener("orientationchange", releer);
    };
  }, []);
}
