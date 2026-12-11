import crypto from 'crypto';
import { prisma } from '../prisma';
import { hashToken } from '../utils/crypto';
import { getCache, setCache } from '../config/redis';

export interface GenerateOtpOptions {
  email: string;
  purpose: 'STUDENT_REGISTRATION' | 'STAFF_INVITATION' | 'PASSWORD_RESET' | 'MFA_RESET';
  ipAddress?: string;
}

export interface VerifyOtpOptions {
  email: string;
  otp: string;
  purpose: 'STUDENT_REGISTRATION' | 'STAFF_INVITATION' | 'PASSWORD_RESET' | 'MFA_RESET';
}

export class OtpService {
  /**
   * Generates a 6-digit OTP, stores its SHA-256 hash in DB, enforces rate-limiting & cooldown
   */
  static async generateOtp(opts: GenerateOtpOptions): Promise<{ rawOtp: string; otpId: string }> {
    const normalizedEmail = opts.email.toLowerCase().trim();
    const isStudentReg = opts.purpose === 'STUDENT_REGISTRATION';

    // 1. Enforce active cooldown BEFORE consuming rate-limit quota
    const existingActive = await prisma.emailVerificationOtp.findFirst({
      where: {
        email: normalizedEmail,
        purpose: opts.purpose,
        isVerified: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (existingActive && existingActive.resendCooldown && existingActive.resendCooldown > new Date()) {
      const remainingSeconds = Math.ceil((existingActive.resendCooldown.getTime() - Date.now()) / 1000);
      throw new Error(`Please wait ${remainingSeconds} second(s) before requesting another code.`);
    }

    // 2. Email and IP rate limiting (10 requests per 15 minutes per email, 30 per IP)
    if (process.env.NODE_ENV !== 'test') {
      const rateKey = `otp_ratelimit:${normalizedEmail}`;
      const attempts = (await getCache<number>(rateKey)) || 0;
      if (attempts >= 10) {
        throw new Error('Too many verification code requests. Please wait 15 minutes before requesting a new code.');
      }
      await setCache(rateKey, attempts + 1, 15 * 60);

      if (opts.ipAddress) {
        const ipRateKey = `otp_ip_ratelimit:${opts.ipAddress}`;
        const ipAttempts = (await getCache<number>(ipRateKey)) || 0;
        if (ipAttempts >= 30) {
          throw new Error('Too many verification requests from this network. Please wait 15 minutes.');
        }
        await setCache(ipRateKey, ipAttempts + 1, 15 * 60);
      }
    }

    // 3. Invalidate/Purge any previous expired or unverified OTPs for this email & purpose
    await prisma.emailVerificationOtp.deleteMany({
      where: {
        email: normalizedEmail,
        purpose: opts.purpose,
        isVerified: false,
      },
    }).catch(() => {
      // Fallback update if delete encounters issues
      return prisma.emailVerificationOtp.updateMany({
        where: {
          email: normalizedEmail,
          purpose: opts.purpose,
          isVerified: false,
        },
        data: {
          expiresAt: new Date(Date.now() - 1000),
        },
      });
    });

    // 4. Generate cryptographically strong 6-digit OTP
    const rawOtp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = hashToken(rawOtp);

    // Enforce 30-second OTP validity & 30-second resend cooldown for student registration
    const validityMs = isStudentReg ? 30 * 1000 : 10 * 60 * 1000; // Exactly 30 seconds for student registration
    const cooldownMs = isStudentReg ? 30 * 1000 : 60 * 1000;     // 30-second rate-limited cooldown
    const expiresAt = new Date(Date.now() + validityMs);
    const resendCooldown = new Date(Date.now() + cooldownMs);

    const createdRecord = await prisma.emailVerificationOtp.create({
      data: {
        email: normalizedEmail,
        otpHash,
        purpose: opts.purpose,
        expiresAt,
        resendCooldown,
        ipAddress: opts.ipAddress || null,
        attempts: 0,
        maxAttempts: 5,
        isVerified: false,
        verificationTicket: `unverified_${crypto.randomUUID()}`,
      },
    });

    return { rawOtp, otpId: createdRecord.id };
  }

  /**
   * Anchors OTP expiry & cooldown to the exact timestamp the SMTP provider accepted the email
   */
  static async markDispatched(otpId: string, purpose: GenerateOtpOptions['purpose']): Promise<void> {
    const isStudentReg = purpose === 'STUDENT_REGISTRATION';
    const validityMs = isStudentReg ? 30 * 1000 : 10 * 60 * 1000;
    const cooldownMs = isStudentReg ? 30 * 1000 : 60 * 1000;
    await prisma.emailVerificationOtp.update({
      where: { id: otpId },
      data: {
        expiresAt: new Date(Date.now() + validityMs),
        resendCooldown: new Date(Date.now() + cooldownMs),
      },
    }).catch(() => {});
  }

  /**
   * Verifies a 6-digit OTP. Returns a single-use verificationTicket upon success.
   */
  static async verifyOtp(opts: VerifyOtpOptions): Promise<{ verificationTicket: string }> {
    const normalizedEmail = opts.email.toLowerCase().trim();
    const submittedHash = hashToken(opts.otp.trim());

    const record = await prisma.emailVerificationOtp.findFirst({
      where: {
        email: normalizedEmail,
        purpose: opts.purpose,
        isVerified: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      throw new Error('Verification code has expired or does not exist. Please request a new code.');
    }

    // Check maximum attempts (brute force protection)
    if (record.attempts >= record.maxAttempts) {
      await prisma.emailVerificationOtp.update({
        where: { id: record.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      throw new Error('Maximum verification attempts exceeded. Code invalidated. Please request a new code.');
    }

    // Validate hash
    if (record.otpHash !== submittedHash) {
      const newAttempts = record.attempts + 1;
      const exhausted = newAttempts >= record.maxAttempts;
      await prisma.emailVerificationOtp.update({
        where: { id: record.id },
        data: exhausted
          ? { attempts: newAttempts, expiresAt: new Date(Date.now() - 1000) }
          : { attempts: newAttempts },
      });
      if (exhausted) {
        throw new Error('Maximum verification attempts exceeded. Code invalidated. Please request a new code.');
      }
      const remaining = record.maxAttempts - newAttempts;
      throw new Error(`Incorrect verification code. ${remaining} attempt(s) remaining.`);
    }

    // Success: Mark verified & issue cryptographic verification ticket
    const verificationTicket = crypto.randomBytes(32).toString('hex');

    await prisma.emailVerificationOtp.update({
      where: { id: record.id },
      data: {
        isVerified: true,
        verifiedAt: new Date(),
        verificationTicket,
      },
    });

    return { verificationTicket };
  }

  /**
   * Consumes a verification ticket to complete registration or account activation
   */
  static async consumeTicket(email: string, purpose: string, ticket: string): Promise<boolean> {
    const normalizedEmail = email.toLowerCase().trim();

    const record = await prisma.emailVerificationOtp.findFirst({
      where: {
        email: normalizedEmail,
        purpose,
        verificationTicket: ticket,
        isVerified: true,
      },
    });

    if (!record) return false;

    // Check ticket validity (valid for 30 minutes after verification)
    if (!record.verifiedAt || Date.now() - record.verifiedAt.getTime() > 30 * 60 * 1000) {
      return false;
    }

    // Invalidate ticket so it cannot be reused (single-use protection)
    await prisma.emailVerificationOtp.update({
      where: { id: record.id },
      data: {
        verificationTicket: `consumed_${crypto.randomUUID()}`,
        isVerified: false,
      },
    });

    return true;
  }
}

export default OtpService;

