import { generateSecret, generateURI, verifySync } from 'otplib';
import QRCode from 'qrcode';
import crypto from 'crypto';
import { encryptSecret, decryptSecret } from '../utils/crypto';

export interface MfaSetupResponse {
  secret: string;
  encryptedSecret: string;
  qrCodeDataUrl: string;
  backupCodes: string[];
}

export class MfaService {
  private static serviceName = 'Apex University Portal';

  /**
   * Generate a new MFA secret, otpauth URL, QR Code image, and 8 one-time backup codes
   */
  static async setupMfa(userEmail: string): Promise<MfaSetupResponse> {
    const secret = generateSecret();
    const encryptedSecret = encryptSecret(secret);
    const otpauthUrl = generateURI({
      issuer: this.serviceName,
      label: userEmail,
      secret,
    });

    const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl, {
      margin: 2,
      width: 250,
      color: {
        dark: '#800021', // Apex Burgundy
        light: '#FFFFFF',
      },
    });

    const backupCodes = Array.from({ length: 8 }, () =>
      crypto.randomBytes(4).toString('hex').toUpperCase()
    );

    return { secret, encryptedSecret, qrCodeDataUrl, backupCodes };
  }

  /**
   * Verify a 6-digit TOTP token against user secret (handles encrypted or plaintext secrets)
   */
  static verifyToken(token: string, secret: string): boolean {
    try {
      const plainSecret = decryptSecret(secret);
      const result = verifySync({ token: token.trim(), secret: plainSecret });
      return Boolean(result && typeof result === 'object' && result.valid);
    } catch {
      return false;
    }
  }

  /**
   * Verify and consume a one-time backup code
   */
  static verifyBackupCode(
    enteredCode: string,
    userBackupCodes: string[]
  ): { isValid: boolean; remainingCodes: string[] } {
    const formatted = enteredCode.trim().toUpperCase();
    const index = userBackupCodes.indexOf(formatted);
    if (index === -1) {
      return { isValid: false, remainingCodes: userBackupCodes };
    }
    const remainingCodes = [...userBackupCodes];
    remainingCodes.splice(index, 1);
    return { isValid: true, remainingCodes };
  }
}

export default MfaService;
