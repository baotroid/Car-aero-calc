import type { CarPreset } from '../api/presetCore';
import indexData from './generationBrands.json';
import { normalizeVehicleQuery } from '../state/vehicleSelection';

/**
 * Ленивая база габаритов по поколениям (T6.1).
 * Файлы по маркам (единицы–десятки КБ) подгружаются только при вводе марки:
 * стартовый чанк содержит лишь маленький индекс марок.
 */
export interface GenerationBrandInfo {
  brand: string;
  slug: string;
  count: number;
}

export const generationBrands: GenerationBrandInfo[] = (indexData as { brands: GenerationBrandInfo[] }).brands;

export function brandSlug(brand: string): string {
  return brand.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const loaders = import.meta.glob('./generations/*.json', { eager: false }) as unknown as Record<string, () => Promise<{ default: { brand: string; records: CarPreset[] } }>>;

const cache = new Map<string, Promise<CarPreset[]>>();

export function loadGenerationBrand(slug: string): Promise<CarPreset[]> {
  const cached = cache.get(slug);
  if (cached) return cached;
  const loader = loaders[`./generations/${slug}.json`];
  const promise = loader ? loader().then((m) => m.default.records) : Promise.resolve([]);
  cache.set(slug, promise);
  promise.catch(() => cache.delete(slug));
  return promise;
}

/** Марка, с которой начинается запрос (первый токен), если она есть в индексе. */
export function generationBrandForQuery(query: string): GenerationBrandInfo | undefined {
  const first = normalizeVehicleQuery(query).split(/\s+/).filter(Boolean)[0] ?? '';
  const slugToken = first.replace(/[^a-z0-9-]/g, '');
  if (slugToken.length < 2) return undefined;
  return generationBrands.find((b) => brandSlug(b.brand).startsWith(slugToken));
}
