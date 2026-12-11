import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';

// Создаём хеш пароля с солью из env.BCRYPT_SALT_ROUNDS. Проверяем пароль с хешем. Проверяем пароль с фиктивным хешем для защиты от тайминговых атак.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('dummy-password-timing-protection', env.BCRYPT_SALT_ROUNDS);

export function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, env.BCRYPT_SALT_ROUNDS);
}

export function verifyPassword(plainPassword, passwordHash) {
  return bcrypt.compare(plainPassword, passwordHash);
}

export function verifyDummyPassword(plainPassword) {
  return bcrypt.compare(plainPassword, DUMMY_PASSWORD_HASH);
}
