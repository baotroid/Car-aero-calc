import { describe, expect, it } from 'vitest';
import { findPreset, paramsFromPreset, presets, searchPresets } from '../src/api/presets';
import { documentedCars } from '../src/data/vehicleEvidence';
import { generationBrands } from '../src/data/generationCatalog';

const FACTORY_IDS = [
  'hyundai-ioniq6-2023', 'kia-ev6-2022', 'hyundai-ioniq5-2022', 'bmw-i4-edrive40-2022',
  'bmw-ix-xdrive40-2022', 'porsche-taycan-2021', 'vw-id4-2021', 'skoda-enyaq-2021',
  'tesla-model-s-2022', 'tesla-model3-highland-2024', 'byd-seal-2023', 'byd-han-2022',
  'ford-mustang-mache-2021', 'nissan-ariya-2022', 'toyota-bz4x-2022', 'hyundai-kona-electric-2024',
  'renault-megane-etech-2022', 'volvo-ex30-2024', 'polestar2-lrsm-2024', 'smart-1-2023',
  'kia-ev3-2024', 'kia-ev9-2024', 'xpeng-p7-2022', 'zeekr-001-2022', 'rivian-r1t-2022',
  'lucid-air-dream-2022', 'nio-et5-2023',
];

describe('factory-Cd catalogue expansion to 100+ records', () => {
  it('catalogue reaches at least 100 records across brands without duplicate ids', () => {
    const ids = [...presets.cars, ...documentedCars].map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    const total = generationBrands.reduce((s, b) => s + b.count, 0);
    expect(total).toBeGreaterThanOrEqual(100);
  });

  it('every added factory-Cd record carries a manufacturer Cd document and honest source', () => {
    for (const id of FACTORY_IDS) {
      const car = findPreset(id);
      expect(car, id).toBeTruthy();
      expect(car!.cd, id).toBeGreaterThanOrEqual(0.18);
      expect(car!.cd, id).toBeLessThanOrEqual(0.4);
      const docs = car!.documents ?? [];
      expect(docs.some((d) => d.type === 'manufacturer' && d.fields.includes('cd') && d.url.startsWith('http')), id).toBe(true);
      const params = paramsFromPreset(car!);
      expect(params.cd, id).toBe(car!.cd);
      expect(params.cdSource, id).toBe('manufacturer');
      expect(params.massKg, id).toBeGreaterThan(1000);
      expect(params.heightM, id).toBeGreaterThan(1.2);
    }
  });

  it('added models are searchable and carry correct powertrains', () => {
    expect(searchPresets('IONIQ 6')[0]?.id).toBe('hyundai-ioniq6-2023');
    expect(searchPresets('Taycan')[0]?.id).toBe('porsche-taycan-2021');
    expect(searchPresets('Zeekr 001')[0]?.id).toBe('zeekr-001-2022');
    expect(paramsFromPreset(findPreset('vw-id4-2021')!).powertrain).toBe('ev');
    expect(paramsFromPreset(findPreset('lucid-air-dream-2022')!).powertrain).toBe('ev');
  });

  it('Toyota Yaris Hybrid (HEV) is included as hybrid and Prius is not duplicated', () => {
    const yaris = findPreset('toyota-yaris-hybrid-gen3-2014-europe');
    expect(yaris).toBeTruthy();
    expect(paramsFromPreset(yaris!).powertrain).toBe('hybrid');
    const ids = [...presets.cars, ...documentedCars].map((c) => c.id);
    expect(ids.filter((id) => id.includes('prius')).length).toBe(1);
  });
});
