// src/services/rastreoService.ts
//
// Rastreo de pedidos: el transportista publica su ubicación mientras el
// servicio está aceptado / en curso y el cliente la recibe en tiempo real.
import * as Location from "expo-location";
import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";

export type UbicacionConductor = {
  lat: number;
  lng: number;
  rumbo: number | null;
  actualizadaEl: string;
};

type FilaUbicacion = {
  lat: number;
  lng: number;
  rumbo: number | null;
  actualizada_el: string;
};

const deFila = (f: FilaUbicacion): UbicacionConductor => ({
  lat: f.lat,
  lng: f.lng,
  rumbo: f.rumbo,
  actualizadaEl: f.actualizada_el,
});

// ---------------------------------------------------------------------
// LADO TRANSPORTISTA
// ---------------------------------------------------------------------

const publicarUbicacion = async (
  servicioIds: string[],
  uid: string,
  pos: Location.LocationObject,
) => {
  const filas = servicioIds.map((id) => ({
    servicio_id: id,
    transportista_id: uid,
    lat: pos.coords.latitude,
    lng: pos.coords.longitude,
    rumbo:
      pos.coords.heading != null && pos.coords.heading >= 0
        ? pos.coords.heading
        : null,
    actualizada_el: new Date().toISOString(),
  }));
  const { error } = await supabase
    .from("ubicaciones_servicio")
    .upsert(filas, { onConflict: "servicio_id" });
  if (error) console.warn("No se pudo publicar la ubicación:", error.message);
};

/**
 * Comparte la ubicación del conductor con los clientes de los servicios
 * indicados. Se detiene sola cuando la lista queda vacía (finalizado/cancelado).
 */
export function useCompartirUbicacion(
  servicioIds: string[],
  uid: string | undefined,
) {
  const clave = [...servicioIds].sort().join(",");
  const idsRef = useRef<string[]>(servicioIds);
  idsRef.current = servicioIds;

  useEffect(() => {
    if (!uid || !clave) return;
    let cancelado = false;
    let suscripcion: Location.LocationSubscription | null = null;

    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted" || cancelado) return;
        suscripcion = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            timeInterval: 5000,
            distanceInterval: 10,
          },
          (pos) => {
            if (idsRef.current.length) publicarUbicacion(idsRef.current, uid, pos);
          },
        );
        if (cancelado) suscripcion.remove();
      } catch (e) {
        console.warn("No se pudo iniciar el rastreo:", e);
      }
    })();

    return () => {
      cancelado = true;
      suscripcion?.remove();
    };
  }, [clave, uid]);
}

// ---------------------------------------------------------------------
// LADO CLIENTE
// ---------------------------------------------------------------------

/** Última ubicación del transportista + cambios en vivo (Realtime). */
export function useUbicacionConductor(servicioId: string, activo: boolean) {
  const [ubicacion, setUbicacion] = useState<UbicacionConductor | null>(null);

  useEffect(() => {
    if (!activo || !servicioId) return;
    let vivo = true;

    const cargar = async () => {
      const { data } = await supabase
        .from("ubicaciones_servicio")
        .select("lat, lng, rumbo, actualizada_el")
        .eq("servicio_id", servicioId)
        .maybeSingle();
      if (vivo && data) setUbicacion(deFila(data as FilaUbicacion));
    };
    cargar();

    const canal = supabase
      .channel(`rastreo-${servicioId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "ubicaciones_servicio",
          filter: `servicio_id=eq.${servicioId}`,
        },
        (payload) => {
          const fila = payload.new as FilaUbicacion | undefined;
          if (vivo && fila?.lat != null) setUbicacion(deFila(fila));
        },
      )
      .subscribe();

    // Respaldo por si Realtime se corta.
    const respaldo = setInterval(cargar, 20_000);

    return () => {
      vivo = false;
      clearInterval(respaldo);
      supabase.removeChannel(canal);
    };
  }, [servicioId, activo]);

  return ubicacion;
}
