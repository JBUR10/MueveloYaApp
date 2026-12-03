// src/services/comprimirImagen.web.ts
// Versión web: comprime con un canvas del navegador. Evita el error
// "The index is not in the allowed range" de expo-image-manipulator en web.

const cargarImagen = (uri: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo leer la imagen."));
    img.src = uri;
  });

/** Reduce la imagen (lado máx. en px) y la guarda como JPEG. Devuelve una blob: URL. */
export const comprimirImagen = async (
  uri: string,
  ladoMaximo: number,
  calidad: number,
): Promise<string> => {
  const img = await cargarImagen(uri);
  const ancho = img.naturalWidth;
  const alto = img.naturalHeight;
  if (!ancho || !alto) throw new Error("No se pudo leer la imagen.");

  const escala = Math.min(1, ladoMaximo / Math.max(ancho, alto));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(ancho * escala));
  canvas.height = Math.max(1, Math.round(alto * escala));

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo procesar la imagen.");
  // Fondo blanco: los PNG con transparencia se verían negros en JPEG.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", calidad),
  );
  if (!blob) throw new Error("No se pudo comprimir la imagen.");
  return URL.createObjectURL(blob);
};
