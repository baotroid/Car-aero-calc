import { describe, expect, it } from 'vitest';
import {
  carKey, clearDraft, clearRecent, listRecent, loadDraft, parseStoredCar, parseStoredCars,
  pushRecent, saveDraft, type KeyValueStorage,
} from '../src/state/localCars';
import { findPreset, paramsFromPreset } from '../src/api/presets';

function fakeStorage(): KeyValueStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, v); },
    removeItem: (k) => { map.delete(k); },
  };
}

describe('draft autosave and recent cars in browser storage (T6.4)', () => {
  const car = paramsFromPreset(findPreset('toyota-camry-xv70-2020')!);

  it('round-trips a draft and clears it', () => {
    const s = fakeStorage();
    saveDraft(car, s);
    expect(loadDraft(s)?.params.brand).toBe(car.brand);
    expect(loadDraft(s)?.params.widthM).toBe(car.widthM);
    clearDraft(s);
    expect(loadDraft(s)).toBeNull();
  });

  it('rejects malformed stored JSON instead of crashing', () => {
    expect(parseStoredCar('not json')).toBeNull();
    expect(parseStoredCar('{"v":2,"params":{}}')).toBeNull();
    expect(parseStoredCar(JSON.stringify({ v: 1, params: { brand: 1 } }))).toBeNull();
    expect(parseStoredCars('[]')).toEqual([]);
    expect(parseStoredCars(null)).toEqual([]);
  });

  it('keeps recent cars deduplicated by identity and capped', () => {
    const s = fakeStorage();
    pushRecent(car, s);
    pushRecent({ ...car, speedKmh: 90 }, s);
    expect(listRecent(s)).toHaveLength(1);
    expect(listRecent(s)[0].params.speedKmh).toBe(90);
    for (let i = 0; i < 10; i++) pushRecent({ ...car, model: `M${i}` }, s);
    expect(listRecent(s)).toHaveLength(6);
    clearRecent(s);
    expect(listRecent(s)).toEqual([]);
  });

  it('carKey ignores case/accents but distinguishes years', () => {
    expect(carKey({ brand: 'SEAT', model: 'León', year: 2002 })).toBe(carKey({ brand: 'Seat', model: 'Leon', trim: '', year: 2002 }));
    expect(carKey(car)).not.toBe(carKey({ ...car, year: 2021 }));
  });
});
