import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';

// Load .env from workspace root or backend directory
const envPaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend/.env'),
  path.resolve(__dirname, '../../../.env'),
  path.resolve(__dirname, '../../.env'),
];

for (const envPath of envPaths) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
  }
}

// Reconcile SMTP keys across root .env and backend/.env so real credentials always override placeholders
const PLACEHOLDER_SMTP_VALUES = new Set([
  'smtp.ethereal.email',
  'attendance_system@demo.edu',
  'secret_pass',
  'EduAttend Admin <noreply@eduattend.edu>',
  'your-email@gmail.com',
  'your-verified-gmail-address',
  'xxxx xxxx xxxx xxxx',
  'your-google-app-password',
]);

for (const envPath of envPaths) {
  if (!fs.existsSync(envPath)) continue;
  try {
    const parsedFile = dotenv.parse(fs.readFileSync(envPath));
    for (const key of ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'] as const) {
      const candidate = parsedFile[key]?.trim();
      if (!candidate) continue;
      const current = process.env[key]?.trim();
      const isCurrentPlaceholder =
        !current ||
        PLACEHOLDER_SMTP_VALUES.has(current) ||
        (key === 'SMTP_PORT' && current === '587' && parsedFile.SMTP_HOST?.includes('gmail'));
      const isCandidatePlaceholder = PLACEHOLDER_SMTP_VALUES.has(candidate);

      if (isCurrentPlaceholder && !isCandidatePlaceholder) {
        process.env[key] = candidate;
      }
    }
  } catch {
    // Ignore unreadable file
  }
}

// Normalize Gmail host/port automatically if a Gmail user was configured while host remained ethereal
if (
  process.env.SMTP_USER?.toLowerCase().includes('@gmail.com') &&
  (!process.env.SMTP_HOST || process.env.SMTP_HOST === 'smtp.ethereal.email')
) {
  process.env.SMTP_HOST = 'smtp.gmail.com';
  if (!process.env.SMTP_PORT || process.env.SMTP_PORT === '587') {
    process.env.SMTP_PORT = '465';
  }
}

const envSchema = z.object({
  PORT: z.string().default('5001').transform((val) => parseInt(val, 10)),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.string({
    required_error: 'DATABASE_URL environment variable is required',
  }).min(10, 'DATABASE_URL must be a valid connection string'),
  JWT_ACCESS_SECRET: z.string({
    required_error: 'JWT_ACCESS_SECRET environment variable is required',
  }).min(16, 'JWT_ACCESS_SECRET must be at least 16 characters for HMAC-SHA256 security'),
  JWT_REFRESH_SECRET: z.string({
    required_error: 'JWT_REFRESH_SECRET environment variable is required',
  }).min(16, 'JWT_REFRESH_SECRET must be at least 16 characters for HMAC-SHA256 security'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  MFA_ENCRYPTION_KEY: z.string().min(32, 'MFA_ENCRYPTION_KEY must be at least 32 characters').optional(),
  SMTP_HOST: z.string().default('smtp.ethereal.email'),
  SMTP_PORT: z.string().default('587').transform((val) => parseInt(val, 10)),
  SMTP_USER: z.string().default('attendance_system@demo.edu'),
  SMTP_PASS: z.string().default('secret_pass'),
  SMTP_FROM: z.string().default('EduAttend Admin <noreply@eduattend.edu>'),
  CLIENT_URL: z.string().default('http://localhost:3000'),
  REDIS_URL: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', ');
  console.error(`❌ Critical Environment Configuration Error: ${issues}`);
  throw new Error(`Invalid environment configuration: ${issues}`);
}

const raw = parsed.data;

export const env = {
  port: raw.PORT,
  nodeEnv: raw.NODE_ENV,
  databaseUrl: raw.DATABASE_URL,
  jwt: {
    accessSecret: raw.JWT_ACCESS_SECRET,
    refreshSecret: raw.JWT_REFRESH_SECRET,
    accessExpiresIn: raw.JWT_ACCESS_EXPIRES_IN,
    refreshExpiresIn: raw.JWT_REFRESH_EXPIRES_IN,
  },
  mfaEncryptionKey: raw.MFA_ENCRYPTION_KEY || raw.JWT_ACCESS_SECRET.padEnd(32, '0').slice(0, 32),
  smtp: {
    host: raw.SMTP_HOST,
    port: raw.SMTP_PORT,
    user: raw.SMTP_USER,
    pass: raw.SMTP_PASS,
    from: raw.SMTP_FROM,
  },
  clientUrl: raw.CLIENT_URL,
  redisUrl: raw.REDIS_URL,
};

export default env;

