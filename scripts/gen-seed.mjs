#!/usr/bin/env node
/**
 * Формирует seed-набор серверной «базы» из статического справочника пресетов.
 * Запуск: npm run seed:presets
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const source = resolve('src/data/presets.json');
const target = resolve('data/models.seed.json');

const dataset = JSON.parse(await readFile(source, 'utf8'));
const now = new Date().toISOString();

const cars = dataset.cars.map((car) => ({
  ...car,
  imageUrl: car.imageUrl ?? null,
  updatedAt: now,
}));

await mkdir(dirname(target), { recursive: true });
await writeFile(target, JSON.stringify({ meta: dataset.meta, cars }, null, 2) + '\n', 'utf8');

console.log(`seed: ${cars.length} записей → ${target}`);
