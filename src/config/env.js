import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const emptyToUndefined = (val) => (val === '' ? undefined : val);

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.string().trim().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters long'),
  JWT_EXPIRES_IN: z.string().trim().min(1).default('1h'),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(8).max(14).default(10),
  ADMIN_EMAIL: z.preprocess(emptyToUndefined, z.string().trim().email().optional()),
  ADMIN_PASSWORD: z.preprocess(
    emptyToUndefined,
    z.string().min(8, '12345678').optional(),
  ),
  ADMIN_NAME: z.preprocess(emptyToUndefined, z.string().trim().min(1).optional()),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) {
    const field = issue.path.join('.') || 'env';
    console.error(`  - ${field}: ${issue.message}`);
  }
  console.error('Check your .env file against .env.example and restart the server.');
  process.exit(1);
}

export const env = Object.freeze(parsed.data);
