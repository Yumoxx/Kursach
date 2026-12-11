import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { signToken } from '../utils/jwt.js';
import { toLoginUser, toPublicUser } from '../utils/mappers.js';
import { hashPassword, verifyDummyPassword, verifyPassword } from '../utils/password.js';

const PUBLIC_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  createdAt: true,
};

const AUTH_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
};

const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password';

async function register({ email, name, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  if (existing) {
    throw AppError.conflict('User with this email already exists');
  }

  const passwordHash = await hashPassword(password); // Хешируем пароль перед сохранением в БД

  // Public registration always creates a standard 'user', ignoring any client-supplied role.
  const user = await prisma.user.create({
    data: {
      email: normalizedEmail,
      name,
      passwordHash,
      role: 'user',
    },
    select: PUBLIC_USER_SELECT,
  });

  return toPublicUser(user);
}

async function login({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: {
      ...AUTH_USER_SELECT,
      passwordHash: true,
    },
  });

  if (!user) {
    await verifyDummyPassword(password);
    throw AppError.unauthorized(INVALID_CREDENTIALS_MESSAGE, 'INVALID_CREDENTIALS');
  }

  const isValid = await verifyPassword(password, user.passwordHash);
  if (!isValid) {
    throw AppError.unauthorized(INVALID_CREDENTIALS_MESSAGE, 'INVALID_CREDENTIALS');
  }

  const accessToken = signToken(user);

  return {
    accessToken,
    tokenType: 'Bearer',
    expiresIn: env.JWT_EXPIRES_IN,
    user: toLoginUser(user),
  };
}

async function me(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: PUBLIC_USER_SELECT,
  });

  if (!user) {
    throw AppError.unauthorized('Authentication required', 'UNAUTHORIZED');
  }

  return toPublicUser(user);
}

async function findAuthUserById(userId) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: AUTH_USER_SELECT,
  });
}

export const authService = {
  register,
  login,
  me,
  findAuthUserById,
};
