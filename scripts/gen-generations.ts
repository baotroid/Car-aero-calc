/**
 * Генератор базы габаритов по поколениям: режет весь текущий каталог
 * (пресеты + документированные записи с источниками) по маркам в отдельные
 * JSON в src/data/generations/. Файлы подгружаются в браузере лениво —
 * только при вводе марки (см. src/data/generationCatalog.ts).
 *
 * Новые документированные поколения добавляются записями в исходных данных
 * (vehicleEvidence / presets) с документом-ссылкой, затем: npx tsx scripts/gen-generations.ts
 * Значения здесь не изобретаются — только перегруппировка существующих записей.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { documentedCars } from '../src/data/vehicleEvidence';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'src', 'data', 'generations');

export function brandSlug(brand: string): string {
  return brand.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function generationFromModel(model: string): string | undefined {
  const token = model.trim().split(/\s+/)[1] ?? '';
  return /^[A-Za-z]{1,4}\d+[A-Za-z]*$|^[IVX]{1,5}$|^\d[A-Za-z]*$/.test(token) ? token : undefined;
}

const presetData = JSON.parse(readFileSync(join(root, 'src', 'data', 'presets.json'), 'utf8')) as { cars: Record<string, unknown>[] };

// Документированные записи имеют приоритет при совпадении id.
const byId = new Map<string, Record<string, unknown>>();
for (const car of presetData.cars) byId.set(String(car.id), car);
for (const car of documentedCars) byId.set(car.id, car as unknown as Record<string, unknown>);

const byBrand = new Map<string, Record<string, unknown>[]>();
for (const car of byId.values()) {
  const generation = (car.generation as string | undefined) ?? generationFromModel(String(car.model));
  const record = { ...car, ...(generation ? { generation } : {}) };
  const list = byBrand.get(String(car.brand)) ?? [];
  list.push(record);
  byBrand.set(String(car.brand), list);
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const index: Array<{ brand: string; slug: string; count: number }> = [];
for (const [brand, list] of [...byBrand.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  const slug = brandSlug(brand);
  list.sort((a, b) => String(a.model).localeCompare(String(b.model)) || Number(b.year) - Number(a.year));
  writeFileSync(join(outDir, `${slug}.json`), JSON.stringify({ brand, records: list }, null, 2) + '\n');
  index.push({ brand, slug, count: list.length });
}
// Индекс лежит рядом, а не внутри generations/: иначе glob('./generations/*.json')
// тянет его и как ленивый чанк, и статически (предупреждение Vite).
writeFileSync(join(root, 'src', 'data', 'generationBrands.json'), JSON.stringify({ brands: index }, null, 2) + '\n');
console.log(`generations: ${index.reduce((s, b) => s + b.count, 0)} records, ${index.length} brands`);
