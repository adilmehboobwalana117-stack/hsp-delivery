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
 * Compresses an image client-side to max width using WebP (with JPEG fallback).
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

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:')) {
        resolve(reader.result);
      } else {
        reject(new Error('Could not encode compressed image.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read compressed image.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Produces a fast, compact compressed WebP/JPEG Data URL strictly within Firestore's
 * field size budget when Firebase Storage is unavailable or not yet enabled.
 */
async function compressImageWithinCharBudget(
  file: File,
  initialMaxWidth: number,
  initialQuality: number,
  maxChars: number
): Promise<string> {
  const steps: Array<{ width: number; quality: number }> = [
    { width: initialMaxWidth, quality: initialQuality },
    { width: Math.min(initialMaxWidth, 560), quality: Math.min(initialQuality, 0.72) },
    { width: Math.min(initialMaxWidth, 420), quality: 0.62 },
    { width: 320, quality: 0.52 },
  ];

  let lastDataUrl = '';
  for (const step of steps) {
    const { blob } = await compressImageToBlob(file, step.width, step.quality);
    const dataUrl = await blobToDataUrl(blob);
    lastDataUrl = dataUrl;
    if (dataUrl.length <= maxChars) {
      return dataUrl;
    }
  }
  if (lastDataUrl && lastDataUrl.length <= 115000) {
    return lastDataUrl;
  }
  throw new Error('Selected photo is too large to save. Please try a smaller image.');
}

// Cached probe so if Firebase Storage bucket is not provisioned (HTTP 404),
// subsequent photo uploads NEVER wait on doomed network retries.
let cachedBucketAvailable: boolean | null = null;
let bucketProbePromise: Promise<boolean> | null = null;

async function isFirebaseStorageBucketAvailable(): Promise<boolean> {
  if (cachedBucketAvailable !== null) {
    return cachedBucketAvailable;
  }
  if (bucketProbePromise) {
    return bucketProbePromise;
  }

  const bucket = storage.app.options.storageBucket;
  if (!bucket || typeof fetch === 'undefined') {
    cachedBucketAvailable = false;
    return false;
  }

  bucketProbePromise = (async () => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1800);
    try {
      const res = await fetch(
        `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucket)}/o?maxResults=1`,
        {
          method: 'GET',
          mode: 'cors',
          signal: controller.signal,
        }
      );
      // 200, 401, or 403 all prove the Storage bucket exists. Only 404 means not provisioned.
      cachedBucketAvailable = res.status !== 404;
      return cachedBucketAvailable;
    } catch {
      // CORS/network error or timeout (unprovisioned bucket returns 404 without CORS headers)
      cachedBucketAvailable = false;
      return false;
    } finally {
      window.clearTimeout(timer);
      bucketProbePromise = null;
    }
  })();

  return bucketProbePromise;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('storage-timeout')), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function uploadCompressedBlob(
  file: File,
  pathPrefix: string,
  filePrefix: string,
  maxWidth = 800,
  quality = 0.8,
  fallbackMaxChars = 88000,
  fallbackMaxWidth = 640
): Promise<string> {
  const bucketReady = await isFirebaseStorageBucketAvailable();

  if (bucketReady) {
    try {
      const { blob, contentType, ext } = await compressImageToBlob(file, maxWidth, quality);
      const rand = Math.random().toString(36).slice(2, 8);
      const fileName = `${sanitizeSegment(filePrefix, 'img')}-${Date.now()}-${rand}.${ext}`;
      const fullPath = `${pathPrefix}/${fileName}`;
      const storageRef = ref(storage, fullPath);

      await withTimeout(
        uploadBytes(storageRef, blob, {
          contentType,
          cacheControl: 'public, max-age=31536000',
        }),
        4000
      );
      return await withTimeout(getDownloadURL(storageRef), 3000);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (
        code === 'storage/bucket-not-found' ||
        code === 'storage/project-not-found' ||
        code === 'storage/retry-limit-exceeded' ||
        (err instanceof Error && err.message === 'storage-timeout')
      ) {
        cachedBucketAvailable = false;
      }
      // Fall back seamlessly to instant compact compressed image so users are never stuck
    }
  }

  return compressImageWithinCharBudget(
    file,
    fallbackMaxWidth,
    Math.min(quality, 0.74),
    fallbackMaxChars
  );
}

/**
 * Compresses and uploads a restaurant cover, product, or ad banner image to
 * Firebase Storage under `menu-images/{restaurantId}/{fileName}` when enabled,
 * with instant compact WebP fallback so saving never stalls on unprovisioned buckets.
 */
export async function uploadMenuImage(
  file: File,
  restaurantId: string,
  kind: 'cover' | 'item' | 'banner' = 'item'
): Promise<string> {
  const safeRestId = sanitizeSegment(restaurantId, 'store');
  // Keep embedded menu items extra-compact (~12-26KB) so 30+ items fit comfortably in 1 restaurant doc
  const fallbackMaxChars = kind === 'item' ? 28000 : 88000;
  const fallbackMaxWidth = kind === 'item' ? 440 : 680;
  return uploadCompressedBlob(
    file,
    `menu-images/${safeRestId}`,
    kind,
    800,
    0.8,
    fallbackMaxChars,
    fallbackMaxWidth
  );
}

/**
 * Compresses and uploads an order-related image (payment proof, WhatsApp item
 * photo, or delivery proof) with instant compact WebP fallback when Storage is unavailable.
 */
export async function uploadOrderAssetImage(
  file: File,
  category: 'payment-proofs' | 'whatsapp-items' | 'delivery-proofs',
  scopeId: string
): Promise<string> {
  const safeScope = sanitizeSegment(scopeId, 'order');
  return uploadCompressedBlob(
    file,
    `order-assets/${category}/${safeScope}`,
    category,
    800,
    0.8,
    88000,
    640
  );
}
