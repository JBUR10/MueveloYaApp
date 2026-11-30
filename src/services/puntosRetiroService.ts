// src/services/puntosRetiroService.ts
//
// Puntos donde el transportista puede retirar su saldo.
// DATOS INVENTADOS (demostración): los nombres, direcciones y horarios no
// son reales. Cuando haya puntos de verdad, cambia esta lista por una
// consulta a Supabase y deja el mismo tipo `PuntoRetiro`.

export interface PuntoRetiro {
  id: string;
  nombre: string;
  direccion: string;
  horario: string;
  lat: number;
  lng: number;
}

export const PUNTOS_RETIRO: PuntoRetiro[] = [
  {
    id: "poblado",
    nombre: "Punto MueveloYa El Poblado",
    direccion: "Cra. 35 #8A-40, El Poblado",
    horario: "Lun a Sáb · 8:00 a. m. – 7:00 p. m.",
    lat: 6.2088,
    lng: -75.5694,
  },
  {
    id: "laureles",
    nombre: "Punto MueveloYa Laureles",
    direccion: "Cra. 70 #44-12, Laureles",
    horario: "Lun a Sáb · 8:00 a. m. – 6:00 p. m.",
    lat: 6.2442,
    lng: -75.59,
  },
  {
    id: "centro",
    nombre: "Punto MueveloYa Centro",
    direccion: "Cl. 50 #50-31, La Candelaria",
    horario: "Lun a Vie · 7:30 a. m. – 5:30 p. m.",
    lat: 6.2518,
    lng: -75.5636,
  },
  {
    id: "estadio",
    nombre: "Punto MueveloYa Estadio",
    direccion: "Cl. 48 #73-20, Estadio",
    horario: "Todos los días · 9:00 a. m. – 8:00 p. m.",
    lat: 6.2565,
    lng: -75.59,
  },
  {
    id: "belen",
    nombre: "Punto MueveloYa Belén",
    direccion: "Cra. 76 #30-18, Belén",
    horario: "Lun a Sáb · 8:00 a. m. – 6:00 p. m.",
    lat: 6.231,
    lng: -75.6095,
  },
  {
    id: "envigado",
    nombre: "Punto MueveloYa Envigado",
    direccion: "Cl. 37 Sur #43-10, Envigado",
    horario: "Lun a Sáb · 8:30 a. m. – 6:30 p. m.",
    lat: 6.1717,
    lng: -75.5911,
  },
  {
    id: "itagui",
    nombre: "Punto MueveloYa Itagüí",
    direccion: "Cra. 51 #51-25, Itagüí",
    horario: "Lun a Vie · 8:00 a. m. – 5:00 p. m.",
    lat: 6.1846,
    lng: -75.5991,
  },
];

/**
 * Código que el transportista entrega en el punto para recibir su dinero.
 * DEMO: se genera en el celular. Cuando exista el backend de retiros, el
 * código debe crearlo el servidor (único, con vencimiento) y guardarse
 * junto a la solicitud.
 */
export const generarCodigoRetiro = () =>
  `MY-${Math.floor(100000 + Math.random() * 900000)}`;
