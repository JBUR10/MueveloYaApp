// src/components/transportista/RetiroSaldo.tsx
//
// Pantalla de "Retirar saldo" del transportista: muestra un mapa con los
// puntos de retiro y una lista para elegir uno. El mapa usa Leaflet (igual
// que MapaZonas): iframe en web y WebView en móvil, sin librerías nuevas.
// La lista es la alternativa accesible al mapa (lectores de pantalla).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

import { Text } from "../ui/Texto";
import Icono from "../ui/Icono";
import type { NombreTema } from "../../constants/paleta";
import {
  PUNTOS_RETIRO,
  type PuntoRetiro,
} from "../../services/puntosRetiroService";
import { formatearSaldo } from "../../services/saldoService";
import { useEstilos, usePaleta, type Paleta } from "../../services/temaStore";

const AZUL = "#2969e9";
const VERDE = "#10b981";

// Centro por defecto: Medellín.
const CENTRO = { lat: 6.2442, lng: -75.5812 };

const crearHTML = (puntos: PuntoRetiro[], tema: NombreTema) => {
  const claro = tema === "claro";
  const prefijo = claro ? "light" : "dark";
  // "<" escapado para que ningún texto cierre la etiqueta <script>.
  const json = JSON.stringify(puntos).replace(/</g, "\\u003c");

  return `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #mapa { width: 100%; height: 100%; margin: 0; padding: 0; overflow: hidden; background: ${claro ? "#e9ecf1" : "#111111"}; }
    .etiquetas-claras { filter: ${claro ? "none" : "brightness(2.8) grayscale(1)"}; }
    .pin { width: 100%; height: 100%; box-sizing: border-box; border-radius: 50%; background: ${AZUL}; color: #fff; border: 3px solid #fff; display: flex; align-items: center; justify-content: center; font: 800 14px sans-serif; box-shadow: 0 2px 8px rgba(0,0,0,0.45); }
    .pin.sel { background: ${VERDE}; font-size: 17px; }
    .leaflet-tooltip { background: ${claro ? "#f9fbfe" : "#1c1c1c"}; color: ${claro ? "#0f1b2d" : "#ffffff"}; border: none; font-size: 12px; font-weight: 700; }
    .leaflet-control-attribution { background: ${claro ? "rgba(249,251,254,0.85)" : "rgba(17,17,17,0.8)"} !important; color: ${claro ? "#5a677c" : "#c7c7c7"} !important; font-size: 9px !important; }
    .leaflet-control-attribution a { color: ${claro ? "#1d4fd7" : "#8DB2FF"} !important; }
  </style>
</head>
<body>
  <div id="mapa"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const PUNTOS = ${json};
    const CENTRO = [${CENTRO.lat}, ${CENTRO.lng}];
    const mapa = L.map('mapa', { zoomControl: true, maxZoom: 17 }).setView(CENTRO, 12);

    L.tileLayer(
      'https://basemaps.cartocdn.com/rastertiles/${prefijo}_nolabels/{z}/{x}/{y}{r}.png?key=cb1_4ltt_1_cf9d541803ae070b75ff17f2',
      { maxZoom: 17, attribution: '&copy; OpenStreetMap &copy; CARTO' }
    ).addTo(mapa);
    L.tileLayer(
      'https://basemaps.cartocdn.com/rastertiles/${prefijo}_only_labels/{z}/{x}/{y}{r}.png?key=cb1_4ltt_1_cf9d541803ae070b75ff17f2',
      { maxZoom: 17, className: 'etiquetas-claras' }
    ).addTo(mapa);

    function icono(sel) {
      const t = sel ? 42 : 32;
      return L.divIcon({
        className: '',
        html: '<div class="pin' + (sel ? ' sel' : '') + '">$</div>',
        iconSize: [t, t],
        iconAnchor: [t / 2, t / 2]
      });
    }

    function enviar(id) {
      const mensaje = JSON.stringify({ tipo: 'PUNTO', id: id });
      if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(mensaje);
      else window.parent.postMessage(mensaje, '*');
    }

    const marcadores = {};
    const grupo = L.featureGroup().addTo(mapa);
    PUNTOS.forEach(function (p) {
      const m = L.marker([p.lat, p.lng], { icon: icono(false), keyboard: false });
      const etiqueta = document.createElement('span');
      etiqueta.textContent = p.nombre;
      m.bindTooltip(etiqueta, { direction: 'top', offset: [0, -14] });
      m.on('click', function () { seleccionar(p.id, false); enviar(p.id); });
      m.addTo(grupo);
      marcadores[p.id] = m;
    });

    function seleccionar(id, centrar) {
      Object.keys(marcadores).forEach(function (k) {
        marcadores[k].setIcon(icono(k === id)).setZIndexOffset(k === id ? 1000 : 0);
      });
      if (centrar && marcadores[id]) mapa.panTo(marcadores[id].getLatLng());
    }

    window.recibir = function (d) {
      if (d && d.tipo === 'SELECCIONAR') seleccionar(d.id, true);
    };
    window.addEventListener('message', function (evento) {
      if (evento.source !== window.parent) return;
      try {
        const dato = typeof evento.data === 'string' ? JSON.parse(evento.data) : evento.data;
        window.recibir(dato);
      } catch (error) {
        console.error('No se pudo leer el mensaje del mapa:', error);
      }
    });

    if (PUNTOS.length) mapa.fitBounds(grupo.getBounds().pad(0.2), { maxZoom: 14 });
  </script>
</body>
</html>`;
};

