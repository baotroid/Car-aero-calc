import { BODY_TYPES } from '../core/constants';
import type { VehicleParams } from '../core/types';
import { metersFromInput } from '../core/format';
import { normalizeVehicleQuery } from './vehicleSelection';

/**
 * Автосохранение черновика и «недавние автомобили» в браузере (T6.4).
 * Всё локально (localStorage), без сервера и аккаунтов; при недоступности
 * хранилища функции молча ничего не делают. Записи валидируются по минимальной
 * форме, чтобы повреждённый/подменённый JSON не ломал приложение.
 */
export interface StoredCar {
  savedAt: number;
  params: VehicleParams;
}

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const DRAFT_KEY = 'caraero.draft.v1';
export const RECENT_KEY = 'caraero.recent.v1';
export const MAX_RECENT = 6;

function defaultStorage(): KeyValueStorage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function isVehicleParams(value: unknown): value is VehicleParams {
  if (!value || typeof value !== 'object') return false;
  const p = value as Record<string, unknown>;
  return typeof p.brand === 'string' && typeof p.model === 'string' &&
    typeof p.bodyType === 'string' && Object.hasOwn(BODY_TYPES, p.bodyType) &&
    typeof p.widthM === 'number' && typeof p.heightM === 'number' &&
    typeof p.massKg === 'number';
}

/** Габариты в черновиках/недавних могли быть введены в мм (4150) — приводим к метрам. */
function normalizeDims(params: VehicleParams): VehicleParams {
  const geometry = params.geometry
    ? {
        ...params.geometry,
        ...(params.geometry.lengthM != null ? { lengthM: metersFromInput(params.geometry.lengthM) } : {}),
        ...(params.geometry.wheelbaseM != null ? { wheelbaseM: metersFromInput(params.geometry.wheelbaseM) } : {}),
      }
    : undefined;
  return {
    ...params,
    widthM: metersFromInput(params.widthM),
    heightM: metersFromInput(params.heightM),
    ...(geometry ? { geometry } : {}),
  };
}

export function parseStoredCar(raw: string | null): StoredCar | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as { v?: unknown; savedAt?: unknown; params?: unknown };
    if (data.v !== 1 || !isVehicleParams(data.params)) return null;
    return { savedAt: typeof data.savedAt === 'number' ? data.savedAt : 0, params: normalizeDims(data.params) };
  } catch {
    return null;
  }
}

export function parseStoredCars(raw: string | null): StoredCar[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as { v?: unknown; cars?: unknown };
    if (data.v !== 1 || !Array.isArray(data.cars)) return [];
    return data.cars.flatMap((entry) => {
      const parsed = parseStoredCar(JSON.stringify({ v: 1, savedAt: (entry as StoredCar)?.savedAt, params: (entry as StoredCar)?.params }));
      return parsed ? [parsed] : [];
    });
  } catch {
    return [];
  }
}

export function carKey(params: Pick<VehicleParams, 'brand' | 'model' | 'trim' | 'year'>): string {
  return [normalizeVehicleQuery(params.brand), normalizeVehicleQuery(params.model), normalizeVehicleQuery(params.trim ?? ''), params.year ?? ''].join('|');
}

export function saveDraft(params: VehicleParams, storage: KeyValueStorage | null = defaultStorage()): void {
  try {
    storage?.setItem(DRAFT_KEY, JSON.stringify({ v: 1, savedAt: Date.now(), params }));
  } catch { /* хранилище недоступно — черновик необязателен */ }
}

export function loadDraft(storage: KeyValueStorage | null = defaultStorage()): StoredCar | null {
  try {
    return parseStoredCar(storage?.getItem(DRAFT_KEY) ?? null);
  } catch {
    return null;
  }
}

export function clearDraft(storage: KeyValueStorage | null = defaultStorage()): void {
  try {
    storage?.removeItem(DRAFT_KEY);
  } catch { /* noop */ }
}

export function listRecent(storage: KeyValueStorage | null = defaultStorage()): StoredCar[] {
  try {
    return parseStoredCars(storage?.getItem(RECENT_KEY) ?? null);
  } catch {
    return [];
  }
}

export function pushRecent(params: VehicleParams, storage: KeyValueStorage | null = defaultStorage()): StoredCar[] {
  const entry: StoredCar = { savedAt: Date.now(), params };
  const next = [entry, ...listRecent(storage).filter((c) => carKey(c.params) !== carKey(params))].slice(0, MAX_RECENT);
  try {
    storage?.setItem(RECENT_KEY, JSON.stringify({ v: 1, cars: next }));
  } catch { /* noop */ }
  return next;
}

export function clearRecent(storage: KeyValueStorage | null = defaultStorage()): void {
  try {
    storage?.removeItem(RECENT_KEY);
  } catch { /* noop */ }
}
