export const PASSWORD_HASH_ALGO = 'pbkdf2-sha256-100k';
const PBKDF2_ITERATIONS = 100_000;
const READABLE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().toLowerCase();
  if (!clean || clean.length % 2 !== 0 || !/^[0-9a-f]+$/.test(clean)) {
    return new Uint8Array(0);
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const left = a.trim().toLowerCase();
  const right = b.trim().toLowerCase();
  if (!left || !right || left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) {
    diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  }
  return diff === 0;
}

export function generateStrongPassword(length = 10): string {
  const safeLen = Math.max(8, Math.min(20, Math.floor(length)));
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(safeLen);
    crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((b) => READABLE_ALPHABET[b % READABLE_ALPHABET.length])
      .join('');
  }
  // Fallback when Web Crypto is unavailable in constrained environments
  let out = '';
  for (let i = 0; i < safeLen; i += 1) {
    out += READABLE_ALPHABET[Math.floor(Math.random() * READABLE_ALPHABET.length)];
  }
  return out;
}

export function generatePasswordSalt(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(bytes);
}

export async function hashPasswordWithSalt(password: string, saltHex: string): Promise<string> {
  const normalizedPassword = password.trim();
  if (!normalizedPassword || !saltHex.trim()) return '';
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Secure cryptography is unavailable in this browser.');
  }
  const enc = new TextEncoder();
  const saltBytes = hexToBytes(saltHex);
  if (saltBytes.length === 0) {
    throw new Error('Invalid password salt.');
  }
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(normalizedPassword),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

export async function createPasswordCredential(rawPassword: string): Promise<{
  passwordSalt: string;
  passwordHash: string;
  passwordAlgo: string;
  passwordUpdatedAt: string;
}> {
  const clean = rawPassword.trim();
  if (clean.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const passwordSalt = generatePasswordSalt();
  const passwordHash = await hashPasswordWithSalt(clean, passwordSalt);
  return {
    passwordSalt,
    passwordHash,
    passwordAlgo: PASSWORD_HASH_ALGO,
    passwordUpdatedAt: new Date().toISOString(),
  };
}

export async function verifyPasswordAgainstPass(
  enteredPassword: string,
  pass: { passwordSalt?: string; passwordHash?: string; passwordAlgo?: string } | null | undefined
): Promise<boolean> {
  const clean = enteredPassword.trim();
  if (!clean || !pass?.passwordSalt || !pass?.passwordHash) return false;
  try {
    const computed = await hashPasswordWithSalt(clean, pass.passwordSalt);
    return timingSafeEqualHex(computed, pass.passwordHash);
  } catch {
    return false;
  }
}

export async function hashEmailForPass(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return '';
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(normalized);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return normalized;
}

export function formatWhatsAppUrl(phoneNumber: string, message: string): string {
  let digits = (phoneNumber || '+923007741209').replace(/\D/g, '');
  if (digits.startsWith('03') && digits.length === 11) {
    digits = `92${digits.slice(1)}`;
  } else if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (!digits) {
    digits = '923007741209';
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