type Props = {
  visible: boolean;
  /** Saldo disponible para retirar. */
  saldo: number;
  onCerrar: () => void;
  /**
   * Se llama al confirmar el retiro en el punto elegido y devuelve el código
   * que el transportista entregará en el punto. Si lanza un error, se muestra
   * dentro de esta pantalla.
   */
  onConfirmar: (punto: PuntoRetiro, monto: number) => Promise<string> | string;
};

export default function RetiroSaldo({
  visible,
  saldo,
  onCerrar,
  onConfirmar,
}: Props) {
  const styles = useEstilos(crearEstilos);
  const { tema } = usePaleta();
  const [elegidoId, setElegidoId] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  // Código del retiro ya solicitado (null = todavía eligiendo punto).
  const [codigo, setCodigo] = useState<string | null>(null);
  const webViewRef = useRef<WebView>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const html = useMemo(() => crearHTML(PUNTOS_RETIRO, tema), [tema]);

  // Cada vez que se abre, se empieza sin punto elegido.
  useEffect(() => {
    if (visible) {
      setElegidoId(null);
      setError("");
      setEnviando(false);
      setCodigo(null);
    }
  }, [visible]);

  const enviarAlMapa = useCallback((mensaje: object) => {
    if (Platform.OS === "web") {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify(mensaje),
        "*",
      );
    } else {
      webViewRef.current?.injectJavaScript(`
        window.recibir && window.recibir(${JSON.stringify(mensaje)});
        true;
      `);
    }
  }, []);

  // Elegir desde la lista: el mapa resalta y centra el punto.
  const elegir = (id: string) => {
    if (codigo) return;
    setElegidoId(id);
    setError("");
    enviarAlMapa({ tipo: "SELECCIONAR", id });
  };

  // Elegir tocando un pin del mapa (web: iframe -> window).
  useEffect(() => {
    if (Platform.OS !== "web" || !visible) return;
    const oyente = (evento: MessageEvent) => {
      if (evento.source !== iframeRef.current?.contentWindow) return;
      try {
        const dato =
          typeof evento.data === "string"
            ? JSON.parse(evento.data)
            : evento.data;
        if (dato?.tipo === "PUNTO") {
          setElegidoId(dato.id);
          setError("");
        }
      } catch {
        // Mensaje ajeno al mapa: se ignora.
      }
    };
    window.addEventListener("message", oyente);
    return () => window.removeEventListener("message", oyente);
  }, [visible]);

  const punto = PUNTOS_RETIRO.find((x) => x.id === elegidoId) ?? null;
  const hayFondos = saldo > 0;

  const confirmar = async () => {
    if (!punto || !hayFondos || enviando) return;
    setEnviando(true);
    setError("");
    try {
      setCodigo(await onConfirmar(punto, saldo));
    } catch (e: any) {
      console.error("No se pudo solicitar el retiro:", e);
      setError(e?.message || "No se pudo solicitar el retiro. Intenta de nuevo.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onCerrar}
    >
      <SafeAreaView style={styles.pantalla} accessibilityViewIsModal>
        {/* Encabezado */}
        <View style={styles.encabezado}>
          <View style={styles.encabezadoTexto}>
            <Text accessibilityRole="header" style={styles.titulo}>
              {codigo ? "Retiro solicitado" : "Retirar saldo"}
            </Text>
            <Text style={styles.subtitulo}>
              Disponible:{" "}
              <Text style={styles.montoSubtitulo}>{formatearSaldo(saldo)}</Text>
            </Text>
          </View>
          <Pressable
            onPress={onCerrar}
            accessibilityRole="button"
            accessibilityLabel="Cerrar retiro de saldo"
            hitSlop={10}
            style={({ pressed }) => [
              styles.botonCerrar,
              pressed && styles.presionado,
            ]}
          >
            <Icono nombre="close" tamano={22} />
          </Pressable>
        </View>

        {/* Mapa */}
        <View
          style={styles.contenedorMapa}
          accessibilityLabel="Mapa con los puntos de retiro. Usa la lista de abajo para elegir uno."
        >
          {Platform.OS === "web" ? (
            <iframe
              ref={iframeRef}
              title="Mapa de puntos de retiro"
              srcDoc={html}
              style={{ width: "100%", height: "100%", border: "none" }}
            />
          ) : (
            <WebView
              ref={webViewRef}
              originWhitelist={["*"]}
              source={{ html }}
              javaScriptEnabled
              domStorageEnabled
              nestedScrollEnabled
              onMessage={(evento) => {
                try {
                  const dato = JSON.parse(evento.nativeEvent.data);
                  if (dato?.tipo === "PUNTO") {
                    setElegidoId(dato.id);
                    setError("");
                  }
                } catch {
                  // Mensaje ajeno al mapa: se ignora.
                }
              }}
              style={styles.mapa}
            />
          )}
        </View>

        {codigo && punto ? (
          <>
            <ScrollView
              style={styles.lista}
              contentContainerStyle={styles.contenidoLista}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.tarjetaCodigo}>
                <Icono nombre="checkmark-circle" tamano={34} color={VERDE} />
                <Text style={styles.textoCodigoIntro}>
                  Acércate a este punto y entrega el siguiente código para
                  recibir {formatearSaldo(saldo)}:
                </Text>
                <Text
                  style={styles.codigo}
                  selectable
                  accessibilityLabel={`Tu código de retiro es ${codigo.replace("-", " ").split("").join(" ")}`}
                  accessibilityLiveRegion="polite"
                >
                  {codigo}
                </Text>
                <View style={styles.divisorCodigo} />
                <Text style={styles.nombrePunto}>{punto.nombre}</Text>
                <Text style={styles.detallePunto}>{punto.direccion}</Text>
                <Text style={styles.detallePunto}>{punto.horario}</Text>
              </View>
              <Text style={styles.notaCodigo}>
                Lleva tu documento de identidad. No compartas este código con
                nadie más.
              </Text>
            </ScrollView>
            <View style={styles.pie}>
              <Pressable
                onPress={onCerrar}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.botonRetirar,
                  pressed && styles.presionado,
                ]}
              >
                <Text style={styles.textoBotonRetirar}>Listo</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
        {/* Lista de puntos */}
        <ScrollView
          style={styles.lista}
          contentContainerStyle={styles.contenidoLista}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.etiquetaLista}>PUNTOS DE RETIRO CERCANOS</Text>
          <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
            {PUNTOS_RETIRO.map((x) => {
              const activo = x.id === elegidoId;
              return (
                <Pressable
                  key={x.id}
                  onPress={() => elegir(x.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: activo }}
                  accessibilityLabel={`${x.nombre}. ${x.direccion}. ${x.horario}`}
                  style={({ pressed }) => [
                    styles.punto,
                    activo && styles.puntoActivo,
                    pressed && styles.presionado,
                  ]}
                >
                  <View style={[styles.iconoPunto, activo && styles.iconoPuntoActivo]}>
                    <Icono nombre="cash-outline" tamano={18} color="#FFFFFF" />
                  </View>
                  <View style={styles.textoPunto}>
                    <Text style={styles.nombrePunto}>{x.nombre}</Text>
                    <Text style={styles.detallePunto}>{x.direccion}</Text>
                    <Text style={styles.detallePunto}>{x.horario}</Text>
                  </View>
                  {activo && (
                    <Icono nombre="checkmark-circle" tamano={22} color={VERDE} />
                  )}
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        {/* Pie con la acción */}
        <View style={styles.pie}>
          {!hayFondos ? (
            <Text style={styles.aviso}>
              Aún no tienes saldo a favor para retirar.
            </Text>
          ) : !!error ? (
            <Text
              style={styles.error}
              accessibilityRole="alert"
              accessibilityLiveRegion="assertive"
            >
              {error}
            </Text>
          ) : null}
          <Pressable
            onPress={confirmar}
            disabled={!punto || !hayFondos || enviando}
            accessibilityRole="button"
            accessibilityState={{ disabled: !punto || !hayFondos || enviando }}
            style={({ pressed }) => [
              styles.botonRetirar,
              (!punto || !hayFondos || enviando) && styles.botonInactivo,
              pressed && styles.presionado,
            ]}
          >
            {enviando ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.textoBotonRetirar}>
                {punto
                  ? `Retirar ${formatearSaldo(saldo)} en ${punto.nombre.replace("Punto MueveloYa ", "")}`
                  : "Elige un punto de retiro"}
              </Text>
            )}
          </Pressable>
        </View>
          </>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const crearEstilos = (p: Paleta) =>
  StyleSheet.create({
    pantalla: { flex: 1, backgroundColor: p.fondo },
    encabezado: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 18,
      paddingTop: 10,
      paddingBottom: 12,
    },
    encabezadoTexto: { flex: 1, minWidth: 0, gap: 2 },
    titulo: { color: p.texto, fontSize: 20, fontWeight: "800" },
    subtitulo: { color: p.textoTenue, fontSize: 13 },
    montoSubtitulo: { color: p.textoExito, fontWeight: "800" },
    botonCerrar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: p.velo(0.06),
    },
    contenedorMapa: {
      height: 260,
      marginHorizontal: 18,
      borderRadius: 16,
      overflow: "hidden",
      backgroundColor: p.fondoMapa,
    },
    mapa: { flex: 1, backgroundColor: p.fondoMapa },
    lista: { flex: 1 },
    contenidoLista: { padding: 18, gap: 8 },
    etiquetaLista: {
      color: p.textoTenue,
      fontSize: 11,
      fontWeight: "700",
      letterSpacing: 0.5,
    },
    punto: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: p.linea(0.13),
      backgroundColor: p.velo(0.045),
    },
    puntoActivo: {
      borderColor: VERDE,
      backgroundColor: p.superficieSeleccion,
    },
    iconoPunto: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: AZUL,
    },
    iconoPuntoActivo: { backgroundColor: VERDE },
    textoPunto: { flex: 1, minWidth: 0, gap: 2 },
    nombrePunto: { color: p.texto, fontSize: 14, fontWeight: "800" },
    detallePunto: { color: p.textoTenue, fontSize: 12 },
    pie: {
      gap: 8,
      paddingHorizontal: 18,
      paddingTop: 10,
      paddingBottom: 14,
      borderTopWidth: 1,
      borderTopColor: p.linea(0.1),
      backgroundColor: p.fondo,
    },
    aviso: { color: p.textoTenue, fontSize: 12, textAlign: "center" },
    error: { color: p.textoError, fontSize: 12, textAlign: "center" },
    botonRetirar: {
      minHeight: 50,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 16,
      borderRadius: 16,
      backgroundColor: AZUL,
    },
    botonInactivo: { opacity: 0.4 },
    textoBotonRetirar: {
      color: "#FFFFFF",
      fontSize: 14,
      fontWeight: "800",
      textAlign: "center",
    },
    tarjetaCodigo: {
      alignItems: "center",
      gap: 8,
      padding: 18,
      borderRadius: 19,
      borderWidth: 1,
      borderColor: VERDE,
      backgroundColor: p.superficieSeleccion,
    },
    textoCodigoIntro: {
      color: p.texto,
      fontSize: 14,
      textAlign: "center",
    },
    codigo: {
      color: p.textoExito,
      fontSize: 38,
      fontWeight: "800",
      letterSpacing: 2,
    },
    divisorCodigo: {
      alignSelf: "stretch",
      height: 1,
      marginVertical: 4,
      backgroundColor: p.linea(0.15),
    },
    notaCodigo: {
      color: p.textoTenue,
      fontSize: 12,
      textAlign: "center",
    },
    presionado: { opacity: 0.75 },
  });
