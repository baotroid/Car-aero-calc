import type { CarPreset } from '../api/presets';
import { BODY_TYPES } from '../core/constants';
import benchmarks from './aeroBenchmarks.json';
import type { Identity } from '../state/vehicleSelection';
import { normalizeVehicleQuery } from '../state/vehicleSelection';

export type DocumentedField = 'widthM' | 'heightM' | 'lengthM' | 'wheelbaseM' | 'massKg' | 'clearanceM' | 'powerKw' | 'frontalAreaM2' | 'cd';
export interface VehicleDocument {
  title: string;
  url: string;
  type: 'manufacturer' | 'secondary';
  fields: DocumentedField[];
}

const petrolManualHatch = {
  bodyType: 'hatchback', powertrain: 'ice', fuel: 'petrol',
  drivetrainEff: 0.92, engineEff: 0.34, evEff: 0.9,
  frontalAreaM2: null,
} as const;

const handCheckedCars: readonly CarPreset[] = [
  {
    ...petrolManualHatch,
    id: 'seat-leon-i-stella-2002-es', brand: 'SEAT', model: 'León I', year: 2002,
    trim: '1.6 16V Stella · 5d · 5MT · ES', modelAliases: ['Leon', 'Leon 1M', 'Leon Mk1'],
    widthM: 1.742, heightM: 1.439, lengthM: 4.184, wheelbaseM: 2.511, massKg: 1150, powerKw: 77, clearanceM: 0,
    cd: 0.32, cdSource: 'manufacturer', verified: true,
    documents: [{
      title: 'SEAT León, Mayo 2002 — Gama León / Características técnicas (1.6 16V Stella)',
      url: 'https://www.museoseat.com/modelos/leon-1/eslelf00.pdf',
      type: 'manufacturer', fields: ['widthM', 'heightM', 'lengthM', 'wheelbaseM', 'massKg', 'powerKw', 'cd'],
    }],
  },
  {
    ...petrolManualHatch,
    id: 'vw-golf-iv-generation-my04-au', brand: 'Volkswagen', model: 'Golf IV', year: 2004,
    trim: '1.6 Generation · 5d · 5MT · MY04 AU', modelAliases: ['Golf', 'Golf Mk4', 'Golf 4', 'Golf 1J'],
    widthM: 1.735, heightM: 1.439, lengthM: 4.149, wheelbaseM: 2.511, massKg: 1151, powerKw: 75, clearanceM: 0.12,
    cd: null, cdSource: 'estimate', verified: false,
    documents: [{
      title: 'CarsGuide — Volkswagen Golf 2004 1.6 Generation, 5 SP Manual (Australia)',
      url: 'https://www.carsguide.com.au/volkswagen/golf/price/2004/16-generation',
      type: 'secondary', fields: ['widthM', 'heightM', 'lengthM', 'wheelbaseM', 'massKg', 'powerKw', 'clearanceM'],
    }],
  },
  {
    ...petrolManualHatch,
    id: 'toyota-gr-yaris-xp210-2022-gb', brand: 'Toyota', model: 'GR Yaris', year: 2022,
    trim: '1.6 Turbo · 192 kW · UK', modelAliases: ['GR Yaris XP210', 'GR Yaris GXPA16'],
    widthM: 1.805, heightM: 1.455, lengthM: 3.995, wheelbaseM: 2.560, massKg: 1280, massRangeKg: [1280, 1305], clearanceM: .124, powerKw: 192,
    cd: .352, cdSource: 'manufacturer', verified: true,
    documents: [{ title: 'Toyota GB — GR Yaris, March 2022, Specifications',
      url: 'https://www.toyota.co.uk/content/dam/toyota/nmsc/united-kingdom/brochure-archive/gr-yaris/gr-yaris-mar-22.pdf',
      type: 'manufacturer', fields: ['cd', 'powerKw', 'massKg'] },
    { title: 'Toyota GB — Technical Specifications (kerb weight 1280–1310 kg)',
      url: 'https://media.toyota.co.uk/wp-content/uploads/sites/5/2021/03/1605890857201029MGRYarisTechSpec.pdf',
      type: 'manufacturer', fields: ['widthM', 'heightM', 'lengthM', 'wheelbaseM', 'clearanceM'] }],
  },
  {
    ...petrolManualHatch,
    id: 'vw-golf-r-mk8-my22-us', brand: 'Volkswagen', model: 'Golf R Mk8', year: 2022,
    trim: '2.0 TSI · 315 hp SAE · US · 6MT', modelAliases: ['Golf R', 'Golf R VIII'],
    widthM: 1.789, heightM: 1.465, lengthM: 4.29, wheelbaseM: 2.63, massKg: 1550, clearanceM: .12, powerKw: 234.9,
    cd: .33, cdSource: 'manufacturer', verified: true,
    documents: [{ title: 'Volkswagen of America — 2022 Golf R Technical Specifications',
      url: 'https://media.vw.com/assets/documents/original/14658-2022GolfRTechnicalSpecsFinalv2.pdf',
      type: 'manufacturer', fields: ['cd', 'powerKw', 'widthM', 'heightM', 'lengthM', 'wheelbaseM', 'massKg', 'clearanceM'] }],
  },
  {
    ...petrolManualHatch,
    id: 'toyota-prius-xw50-2016-eu', brand: 'Toyota', model: 'Prius', year: 2016,
    trim: '1.8 VVT-i Hybrid · 90 kW (system) · EU', modelAliases: ['Prius XW50', 'Prius Hybrid'],
    bodyType: 'liftback', powertrain: 'hybrid', fuel: 'petrol', engineEff: 0.36,
    widthM: 1.76, heightM: 1.47, lengthM: 4.54, wheelbaseM: 2.7, massKg: 1400, clearanceM: 0.123, powerKw: 90,
    cd: 0.24, cdSource: 'manufacturer', verified: true,
    documents: [
      { title: 'Toyota Motor Europe — Prius, February 2016 specifications (C_d 0.24, dimensions)',
        url: 'https://newsroom.toyota.eu/download/250600/toyota-prius-dpl-ge.pdf',
        type: 'manufacturer', fields: ['cd', 'widthM', 'heightM', 'lengthM', 'wheelbaseM', 'clearanceM'] },
      { title: 'Toyota GB — Prius launch pack: hybrid system output 90 kW',
        url: 'https://media.toyota.co.uk/wp-content/uploads/sites/5/pdf/Prius-Gen4-launch-pack.pdf',
        type: 'manufacturer', fields: ['powerKw'] },
      { title: 'Toyota Italia — Prius MY16 scheda tecnica (Cx 0.24, kerb weight 1400 kg)',
        url: 'https://newsroom.toyota.it/download/459722/schedatecnicapriusmy16.pdf',
        type: 'manufacturer', fields: ['massKg', 'widthM', 'heightM', 'lengthM', 'wheelbaseM', 'cd'] },
    ],
  },
];

