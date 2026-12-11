import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { ModelInput } from './schemas';

/** Запись справочника на сервере. */
export interface StoredModel {
  id: string;
  brand: string;
  model: string;
  year: number;
  bodyType: string;
  cd: number | null;
  cdSource: 'manufacturer' | 'estimate';
  frontalAreaM2: number | null;
  widthM: number;
  heightM: number;
  massKg: number;
  clearanceM: number;
  powertrain: 'ice' | 'ev';
  fuel: string;
  powerKw: number;
  drivetrainEff: number;
  engineEff: number;
  evEff: number;
  verified: boolean;
  imageUrl: string | null;
  updatedAt: string;
}

export interface ModelStore {
  list(): Promise<StoredModel[]>;
  search(query: string, limit: number): Promise<StoredModel[]>;
  get(id: string): Promise<StoredModel | null>;
  create(input: ModelInput): Promise<StoredModel>;
  update(id: string, patch: Partial<ModelInput>): Promise<StoredModel | null>;
  remove(id: string): Promise<boolean>;
  mergeAll(items: ModelInput[]): Promise<number>;
  replaceAll(items: ModelInput[]): Promise<number>;
  stats(): Promise<{ total: number; verified: number; withPassportCd: number }>;
}

export function slugify(value: string): string {
  const map: Record<string, string> = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l',
    м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh',
    щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
  };
  return value
    .toLowerCase()
    .split('')
    .map((char) => map[char] ?? char)
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}

function normalize(input: ModelInput, updatedAt = new Date().toISOString()): Omit<StoredModel, 'id'> {
  return {
    brand: input.brand,
    model: input.model,
    year: input.year,
    bodyType: input.bodyType,
    cd: input.cd,
    cdSource: input.cdSource,
    frontalAreaM2: input.frontalAreaM2,
    widthM: input.widthM,
    heightM: input.heightM,
    massKg: input.massKg,
    clearanceM: input.clearanceM,
    powertrain: input.powertrain as 'ice' | 'ev',
    fuel: input.fuel,
    powerKw: input.powerKw,
    drivetrainEff: input.drivetrainEff,
    engineEff: input.engineEff,
    evEff: input.evEff,
    verified: input.verified ?? false,
    imageUrl: input.imageUrl ?? null,
    updatedAt,
  };
}

