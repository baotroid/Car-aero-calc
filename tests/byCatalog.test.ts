import { describe, expect, it } from 'vitest';
import { findPreset, paramsFromPreset, searchPresets } from '../src/api/presets';

describe('Belarus-popular catalogue expansion (Geely/BYD/Leapmotor/Dongfeng et al.)', () => {
  it('finds the requested brands and models by search', () => {
    for (const q of ['Geely Coolray', 'Geely Atlas', 'Geely Emgrand', 'Geely Monjaro', 'BYD Atto 3', 'Leapmotor C10', 'Dongfeng AX7', 'Chevrolet Cobalt', 'Peugeot 3008', 'Citroen C5 Aircross', 'Renault Arkana', 'Alfa Romeo Stelvio', 'Opel Astra', 'BMW X3']) {
      expect(searchPresets(q).length, q).toBeGreaterThan(0);
    }
    expect(searchPresets('Geely')[0].brand).toBe('Geely');
  });

  it('all added generation records are within 25 years (2001+) and do not claim a factory Cd', () => {
    for (const id of ['geely-coolray-sx11-2021', 'geely-monjaro-kx11-2023', 'byd-atto3-2023', 'leapmotor-c11-2023', 'dongfeng-ax7-2020', 'opel-vectra-c-2004']) {
      const car = findPreset(id)!;
      expect(car, id).toBeTruthy();
      expect(car.year).toBeGreaterThanOrEqual(2001);
      expect(car.cd).toBeNull();
      const params = paramsFromPreset(car);
      expect(params.cd).toBeNull();
      expect(params.cdSource).toBe('estimate');
      expect(params.widthM).toBe(car.widthM);
    }
  });

  it('top-20 Belarus passenger cars (screenshot table) are all present in the catalogue', () => {
    for (const id of ['kia-rio-fb-2020', 'vw-polo-liftback-2021', 'lada-largus-2021', 'lada-niva-legend-2021', 'kia-seltos-sub-2020', 'hyundai-accent-2019', 'renault-logan-stepway-2021', 'nissan-xtrail-t32-2019', 'nissan-terrano-2016', 'lada-niva-travel-2021', 'vw-touareg-cr-2021']) {
      expect(findPreset(id), id).toBeTruthy();
    }
    expect(searchPresets('Kia Seltos')[0]?.id).toBe('kia-seltos-sub-2020');
    expect(searchPresets('Touareg')[0]?.id).toBe('vw-touareg-cr-2021');
  });

  it('US top-40 list (part I, 2022) models are searchable', () => {
    for (const q of ['Jeep Wrangler', 'Santa Fe', 'Lincoln MKZ', 'Nissan Rogue', 'Ford Mustang', 'Mercedes GLS', 'Jaguar F-Pace', 'Mini Cooper', 'Mercedes CLA', 'Outlander', 'Honda CR-V', 'Ford EcoSport', 'Dodge Journey', 'Buick Encore', 'Jeep Cherokee', 'BMW 330i', 'Honda Civic', 'GMC Terrain', 'Chevrolet Cruze', 'Audi Q5', 'Volkswagen Jetta', 'Ford Fusion', 'Chevrolet Equinox', 'Chevrolet Malibu']) {
      expect(searchPresets(q, 8).length, q).toBeGreaterThan(0);
    }
  });

  it('Belarus market list (Belgee/Voyah/Haval/Jetour etc.) models are searchable with right powertrains', () => {
    for (const q of ['Belgee X50', 'Belgee S50', 'Belgee X70', 'Voyah Free', 'Dongfeng Shine GS', 'Haval Jolion', 'Geely EX5', 'Geely Binyue Cool', 'Geely Okavango', 'Deepal S07', 'BYD Yuan Up', 'Li Auto L6', 'X-Trail e-Power', 'Dongfeng Mage', 'Bestune T77', 'Jetour Dashing', 'Volkswagen Polo']) {
      expect(searchPresets(q, 8).length, q).toBeGreaterThan(0);
    }
    expect(paramsFromPreset(findPreset('belgee-x50-2024')!).powertrain).toBe('ice');
    expect(paramsFromPreset(findPreset('voyah-free-2023')!).powertrain).toBe('ev');
    expect(paramsFromPreset(findPreset('geely-ex5-2024')!).powertrain).toBe('ev');
    expect(paramsFromPreset(findPreset('li-auto-l6-2024')!).powertrain).toBe('hybrid');
    expect(paramsFromPreset(findPreset('nissan-xtrail-epower-2023')!).powertrain).toBe('hybrid');
  });

  it('List50.docx models missing from the catalogue were added', () => {
    for (const q of ['Geely Preface', 'Haval F7', 'Haval Dargo', 'Geely EX2', 'Belgee X80', 'BYD Seagull', 'Dongfeng Box', 'Li Auto L7', 'Zeekr 7X', 'Ford Edge', 'Ford Escape', 'Peugeot 5008', 'Renault Megane', 'Renault Talisman', 'Toyota Corolla']) {
      expect(searchPresets(q, 8).length, q).toBeGreaterThan(0);
    }
    expect(paramsFromPreset(findPreset('belgee-x80-phev-2025')!).powertrain).toBe('hybrid');
    expect(paramsFromPreset(findPreset('geely-ex2-2025')!).powertrain).toBe('ev');
    expect(paramsFromPreset(findPreset('byd-seagull-2024')!).powertrain).toBe('ev');
    expect(paramsFromPreset(findPreset('zeekr-7x-2024')!).powertrain).toBe('ev');
  });

  it('Chinese NEV brands carry their powertrains', () => {
    expect(paramsFromPreset(findPreset('byd-atto3-2023')!).powertrain).toBe('ev');
    expect(paramsFromPreset(findPreset('byd-song-plus-dmi-2023')!).powertrain).toBe('hybrid');
    expect(paramsFromPreset(findPreset('leapmotor-t03-2021')!).powertrain).toBe('ev');
    expect(paramsFromPreset(findPreset('geely-coolray-sx11-2021')!).powertrain).toBe('ice');
  });
});
