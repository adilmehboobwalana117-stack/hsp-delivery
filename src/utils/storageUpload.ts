import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '../firebase';

export interface CompressedImageBlob {
  blob: Blob;
  contentType: 'image/webp' | 'image/jpeg';
  ext: 'webp' | 'jpg';
}

function sanitizeSegment(raw: string, fallback = 'general'): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
  return cleaned || fallback;
}

/**
 * Compresses an image client-side to max width 800px using WebP (0.8 quality)
 * with automatic JPEG (0.8 quality) fallback for browsers lacking WebP canvas encode.
 */
export function compressImageToBlob(
  file: File,
  maxWidth = 800,
  quality = 0.8
): Promise<CompressedImageBlob> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
    };

    img.onerror = () => {
      cleanup();
      reject(new Error('Invalid image file. Please select a JPG, PNG, or WebP photo.'));
    };

    img.onload = () => {
      try {
        const scale = Math.min(1, maxWidth / Math.max(img.width, 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          cleanup();
          reject(new Error('Image compression context unavailable.'));
          return;
        }
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const tryEncode = (mime: 'image/webp' | 'image/jpeg') => {
          canvas.toBlob(
            (blob) => {
              if (blob && blob.size > 0 && (mime === 'image/jpeg' || blob.type === 'image/webp')) {
                cleanup();
                resolve({
                  blob,
                  contentType: mime,
                  ext: mime === 'image/webp' ? 'webp' : 'jpg',
                });
              } else if (mime === 'image/webp') {
                tryEncode('image/jpeg');
              } else {
                cleanup();
                reject(new Error('Failed to compress image file.'));
              }
            },
            mime,
            quality
          );
        };

        tryEncode('image/webp');
      } catch (err) {
        cleanup();
        reject(err instanceof Error ? err : new Error('Failed to process image.'));
      }
    };

    img.src = objectUrl;
  });
}

async function uploadCompressedBlob(
  file: File,
  pathPrefix: string,
  filePrefix: string,
  maxWidth = 800,
  quality = 0.8
): Promise<string> {
  const { blob, contentType, ext } = await compressImageToBlob(file, maxWidth, quality);
  const rand = Math.random().toString(36).slice(2, 8);
  const fileName = `${sanitizeSegment(filePrefix, 'img')}-${Date.now()}-${rand}.${ext}`;
  const fullPath = `${pathPrefix}/${fileName}`;
  const storageRef = ref(storage, fullPath);

  try {
    await uploadBytes(storageRef, blob, {
      contentType,
      cacheControl: 'public, max-age=31536000',
    });
    return await getDownloadURL(storageRef);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (code === 'storage/unauthorized' || code === 'storage/unauthenticated') {
      throw new Error(
        'Sign in with Google to upload images to Firebase Storage (and ensure storage.rules are published).'
      );
    }
    throw new Error(
      err instanceof Error
        ? `Firebase Storage upload failed: ${err.message}`
        : 'Firebase Storage upload failed. Please check your connection and try again.'
    );
  }
}

/**
 * Compresses and uploads a restaurant cover, product, or ad banner image to
 * Firebase Storage under `menu-images/{restaurantId}/{fileName}` and returns
 * the public download URL (never Base64).
 */
export async function uploadMenuImage(
  file: File,
  restaurantId: string,
  kind: 'cover' | 'item' | 'banner' = 'item'
): Promise<string> {
  const safeRestId = sanitizeSegment(restaurantId, 'store');
  return uploadCompressedBlob(file, `menu-images/${safeRestId}`, kind, 800, 0.8);
}

/**
 * Compresses and uploads an order-related image (payment proof, WhatsApp item
 * photo, or delivery proof) to Firebase Storage and returns the download URL.
 */
export async function uploadOrderAssetImage(
  file: File,
  category: 'payment-proofs' | 'whatsapp-items' | 'delivery-proofs',
  scopeId: string
): Promise<string> {
  const safeScope = sanitizeSegment(scopeId, 'order');
  return uploadCompressedBlob(file, `order-assets/${category}/${safeScope}`, category, 800, 0.8);
}
