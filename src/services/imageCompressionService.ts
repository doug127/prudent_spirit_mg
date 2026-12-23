async function compressImageToWebP(
  file: File,
  maxDimension: number,
  quality: number
): Promise<Blob> {
  const imageBitmap = await createImageBitmap(file);
  const scale = Math.min(
    1,
    maxDimension / Math.max(imageBitmap.width, imageBitmap.height)
  );
  const targetWidth = Math.max(1, Math.round(imageBitmap.width * scale));
  const targetHeight = Math.max(1, Math.round(imageBitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    imageBitmap.close();
    throw new Error('No se pudo inicializar el compresor de imagen.');
  }

  ctx.drawImage(imageBitmap, 0, 0, targetWidth, targetHeight);
  imageBitmap.close();

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('No se pudo comprimir la imagen a WebP.'));
          return;
        }
        resolve(blob);
      },
      'image/webp',
      quality
    );
  });
}

export async function compressAvatarToWebP(
  file: File,
  maxSize = 360,
  quality = 0.82
): Promise<Blob> {
  return compressImageToWebP(file, maxSize, quality);
}

export async function compressAnnouncementFlyerToWebP(
  file: File,
  maxSize = 960,
  quality = 0.8
): Promise<Blob> {
  return compressImageToWebP(file, maxSize, quality);
}
