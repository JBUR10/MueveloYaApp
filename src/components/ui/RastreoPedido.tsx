// src/components/ui/RastreoPedido.tsx
//
// Botón "Rastrear pedido" para la tarjeta del cliente. Al abrirlo muestra un
// mapa con la ubicación del transportista en vivo, la recogida (A) y la
// entrega (B). Solo existe mientras el servicio está aceptado / en curso.
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import { Text } from "./Texto";
import TextoIcono from "./TextoIcono";
import { useUbicacionConductor } from "../../services/rastreoService";
import type { SolicitudServicioDTO } from "../../services/servicioService";
import { esInmediato, estaIniciado } from "../../services/transportistaService";
import { usePaleta } from "../../services/temaStore";

const HTML = `<!DOCTYPE html><html><head><meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<style>
html,body,#m{margin:0;width:100%;height:100%}
.pin{width:26px;height:26px;border-radius:13px;color:#fff;font:700 13px sans-serif;
display:flex;align-items:center;justify-content:center;border:2px solid #fff}
.camion{font-size:30px;line-height:30px;text-align:center;filter:drop-shadow(0 2px 2px rgba(0,0,0,.5))}
</style></head><body><div id="m"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
const mapa=L.map('m',{zoomControl:true,attributionControl:false}).setView([6.2442,-75.5812],13);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19}).addTo(mapa);
let camion=null,pines=[],ajustado=false;
const pin=(p,t,c)=>L.marker([p.lat,p.lng],{icon:L.divIcon({className:'',iconSize:[26,26],
html:'<div class="pin" style="background:'+c+'">'+t+'</div>'})}).addTo(mapa);
function ajustar(){const pts=pines.map(m=>m.getLatLng());if(camion)pts.push(camion.getLatLng());
if(pts.length)mapa.fitBounds(L.latLngBounds(pts).pad(0.25),{maxZoom:17});}
function recibir(raw){let d;try{d=JSON.parse(raw)}catch(e){return}
if(d.tipo==='PUNTOS'){pines.forEach(m=>m.remove());pines=[];
if(d.origen)pines.push(pin(d.origen,'A','#2969E9'));
if(d.destino)pines.push(pin(d.destino,'B','#72BFCB'));
if(!ajustado)ajustar();}
if(d.tipo==='CONDUCTOR'){const ll=[d.lat,d.lng];
if(!camion){camion=L.marker(ll,{zIndexOffset:1000,icon:L.divIcon({className:'',iconSize:[30,30],
html:'<div class="camion">🚚</div>'})}).addTo(mapa);}else camion.setLatLng(ll);
if(!ajustado){ajustado=true;ajustar();}}}
window.addEventListener('message',e=>recibir(e.data));
document.addEventListener('message',e=>recibir(e.data));
</script></body></html>`;

type Props = { servicio: SolicitudServicioDTO };

function haceCuanto(iso: string | undefined, ahora: number) {
  if (!iso) return "";
  const s = Math.max(0, Math.round((ahora - new Date(iso).getTime()) / 1000));
  if (s < 10) return "ahora mismo";
  if (s < 60) return `hace ${s} s`;
  return `hace ${Math.round(s / 60)} min`;
}

export default function RastreoPedido({ servicio }: Props) {
  const p = usePaleta();
  const [abierto, setAbierto] = useState(false);
  const [listo, setListo] = useState(false);
  const [ahora, setAhora] = useState(Date.now());
  const { ubicacion, error } = useUbicacionConductor(
    servicio.id ?? "",
    abierto,
  );
  // Los programados solo comparten ubicación cuando el conductor los inicia.
  const esperaInicio = !esInmediato(servicio) && !estaIniciado(servicio);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const webRef = useRef<WebView>(null);

  const enviar = (msg: object) => {
    const texto = JSON.stringify(msg);
    if (Platform.OS === "web") {
      iframeRef.current?.contentWindow?.postMessage(texto, "*");
    } else {
      webRef.current?.injectJavaScript(
        `recibir(${JSON.stringify(texto)});true;`,
      );
    }
  };

  useEffect(() => {
    if (!abierto) setListo(false);
  }, [abierto]);

  // Momento en que se abrió el mapa, para avisar si la ubicación tarda.
  const [abiertoDesde, setAbiertoDesde] = useState(0);
  useEffect(() => {
    setAbiertoDesde(abierto ? Date.now() : 0);
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    const t = setInterval(() => setAhora(Date.now()), 5000);
    return () => clearInterval(t);
  }, [abierto]);

  useEffect(() => {
    if (!listo) return;
    enviar({
      tipo: "PUNTOS",
      origen: servicio.origenCoords ?? null,
      destino: servicio.destinoCoords ?? null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo, servicio.origenCoords, servicio.destinoCoords]);

  useEffect(() => {
    if (listo && ubicacion) enviar({ tipo: "CONDUCTOR", ...ubicacion });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo, ubicacion]);

  return (
    <View style={{ marginVertical: 8 }}>
      <Pressable
        onPress={() => setAbierto((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel={
          abierto ? "Ocultar rastreo del pedido" : "Rastrear pedido en el mapa"
        }
        style={[estilos.boton, { backgroundColor: p.acento }]}
      >
        <TextoIcono icono="navigate-outline" style={estilos.textoBoton}>
          {abierto ? "Ocultar rastreo" : "Rastrear pedido"}
        </TextoIcono>
      </Pressable>

      {abierto && (
        <View style={estilos.contenedor}>
          <View style={estilos.mapa}>
            {Platform.OS === "web" ? (
              <iframe
                ref={iframeRef}
                title="Rastreo del pedido"
                srcDoc={HTML}
                onLoad={() => setListo(true)}
                style={{ width: "100%", height: "100%", border: "none" }}
              />
            ) : (
              <WebView
                ref={webRef}
                originWhitelist={["*"]}
                source={{ html: HTML }}
                javaScriptEnabled
                onLoadEnd={() => setListo(true)}
                style={{ flex: 1 }}
              />
            )}
          </View>
          <Text style={[estilos.estado, { color: p.texto }]}>
            {error
              ? "No se pudo consultar la ubicación del transportista. Inténtalo de nuevo en un momento."
              : ubicacion
                ? `Ubicación del transportista · ${haceCuanto(ubicacion.actualizadaEl, ahora)}`
                : esperaInicio
                  ? "El transportista compartirá su ubicación cuando inicie el servicio."
                  : ahora - abiertoDesde > 45_000
                    ? "Aún no llega la ubicación. El transportista debe tener la app abierta y el GPS activo."
                    : "Esperando la ubicación del transportista…"}
          </Text>
        </View>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  boton: {
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  textoBoton: { color: "#fff", fontWeight: "700" },
  contenedor: { marginTop: 8 },
  mapa: { height: 260, borderRadius: 12, overflow: "hidden" },
  estado: { marginTop: 6, fontSize: 13, textAlign: "center" },
});
