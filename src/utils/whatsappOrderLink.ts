import { Order } from '../types';
import { getPublicAppOrigin } from './appDownload';

interface CompactWhatsAppPayload {
  id: string;
  c: string; // orderCode
  n: string; // customerName
  p: string; // customerPhone
  ct: string; // city
  a: string; // deliveryAddress
  la: number; // deliveryLat
  ln: number; // deliveryLng
  d: number; // distanceKm
  f: number; // deliveryFeePkr
  r: number; // riderEarningPkr
  nt: string; // whatsappItemNote
  t: string; // createdAt
  ph?: string; // https photo URL or compact data:image thumbnail
}

function isSafePhotoUri(uri?: string): boolean {
  if (!uri) return false;
  if (/^https?:\/\//i.test(uri) && uri.length <= 2048) return true;
  if (/^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/i.test(uri) && uri.length <= 4500) {
    return true;
  }
  return false;
}

function encodeBase64Url(text: string): string {
  try {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  } catch {
    return '';
  }
}

function decodeBase64Url(encoded: string): string | null {
  try {
    const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLen);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

/**
 * Builds a canonical, public, self-contained WhatsApp Order link.
 * - Always uses the public app origin (never private dev preview hosts).
 * - Embeds a compact URL-safe snapshot (`waData`) so Admin & Staff can immediately
 *   view and confirm the order even if the customer placed it without Google Sign-In.
 */
export function buildWhatsAppOrderLink(order: Order, linkSafePhoto?: string): string {
  const origin = getPublicAppOrigin();
  const payload: CompactWhatsAppPayload = {
    id: order.id,
    c: order.orderCode,
    n: order.customerName.slice(0, 80),
    p: (order.customerPhone || '').slice(0, 26),
    ct: order.city.slice(0, 40),
    a: order.deliveryAddress.slice(0, 180),
    la: Number(order.deliveryLat.toFixed(6)),
    ln: Number(order.deliveryLng.toFixed(6)),
    d: Number((order.distanceKm ?? 3).toFixed(2)),
    f: Math.round(order.deliveryFeePkr || 0),
    r: Math.round(order.riderEarningPkr || 0),
    nt: (order.whatsappItemNote || order.deliveryNotes || '').slice(0, 260),
    t: order.createdAt || new Date().toISOString(),
  };

  const photoCandidate = linkSafePhoto || order.whatsappItemPhoto;
  if (isSafePhotoUri(photoCandidate)) {
    payload.ph = photoCandidate;
  }

  const encoded = encodeBase64Url(JSON.stringify(payload));
  if (!encoded) {
    return `${origin}/?waOrder=${encodeURIComponent(order.id)}`;
  }
  return `${origin}/?waOrder=${encodeURIComponent(order.id)}&waData=${encoded}`;
}

export interface ParsedWhatsAppLinkResult {
  orderId: string | null;
  orderCode: string | null;
  hydratedOrder: Order | null;
}

/**
 * Parses a WhatsApp order link, query string, order ID (`ord-...`), or order code (`HSP-WA-...`).
 * Reconstructs a full `Order` object when `waData` is present so the link never opens blank.
 */
export function parseWhatsAppOrderInput(rawInput: string): ParsedWhatsAppLinkResult {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) {
    return { orderId: null, orderCode: null, hydratedOrder: null };
  }

  // Extract first URL if the user pasted a whole WhatsApp message containing the link
  const urlMatch = trimmed.match(/https?:\/\/[^\s]+/i);
  const candidate = urlMatch ? urlMatch[0] : trimmed;

  let params: URLSearchParams | null = null;
  try {
    if (candidate.startsWith('http://') || candidate.startsWith('https://')) {
      params = new URL(candidate).searchParams;
    } else if (candidate.startsWith('?') || candidate.includes('waOrder=')) {
      const qIndex = candidate.indexOf('?');
      params = new URLSearchParams(qIndex >= 0 ? candidate.slice(qIndex + 1) : candidate);
    }
  } catch {
    params = null;
  }

  if (params) {
    const waOrder = params.get('waOrder')?.trim() || null;
    const waDataRaw = params.get('waData')?.trim() || null;
    let hydratedOrder: Order | null = null;

    if (waDataRaw) {
      const decodedJson = decodeBase64Url(waDataRaw);
      if (decodedJson) {
        try {
          const data = JSON.parse(decodedJson) as Partial<CompactWhatsAppPayload>;
          const resolvedId = (data.id || waOrder || `ord-${Date.now()}`).trim();
          const resolvedCode = (data.c || `HSP-WA-${resolvedId.slice(-4)}`).trim();
          const deliveryFee = Math.max(0, Math.round(Number(data.f) || 0));
          const riderPay = Math.max(0, Math.round(Number(data.r) || 0));
          const distanceKm = Math.max(0, Number(data.d) || 3);
          const noteText = (data.nt || 'Custom WhatsApp Order').trim();
          const createdAt = data.t || new Date().toISOString();
          const lat = Number.isFinite(Number(data.la)) ? Number(data.la) : 29.6968;
          const lng = Number.isFinite(Number(data.ln)) ? Number(data.ln) : 72.5546;

          hydratedOrder = {
            id: resolvedId,
            orderCode: resolvedCode,
            orderSource: 'whatsapp',
            customerId: 'guest-customer',
            customerName: (data.n || 'WhatsApp Customer').trim(),
            customerPhone: (data.p || '').trim(),
            restaurantId: 'whatsapp-custom',
            restaurantName: 'WhatsApp Custom Order',
            restaurantLat: lat,
            restaurantLng: lng,
            city: (data.ct || 'Hasilpur').trim(),
            items: [
              {
                menuItemId: 'whatsapp-custom',
                name: noteText.slice(0, 72) || 'Custom WhatsApp Order',
                pricePkr: 0,
                quantity: 1,
              },
            ],
            subtotalPkr: 0,
            deliveryFeePkr: deliveryFee,
            tipPkr: 0,
            riderEarningPkr: riderPay,
            totalPkr: Math.max(1, deliveryFee),
            paymentMethod: 'COD',
            paymentStatus: 'pending_cod',
            status: 'placed',
            awaitingRiderDispatch: false,
            deliveryAddress: (data.a || `${data.ct || 'Hasilpur'} Delivery`).trim(),
            deliveryNotes: noteText.slice(0, 240),
            deliveryLat: lat,
            deliveryLng: lng,
            riderLat: lat,
            riderLng: lng,
            etaMinutes: Math.max(15, Math.min(600, Math.round(12 + distanceKm * 3.5))),
            distanceKm,
            whatsappItemNote: noteText,
            whatsappItemPhoto: isSafePhotoUri(data.ph) ? data.ph : undefined,
            whatsappOrderLink: candidate.slice(0, 500),
            createdAt,
            updatedAt: createdAt,
          };
        } catch {
          hydratedOrder = null;
        }
      }
    }

    return {
      orderId: hydratedOrder?.id || waOrder,
      orderCode: hydratedOrder?.orderCode || null,
      hydratedOrder,
    };
  }

  // Plain order ID or order code pasted directly
  const codeMatch = trimmed.match(/HSP-WA-\d+/i);
  if (codeMatch) {
    return { orderId: null, orderCode: codeMatch[0].toUpperCase(), hydratedOrder: null };
  }
  const idMatch = trimmed.match(/ord-[a-zA-Z0-9_-]+/);
  if (idMatch) {
    return { orderId: idMatch[0], orderCode: null, hydratedOrder: null };
  }

  return { orderId: trimmed, orderCode: null, hydratedOrder: null };
}
