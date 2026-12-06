const GUEST_CUSTOMER_CODE_KEY = 'hsp_customer_code_v1';

/**
 * Deterministically maps a Firebase UID or unique seed into an easy-to-read
 * HSP Customer ID such as "CST-48291".
 */
export function generateDeterministicCustomerCode(seed: string): string {
  const clean = (seed || '').trim();
  if (!clean) {
    const rand = Math.floor(10000 + Math.random() * 89999);
    return `CST-${rand}`;
  }
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i += 1) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const num = 10000 + (Math.abs(hash) % 90000);
  return `CST-${num}`;
}

/**
 * Returns a persistent Customer ID for guest shoppers before sign-in,
 * or derives a stable Customer ID from the signed-in user's UID.
 */
export function getOrCreateCustomerCode(uid?: string | null, existingCode?: string | null): string {
  if (existingCode && /^CST-\d{5,8}$/i.test(existingCode.trim())) {
    const normalized = existingCode.trim().toUpperCase();
    try {
      localStorage.setItem(GUEST_CUSTOMER_CODE_KEY, normalized);
    } catch {
      // Ignore storage failures
    }
    return normalized;
  }

  if (uid && uid.trim().length > 0) {
    const derived = generateDeterministicCustomerCode(uid.trim());
    try {
      localStorage.setItem(GUEST_CUSTOMER_CODE_KEY, derived);
    } catch {
      // Ignore storage failures
    }
    return derived;
  }

  try {
    const saved = localStorage.getItem(GUEST_CUSTOMER_CODE_KEY);
    if (saved && /^CST-\d{5,8}$/i.test(saved.trim())) {
      return saved.trim().toUpperCase();
    }
  } catch {
    // Ignore storage failures
  }

  const fresh = generateDeterministicCustomerCode(`${Date.now()}-${Math.random()}`);
  try {
    localStorage.setItem(GUEST_CUSTOMER_CODE_KEY, fresh);
  } catch {
    // Ignore storage failures
  }
  return fresh;
}
