// src/services/comprimirImagen.ts
// Versión nativa (Android/iOS): usa expo-image-manipulator.
// En web se usa comprimirImagen.web.ts (canvas del navegador).
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

/** Reduce la imagen (lado máx. en px) y la guarda como JPEG. Devuelve la uri. */
export const comprimirImagen = async (
  uri: string,
  ladoMaximo: number,
  calidad: number,
): Promise<string> => {
  const ctx = ImageManipulator.manipulate(uri);
  const original = await ctx.renderAsync();
  const horizontal = original.width >= original.height;
  const lado = Math.max(original.width, original.height);
  if (lado > ladoMaximo) {
    ctx.resize(
      horizontal ? { width: ladoMaximo, height: null } : { width: null, height: ladoMaximo },
    );
  }
  const imagen = lado > ladoMaximo ? await ctx.renderAsync() : original;
  const res = await imagen.saveAsync({ compress: calidad, format: SaveFormat.JPEG });
  return res.uri;
};
