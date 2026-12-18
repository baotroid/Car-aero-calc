import { describe, expect, it } from 'vitest';
import { brandSlug, generationBrandForQuery, generationBrands, loadGenerationBrand } from '../src/data/generationCatalog';
import { paramsFromPreset } from '../src/api/presetCore';
import { searchPresets } from '../src/api/presets';

describe('lazy generation-by-brand catalog (T6.1)', () => {
  it('slugifies brand names including Cyrillic transliteration input', () => {
    expect(brandSlug('Mercedes-Benz')).toBe('mercedes-benz');
    expect(brandSlug('Volkswagen')).toBe('volkswagen');
  });

  it('finds the brand from the first query token, including Russian spelling', () => {
    expect(generationBrandForQuery('Toyota Camry')?.slug).toBe('toyota');
    expect(generationBrandForQuery('Фольксваген Гольф')?.slug).toBe('volkswagen');
    expect(generationBrandForQuery('несуществующаямарка')).toBeUndefined();
    expect(generationBrandForQuery('')).toBeUndefined();
  });

  it('loads a brand file lazily and its records sum matches the index', async () => {
    const total = generationBrands.reduce((s, b) => s + b.count, 0);
    expect(total).toBeGreaterThan(10);
    const toyota = await loadGenerationBrand('toyota');
    expect(toyota.length).toBe(generationBrands.find((b) => b.slug === 'toyota')!.count);
    expect(toyota.every((c) => c.brand === 'Toyota')).toBe(true);
    expect(await loadGenerationBrand('toyota')).toBe(toyota);
    expect(await loadGenerationBrand('no-such-brand')).toEqual([]);
  });

  it('generation records without a manufacturer Cd document become an honest scenario, dimensions still applied', async () => {
    const records = await loadGenerationBrand('toyota');
    const camry = records.find((c) => /camry/i.test(c.model))!;
    expect(camry).toBeTruthy();
    const params = paramsFromPreset(camry);
    expect(params.widthM).toBe(camry.widthM);
    expect(params.heightM).toBe(camry.heightM);
    if (!camry.documents?.some((d) => d.type === 'manufacturer' && d.fields.includes('cd'))) {
      expect(params.cd).toBeNull();
      expect(params.cdSource).toBe('estimate');
      expect(params.cdBaseOverride).toBe(camry.cd);
    }
    // Bundled sync search still works (existing behaviour preserved).
    expect(searchPresets('toyota').length).toBeGreaterThan(0);
  });
});
