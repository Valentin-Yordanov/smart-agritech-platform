/**
 * Creates or promotes one ADMIN account for demos and jury testing.
 *
 *   ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='...' npm run seed:admin
 *
 * Idempotent: an existing account is promoted to ADMIN and keeps its password unless
 * ADMIN_RESET_PASSWORD=true. Credentials only come from the environment (or apps/backend/.env).
 */
import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const BCRYPT_ROUNDS = 12;

// Same policy as RegisterDto, so a seeded admin is never weaker than a normal account
const PASSWORD_RULES: [RegExp, string][] = [
  [/^.{10,72}$/, 'be 10-72 characters long'],
  [/[a-z]/, 'include a lowercase letter'],
  [/[A-Z]/, 'include an uppercase letter'],
  [/\d/, 'include a number'],
  [/[^A-Za-z0-9]/, 'include a special character'],
];

function loadDotEnv(): void {
  try {
    process.loadEnvFile('.env');
  } catch {
    // No .env file: rely on variables already set in the shell or CI
  }
}

function readConfig() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const fullName = process.env.ADMIN_NAME?.trim() || 'Administrator';
  const resetPassword = process.env.ADMIN_RESET_PASSWORD === 'true';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Set ADMIN_EMAIL to a valid email address.');
  }
  if (!password) {
    throw new Error('Set ADMIN_PASSWORD.');
  }
  const failed = PASSWORD_RULES.filter(([rule]) => !rule.test(password)).map(([, text]) => text);
  if (failed.length > 0) {
    throw new Error(`ADMIN_PASSWORD must ${failed.join(', ')}.`);
  }
  return { email, password, fullName, resetPassword };
}

async function main(): Promise<void> {
  loadDotEnv();
  const { email, password, fullName, resetPassword } = readConfig();
  const prisma = new PrismaClient();

  try {
    const existing = await prisma.user.findUnique({ where: { email } });

    if (!existing) {
      await prisma.user.create({
        data: {
          email,
          fullName,
          role: Role.ADMIN,
          passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
        },
      });
      console.log(`Created ADMIN account ${email}.`);
      return;
    }

    await prisma.user.update({
      where: { email },
      data: {
        role: Role.ADMIN,
        ...(resetPassword ? { passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS) } : {}),
      },
    });
    const action = existing.role === Role.ADMIN ? 'is already ADMIN' : 'promoted to ADMIN';
    console.log(`${email} ${action}${resetPassword ? '; password reset' : ''}.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
