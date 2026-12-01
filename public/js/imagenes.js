// ============================================================================
// COMPRIMIR IMÁGENES como CompresorFotos del iPhone: cada foto debe caber en un
// documento de Firestore (máx. 1 MB), así que se deja en menos de 750 KB.
// Se usa para las fotos de los retos y para los billetes.
// ============================================================================

const BYTES_MAXIMOS = 750000;

/** Devuelve { bytes (Uint8Array), dataUrl } o null si la imagen no se puede usar. */
export async function comprimirImagen(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise((resolver, rechazar) => {
      const i = new Image();
      i.onload = () => resolver(i);
      i.onerror = rechazar;
      i.src = url;
    });
    for (let lado = 1600; lado >= 600; lado -= 400) {
      const escala = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight, 1));
      const ancho = Math.max(1, Math.floor(img.naturalWidth * escala));
      const alto = Math.max(1, Math.floor(img.naturalHeight * escala));
      const lienzo = document.createElement('canvas');
      lienzo.width = ancho;
      lienzo.height = alto;
      const ctx = lienzo.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, ancho, alto);
      ctx.drawImage(img, 0, 0, ancho, alto);
      for (const calidad of [0.75, 0.6, 0.45, 0.3]) {
        const blob = await new Promise((r) => lienzo.toBlob(r, 'image/jpeg', calidad));
        if (blob && blob.size <= BYTES_MAXIMOS) {
          const bytes = new Uint8Array(await blob.arrayBuffer());
          const dataUrl = await new Promise((r) => {
            const lector = new FileReader();
            lector.onload = () => r(lector.result);
            lector.readAsDataURL(blob);
          });
          return { bytes, dataUrl };
        }
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
