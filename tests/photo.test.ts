import { describe, expect, it } from 'vitest';
import { matchGenerationPhoto } from '../src/data/vehicleEvidence';

describe('reviewed vehicle images', () => {
  it('only shows Golf IV for the supported model year and never falls back to Golf I', () => {
    const golf = { brand: 'Volkswagen', model: 'Golf', year: 2004 };
    const photo = matchGenerationPhoto(golf);
    expect(photo).toMatchObject({ picturedYear: 2004, generation: 'Volkswagen Golf IV 1.6 Comfortline', license: 'CC BY-SA 4.0' });
    expect(photo?.sourceUrl).toContain('Volkswagen_Golf_1.6_Comfortline_2004');
    expect(new URL(photo!.url).hostname).toBe('upload.wikimedia.org');
    expect(matchGenerationPhoto({ brand: 'VW', model: 'Golf Mk4', year: 2004 })).toBe(photo);
    expect(matchGenerationPhoto({ brand: 'Фольксваген', model: 'Гольф', year: 2004 })).toBe(photo);
    expect(matchGenerationPhoto({ ...golf, model: 'Golf V' })).toBeUndefined();
    expect(matchGenerationPhoto({ ...golf, year: null })).toBeUndefined();
    expect(matchGenerationPhoto({ ...golf, year: 1978 })).toBeUndefined();
  });

  it('does not present the photo of a León I as a verified 2002 example', () => {
    const photo = matchGenerationPhoto({ brand: 'Seat', model: 'Leon', year: 2002 });
    expect(photo?.generation).toContain('León I');
    expect(photo?.picturedYear).toBeUndefined();
    expect(matchGenerationPhoto({ brand: 'SEAT', model: 'León II', year: 2002 })).toBeUndefined();
    expect(matchGenerationPhoto({ brand: 'SEAT', model: 'León', year: 2015 })).toBeUndefined();
  });

  it('has a separate identity and attribution for the Camry example', () => {
    const photo = matchGenerationPhoto({ brand: 'Toyota', model: 'Camry XV70', year: 2020 });
    expect(photo).toMatchObject({ picturedYear: 2020, license: 'CC0 1.0' });
    expect(photo?.sourceUrl).toContain('Camry_S-Edition');
    expect(matchGenerationPhoto({ brand: 'Toyota', model: 'Camry XV50', year: 2020 })).toBeUndefined();
  });
});
