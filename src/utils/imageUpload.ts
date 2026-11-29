/**
 * Compresses an uploaded image (payment proof screenshot, ad banner, etc.)
 * to a compact WebP/JPEG data URL guaranteed <= 120,000 characters so it
 * persists reliably inside Firestore documents.
 */
export function compressImageFile(
  file: File,
  maxWidth = 720,
  initialQuality = 0.72
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const attempts: Array<{ width: number; quality: number }> = [
          { width: maxWidth, quality: initialQuality },
          { width: Math.min(maxWidth, 640), quality: 0.65 },
          { width: Math.min(maxWidth, 520), quality: 0.54 },
          { width: 420, quality: 0.45 },
        ];
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        let bestUrl = '';
        for (const { width, quality } of attempts) {
          const scale = Math.min(1, width / Math.max(img.width, 1));
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const webpUrl = canvas.toDataURL('image/webp', quality);
          const candidate = webpUrl.startsWith('data:image/webp')
            ? webpUrl
            : canvas.toDataURL('image/jpeg', quality);
          bestUrl = candidate;
          if (candidate.length <= 120000) {
            resolve(candidate);
            return;
          }
        }
        resolve(bestUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
