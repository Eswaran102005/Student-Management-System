import argon2 from 'argon2';
import bcrypt from 'bcryptjs';

export interface VerifyResult {
  isValid: boolean;
  needsRehash: boolean;
}

/**
 * Hash a plain password using Argon2id (RFC 9106 recommended parameters)
 * Time cost: 3 iterations
 * Memory cost: 65,536 KB (64 MB)
 * Parallelism: 1 thread
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  return argon2.hash(plainPassword, {
    type: argon2.argon2id,
    timeCost: 3,
    memoryCost: 65536,
    parallelism: 1,
  });
}

/**
 * Verify a password against either an Argon2id hash or a legacy bcrypt hash.
 * Returns `needsRehash: true` if the hash is legacy bcrypt, triggering a transparent upgrade.
 */
export async function verifyPassword(
  plainPassword: string,
  storedHash: string
): Promise<VerifyResult> {
  if (!storedHash) {
    return { isValid: false, needsRehash: false };
  }

  // 1. Check if it is an Argon2 hash
  if (storedHash.startsWith('$argon2')) {
    try {
      const isValid = await argon2.verify(storedHash, plainPassword);
      return { isValid, needsRehash: false };
    } catch {
      return { isValid: false, needsRehash: false };
    }
  }

  // 2. Fallback check for legacy bcrypt ($2a$ or $2b$)
  if (storedHash.startsWith('$2a$') || storedHash.startsWith('$2b$')) {
    try {
      const isValid = await bcrypt.compare(plainPassword, storedHash);
      return { isValid, needsRehash: isValid }; // Rehash to Argon2id if valid
    } catch {
      return { isValid: false, needsRehash: false };
    }
  }

  return { isValid: false, needsRehash: false };
}

