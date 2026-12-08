import crypto from 'crypto';
import env from '../config/environment';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 12 bytes recommended for GCM
const AUTH_TAG_LENGTH = 16;

/**
 * Derives a consistent 32-byte encryption key from the environment key
 */
function getEncryptionKey(): Buffer {
  const rawKey = env.mfaEncryptionKey || env.jwt.accessSecret;
  return crypto.createHash('sha256').update(rawKey).digest();
}

/**
 * Encrypt a sensitive secret string using AES-256-GCM.
 * Formats output as: `iv_hex:auth_tag_hex:ciphertext_hex`
 */
export function encryptSecret(plaintext: string): string {
  if (!plaintext) return '';
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });

  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag();

  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
}

/**
 * Decrypt an AES-256-GCM encrypted secret.
 * Backward compatible: if secret is unencrypted legacy plaintext, returns it directly.
 */
export function decryptSecret(encryptedPayload: string): string {
  if (!encryptedPayload) return '';
  
  const parts = encryptedPayload.split(':');
  if (parts.length !== 3) {
    // Legacy plaintext secret fallback
    return encryptedPayload;
  }

  try {
    const [ivHex, authTagHex, ciphertextHex] = parts;
    const key = getEncryptionKey();
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(ciphertextHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (err) {
    // If decryption fails, check if string is plain legacy text
    return encryptedPayload;
  }
}

/**
 * Securely hash tokens (such as password reset tokens and refresh tokens) using SHA-256.
 * Guarantees tokens are never stored in plaintext in the database.
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token.trim()).digest('hex');
}