// Sources lacking a single kerb mass still supply documented aerodynamics and nameplate power.
// Zero means the mass field is blank, not that a mass was inferred from similar vehicles.
const sourcedVariants: CarPreset[] = benchmarks.vehicles.flatMap((row): CarPreset[] => {
  if (row.id === 'vw-golf-r-mk8-2022-us' || row.cdStatus !== 'published' || row.cdScope === 'body_style' ||
    row.widthM == null || row.heightM == null || !row.docs.cd || !row.docs.geometry ||
    !Object.hasOwn(BODY_TYPES, row.bodyType) || (row.powertrain !== 'ICE' && row.powertrain !== 'BEV')) return [];
  const powertrain = row.powertrain === 'BEV' ? 'ev' : 'ice';
  const geometryFields: DocumentedField[] = ['widthM', 'heightM'];
  if (row.lengthM != null) geometryFields.push('lengthM');
  if (row.wheelbaseM != null) geometryFields.push('wheelbaseM');
  if (row.clearanceM != null) geometryFields.push('clearanceM');
  return [{
    ...petrolManualHatch,
    id: row.id, brand: row.brand, model: row.model, year: row.year,
    trim: `${row.generation} · ${row.market} · ${row.variant}`,
    modelAliases: [`${row.model} ${row.generation}`],
    bodyType: row.bodyType as CarPreset['bodyType'], powertrain, fuel: row.fuel === 'diesel' ? 'diesel' : 'petrol',
    powerKw: row.powerKw, drivetrainEff: powertrain === 'ev' ? .94 : .92,
    widthM: row.widthM, heightM: row.heightM, lengthM: row.lengthM ?? undefined, wheelbaseM: row.wheelbaseM ?? undefined,
    clearanceM: row.clearanceM ?? 0, massKg: 0,
    cd: row.cd, cdSource: 'manufacturer', verified: true,
    documents: [
      { title: row.sourceNote, url: row.docs.cd, type: 'manufacturer', fields: ['cd'] },
      { title: `${row.brand} — ${row.model} ${row.year}: dimensions`, url: row.docs.geometry, type: 'manufacturer', fields: geometryFields },
      { title: `${row.brand} — ${row.model} ${row.year}: powertrain`, url: 'powertrain' in row.docs && row.docs.powertrain ? row.docs.powertrain : row.docs.cd, type: 'manufacturer', fields: ['powerKw'] },
    ],
  }];
});

