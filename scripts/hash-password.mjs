#!/usr/bin/env node
/**
 * Генератор scrypt-хэша пароля администратора.
 *   npm run hash-password -- "мой-надёжный-пароль"
 * Результат положите в ADMIN_PASSWORD_HASH (файл .env на сервере, не в репозиторий).
 */
import { randomBytes, scryptSync } from 'node:crypto';

const password = process.argv[2];

if (!password) {
  console.error('Использование: npm run hash-password -- "пароль"');
  process.exit(1);
}

if (password.length < 8) {
  console.error('Пароль должен быть не короче 8 символов');
  process.exit(1);
}

const salt = randomBytes(16);
const key = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
const hash = `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;

console.log('ADMIN_PASSWORD_HASH=' + hash);
console.log('\nПроверка формата: scrypt$<saltHex>$<keyHex>. Пароль в открытом виде не сохраняется.');
