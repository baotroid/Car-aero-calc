import presetData from '../data/presets.json';
import { documentedCars } from '../data/vehicleEvidence';
import { normalizeVehicleQuery } from '../state/vehicleSelection';
import { matchesEngine, type CarPreset, type EngineFilter } from './presetCore';

export type { CarPreset, EngineFilter, VehicleDocument, DocumentedField } from './presetCore';
export { matchesEngine, presetTitle, paramsFromPreset } from './presetCore';

export interface PresetDataset {
  meta: { version: string; updatedAt: string; notice: string };
  cars: CarPreset[];
}

/** Справочник целиком. Модуль импортируется лениво (стартовый чанк его не тянет). */
export const presets = presetData as PresetDataset;

export const catalogCount = presets.cars.length + documentedCars.length;

/** Поиск с той же scoring-логикой по произвольному списку записей (например, лениво загруженного файла марки). */
export function searchCars(cars: readonly CarPreset[], query: string, limit = 8, engine: EngineFilter = {}): CarPreset[] {
  const q = normalizeVehicleQuery(query);
  if (!q && !engine.kind && engine.ratedPowerKw == null) return cars.slice(0, limit);
  const tokens = q.split(/\s+/).filter(Boolean);
  const scored = cars
    .filter((car) => matchesEngine(car, engine))
    .map((car) => {
      const haystack = normalizeVehicleQuery(`${car.brand} ${car.model} ${car.generation ?? ''} ${car.trim ?? ''} ${car.modelAliases?.join(' ') ?? ''} ${car.year} ${car.bodyType}`);
      const words = haystack.split(' ');
      if (!tokens.every((t) => t.length === 1 || /^\d{4}$/.test(t) ? words.includes(t) : words.some((word) => word.startsWith(t)))) return null;
      const brandMatch = tokens[0] && car.brand.toLowerCase().startsWith(tokens[0]) ? 2 : 0;
      return { car, score: brandMatch + (car.model.toLowerCase().includes(q) ? 1 : 0) };
    })
    .filter((x): x is { car: CarPreset; score: number } => x !== null)
    .sort((a, b) => b.score - a.score || a.car.brand.localeCompare(b.car.brand));
  return scored.slice(0, limit).map((x) => x.car);
}

/** Поиск версий по тексту и заявленной мощности двигателя, не по мощности на колёсах. */
export function searchPresets(query: string, limit = 8, engine: EngineFilter = {}): CarPreset[] {
  const q = normalizeVehicleQuery(query);
  if (!q && !engine.kind && engine.ratedPowerKw == null) return presets.cars.slice(0, limit);
  return searchCars([...documentedCars, ...presets.cars], query, limit, engine);
}

export function findPreset(id: string): CarPreset | undefined {
  return documentedCars.find((c) => c.id === id) ?? presets.cars.find((c) => c.id === id);
}