export const documentedCars: readonly CarPreset[] = [...handCheckedCars, ...sourcedVariants];

interface GenerationPhoto {
  brand: string;
  model: string;
  generation: string;
  aliases: string[];
  url: string;
  sourceUrl: string;
  credit: string;
  license: 'CC BY-SA 4.0' | 'CC0 1.0';
  /** Explicitly supported model years; a transition year with no generation is not inferred. */
  modelYears: number[];
  /** If the exact model year of the pictured example is known. */
  picturedYear?: number;
}

const photos: GenerationPhoto[] = [
  {
    brand: 'Volkswagen', model: 'Golf', generation: 'Volkswagen Golf IV 1.6 Comfortline',
    aliases: ['Golf IV', 'Golf Mk4', 'Golf 4', 'Golf 1J'], modelYears: [2004], picturedYear: 2004,
    url: 'https://upload.wikimedia.org/wikipedia/commons/e/e7/Volkswagen_Golf_1.6_Comfortline_2004.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Volkswagen_Golf_1.6_Comfortline_2004.jpg',
    credit: 'RL GNZLZ · Wikimedia Commons', license: 'CC BY-SA 4.0',
  },
  {
    brand: 'SEAT', model: 'León', generation: 'SEAT León I 1.6 16V Stella',
    aliases: ['Leon I', 'Leon Mk1', 'Leon 1M'], modelYears: [2002],
    url: 'https://upload.wikimedia.org/wikipedia/commons/1/1f/Seat_Leon_1%2C6_16V_Stella.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Seat_Leon_1,6_16V_Stella.jpg',
    credit: 'Bene Riobó · Wikimedia Commons', license: 'CC BY-SA 4.0',
  },
  {
    brand: 'Toyota', model: 'Camry', generation: 'Toyota Camry XV70 S-Edition',
    aliases: ['Camry XV70'], modelYears: [2020], picturedYear: 2020,
    url: 'https://upload.wikimedia.org/wikipedia/commons/7/76/2020_Toyota_Camry_S-Edition_front.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:2020_Toyota_Camry_S-Edition_front.jpg',
    credit: 'Throwawayacc222 · Wikimedia Commons', license: 'CC0 1.0',
  },
];

export function matchGenerationPhoto(identity: Identity): GenerationPhoto | undefined {
  const brand = normalizeVehicleQuery(identity.brand);
  const model = normalizeVehicleQuery(identity.model);
  const candidates = photos.filter((photo) => {
    if (brand !== normalizeVehicleQuery(photo.brand)) return false;
    if (identity.year != null && !photo.modelYears.includes(identity.year)) return false;
    const explicit = photo.aliases.some((alias) => model === normalizeVehicleQuery(alias));
    const byYear = identity.year != null && model === normalizeVehicleQuery(photo.model);
    return explicit || byYear;
  });
  return candidates.length === 1 ? candidates[0] : undefined;
}

export function matchingDocumentedCars(identity: Identity): CarPreset[] {
  if (!identity.year || !identity.brand.trim() || !identity.model.trim()) return [];
  const model = normalizeVehicleQuery(identity.model);
  return documentedCars.filter((car) =>
    identity.year === car.year && normalizeVehicleQuery(identity.brand) === normalizeVehicleQuery(car.brand) &&
    [car.model, ...(car.modelAliases ?? [])].some((alias) => normalizeVehicleQuery(alias) === model),
  );
}