function uniqueId(base: string, taken: Set<string>): string {
  let candidate = base || 'car';
  if (candidate.length < 3) candidate = `${candidate}-car`;
  let suffix = 2;
  while (taken.has(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

function matches(item: StoredModel, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  const haystack = `${item.brand} ${item.model} ${item.year} ${item.bodyType}`.toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}

/** Хранилище в памяти — для тестов и как fallback. */
export function createMemoryStore(seed: StoredModel[] = []): ModelStore {
  let items = [...seed];

  const store: ModelStore = {
    async list() {
      return [...items];
    },
    async search(query, limit) {
      const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
      return items.filter((item) => matches(item, tokens)).slice(0, limit);
    },
    async get(id) {
      return items.find((item) => item.id === id) ?? null;
    },
    async create(input) {
      const taken = new Set(items.map((item) => item.id));
      const base = input.id ?? slugify(`${input.brand} ${input.model} ${input.year}`);
      const id = input.id && !taken.has(input.id) ? input.id : uniqueId(base, taken);
      const created: StoredModel = { id, ...normalize(input) };
      items.push(created);
      return created;
    },
    async update(id, patch) {
      const index = items.findIndex((item) => item.id === id);
      if (index === -1) return null;
      const current = items[index];
      const merged: StoredModel = {
        ...current,
        ...Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined)),
        id,
        updatedAt: new Date().toISOString(),
      } as StoredModel;
      items[index] = merged;
      return merged;
    },
    async remove(id) {
      const before = items.length;
      items = items.filter((item) => item.id !== id);
      return items.length < before;
    },
    async mergeAll(inputs) {
      for (const input of inputs) {
        const existing = input.id ? items.find((item) => item.id === input.id) : undefined;
        if (existing) items = items.map((item) => (item.id === existing.id ? { ...existing, ...normalize(input) } : item));
        else {
          const taken = new Set(items.map((item) => item.id));
          const base = input.id ?? slugify(`${input.brand} ${input.model} ${input.year}`);
          items.push({ id: uniqueId(base, taken), ...normalize(input) });
        }
      }
      return inputs.length;
    },
    async replaceAll(inputs) {
      items = inputs.map((input) => ({
        id: input.id ?? slugify(`${input.brand} ${input.model} ${input.year}`),
        ...normalize(input),
      }));
      return items.length;
    },
    async stats() {
      return {
        total: items.length,
        verified: items.filter((item) => item.verified).length,
        withPassportCd: items.filter((item) => item.cdSource === 'manufacturer' && item.cd != null).length,
      };
    },
  };

  return store;
}

/**
 * Файловое хранилище (JSON) с атомарной записью и сериализацией изменений.
 * При первом обращении, если файла нет, подгружается seed-набор.
 */
export function createFileStore(filePath: string, seedPath?: string): ModelStore {
  const file = resolve(filePath);
  let cache: StoredModel[] | null = null;
  let queue: Promise<unknown> = Promise.resolve();

  const exclusive = <T>(task: () => Promise<T>): Promise<T> => {
    const run = queue.then(task, task);
    queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  };

  const load = async (): Promise<StoredModel[]> => {
    if (cache) return cache;
    try {
      const raw = await readFile(file, 'utf8');
      const parsed = JSON.parse(raw) as { cars?: StoredModel[] };
      cache = Array.isArray(parsed.cars) ? parsed.cars : [];
      return cache;
    } catch {
      cache = [];
    }
    if (seedPath) {
      try {
        const raw = await readFile(resolve(seedPath), 'utf8');
        const parsed = JSON.parse(raw) as { cars?: ModelInput[] };
        if (Array.isArray(parsed.cars)) {
          cache = parsed.cars.map((input) => ({
            id: input.id ?? slugify(`${input.brand} ${input.model} ${input.year}`),
            ...normalize(input),
          }));
          await persist(cache);
        }
      } catch {
        /* seed отсутствует — стартуем с пустого справочника */
      }
    }
    return cache ?? [];
  };

  const persist = async (items: StoredModel[]): Promise<void> => {
    await mkdir(dirname(file), { recursive: true });
    const payload = JSON.stringify(
      {
        meta: { version: 1, updatedAt: new Date().toISOString(), count: items.length },
        cars: items,
      },
      null,
      2,
    );
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(tmp, payload, 'utf8');
    await rename(tmp, file);
  };

  return {
    list: () => exclusive(async () => [...(await load())]),
    search: (query, limit) =>
      exclusive(async () => {
        const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
        return (await load()).filter((item) => matches(item, tokens)).slice(0, limit);
      }),
    get: (id) => exclusive(async () => (await load()).find((item) => item.id === id) ?? null),
    create: (input) =>
      exclusive(async () => {
        const items = await load();
        const taken = new Set(items.map((item) => item.id));
        const base = input.id ?? slugify(`${input.brand} ${input.model} ${input.year}`);
        const id = uniqueId(base, taken);
        const created: StoredModel = { id, ...normalize(input) };
        items.push(created);
        await persist(items);
        return created;
      }),
    update: (id, patch) =>
      exclusive(async () => {
        const items = await load();
        const index = items.findIndex((item) => item.id === id);
        if (index === -1) return null;
        const merged: StoredModel = {
          ...items[index],
          ...Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined)),
          id,
          updatedAt: new Date().toISOString(),
        } as StoredModel;
        items[index] = merged;
        await persist(items);
        return merged;
      }),
    remove: (id) =>
      exclusive(async () => {
        const items = await load();
        const next = items.filter((item) => item.id !== id);
        if (next.length === items.length) return false;
        cache = next;
        await persist(next);
        return true;
      }),
    mergeAll: (inputs) =>
      exclusive(async () => {
        let items = [...(await load())];
        for (const input of inputs) {
          if (input.id) {
            const index = items.findIndex((item) => item.id === input.id);
            if (index !== -1) {
              items[index] = { ...items[index], ...normalize(input) };
              continue;
            }
          }
          const taken = new Set(items.map((item) => item.id));
          items.push({ id: uniqueId(input.id ?? slugify(`${input.brand} ${input.model} ${input.year}`), taken), ...normalize(input) });
        }
        cache = items;
        await persist(items);
        return inputs.length;
      }),
    replaceAll: (inputs) =>
      exclusive(async () => {
        const items = inputs.map((input) => ({
          id: input.id ?? slugify(`${input.brand} ${input.model} ${input.year}`),
          ...normalize(input),
        }));
        cache = items;
        await persist(items);
        return items.length;
      }),
    stats: () =>
      exclusive(async () => {
        const items = await load();
        return {
          total: items.length,
          verified: items.filter((item) => item.verified).length,
          withPassportCd: items.filter((item) => item.cdSource === 'manufacturer' && item.cd != null).length,
        };
      }),
  };
}
