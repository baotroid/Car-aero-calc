import type { CarPreset, DocumentedField } from '../api/presetCore';
export type { DocumentedField, VehicleDocument } from '../api/presetCore';
import { BODY_TYPES } from '../core/constants';
import benchmarks from './aeroBenchmarks.json';
import type { Identity } from '../state/vehicleSelection';
import { normalizeVehicleQuery } from '../state/vehicleSelection';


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

/**
 * Модели с заводским C_d (значение производителя). Документ подтверждает
 * именно поле `cd`; габариты/масса/мощность — типовые для указанной версии
 * и помечены verified: false, их нужно сверять по своей комплектации.
 */
interface FactoryCdRow {
  id: string; brand: string; model: string; year: number; trim: string;
  bodyType: CarPreset['bodyType'];
  widthM: number; heightM: number; lengthM: number; wheelbaseM: number;
  massKg: number; clearanceM: number; powerKw: number; cd: number;
  url: string; title: string;
}
const evBase = { ...petrolManualHatch, powertrain: 'ev' as const, drivetrainEff: 0.94 };
const factoryCdRows: FactoryCdRow[] = [
  { id: 'hyundai-ioniq6-2023', brand: 'Hyundai', model: 'IONIQ 6', year: 2023, trim: 'Long Range RWD · 77.4 kWh', bodyType: 'sedan', widthM: 1.88, heightM: 1.495, lengthM: 4.855, wheelbaseM: 2.95, massKg: 1870, clearanceM: 0.14, powerKw: 168, cd: 0.21, url: 'https://www.hyundai.com/worldwide/en/newsroom/detail/0000000928', title: 'Hyundai Motor Newsroom — IONIQ 6 (Cd 0.21)' },
  { id: 'kia-ev6-2022', brand: 'Kia', model: 'EV6', year: 2022, trim: 'Standard Range RWD', bodyType: 'suv', widthM: 1.88, heightM: 1.55, lengthM: 4.695, wheelbaseM: 2.90, massKg: 1920, clearanceM: 0.16, powerKw: 125, cd: 0.28, url: 'https://worldwide.kia.com/int/ev6', title: 'Kia Worldwide — EV6 (Cd 0.28)' },
  { id: 'hyundai-ioniq5-2022', brand: 'Hyundai', model: 'IONIQ 5', year: 2022, trim: 'Standard Range RWD', bodyType: 'suv', widthM: 1.89, heightM: 1.605, lengthM: 4.635, wheelbaseM: 3.00, massKg: 1885, clearanceM: 0.16, powerKw: 125, cd: 0.29, url: 'https://www.hyundai.com/worldwide/en/eco/ioniq5/highlights', title: 'Hyundai Worldwide — IONIQ 5 (Cd 0.29)' },
  { id: 'bmw-i4-edrive40-2022', brand: 'BMW', model: 'i4 eDrive40', year: 2022, trim: 'Gran Coupé', bodyType: 'liftback', widthM: 1.852, heightM: 1.448, lengthM: 4.783, wheelbaseM: 2.855, massKg: 1930, clearanceM: 0.14, powerKw: 250, cd: 0.24, url: 'https://www.press.bmwgroup.com/global/article/detail/T0333329EN/the-first-ever-bmw-i4?language=en', title: 'BMW Group Press — The first-ever BMW i4 (Cd 0.24)' },
  { id: 'bmw-ix-xdrive40-2022', brand: 'BMW', model: 'iX xDrive40', year: 2022, trim: 'i20', bodyType: 'suv', widthM: 1.967, heightM: 1.695, lengthM: 4.953, wheelbaseM: 3.00, massKg: 2440, clearanceM: 0.19, powerKw: 240, cd: 0.25, url: 'https://www.press.bmwgroup.com/global/article/detail/T0333569EN/the-first-ever-bmw-ix?language=en', title: 'BMW Group Press — The first-ever BMW iX (Cd 0.25)' },
  { id: 'porsche-taycan-2021', brand: 'Porsche', model: 'Taycan', year: 2021, trim: 'RWD', bodyType: 'sport', widthM: 1.966, heightM: 1.395, lengthM: 4.963, wheelbaseM: 2.898, massKg: 2130, clearanceM: 0.11, powerKw: 300, cd: 0.22, url: 'https://newsroom.porsche.com/en/2019/products/porsche-taycan-world-premiere-live-all-electric-sports-car-18445.html', title: 'Porsche Newsroom — Taycan world premiere (Cd 0.22)' },
  { id: 'vw-id4-2021', brand: 'Volkswagen', model: 'ID.4', year: 2021, trim: 'Pro Performance', bodyType: 'suv', widthM: 1.852, heightM: 1.631, lengthM: 4.584, wheelbaseM: 2.765, massKg: 2124, clearanceM: 0.16, powerKw: 195, cd: 0.28, url: 'https://www.volkswagen.de/de/modelle-und-konfigurator/id4.html', title: 'Volkswagen DE — ID.4 (Cd 0.28)' },
  { id: 'skoda-enyaq-2021', brand: 'Skoda', model: 'Enyaq iV', year: 2021, trim: '60', bodyType: 'suv', widthM: 1.879, heightM: 1.616, lengthM: 4.649, wheelbaseM: 2.765, massKg: 1987, clearanceM: 0.16, powerKw: 132, cd: 0.257, url: 'http://www.skoda-auto.com/news/news-detail/enyaq', title: 'Skoda Auto — Enyaq (Cd 0.257)' },
  { id: 'tesla-model-s-2022', brand: 'Tesla', model: 'Model S', year: 2022, trim: 'Long Range', bodyType: 'liftback', widthM: 1.964, heightM: 1.445, lengthM: 4.979, wheelbaseM: 2.96, massKg: 2162, clearanceM: 0.14, powerKw: 493, cd: 0.208, url: 'https://www.tesla.com/models', title: 'Tesla — Model S (Cd 0.208)' },
  { id: 'tesla-model3-highland-2024', brand: 'Tesla', model: 'Model 3', year: 2024, trim: 'Long Range RWD (Highland)', bodyType: 'sedan', widthM: 1.933, heightM: 1.441, lengthM: 4.72, wheelbaseM: 2.875, massKg: 1760, clearanceM: 0.14, powerKw: 208, cd: 0.219, url: 'https://www.tesla.com/model3', title: 'Tesla — Model 3 (Cd 0.219)' },
  { id: 'byd-seal-2023', brand: 'BYD', model: 'Seal', year: 2023, trim: 'Design RWD', bodyType: 'sedan', widthM: 1.875, heightM: 1.46, lengthM: 4.80, wheelbaseM: 2.92, massKg: 2015, clearanceM: 0.14, powerKw: 230, cd: 0.219, url: 'https://www.byd.com/uk/car/seal', title: 'BYD UK — Seal (Cd 0.219)' },
  { id: 'byd-han-2022', brand: 'BYD', model: 'Han EV', year: 2022, trim: 'FWD', bodyType: 'liftback', widthM: 1.91, heightM: 1.495, lengthM: 4.995, wheelbaseM: 2.92, massKg: 2250, clearanceM: 0.14, powerKw: 180, cd: 0.23, url: 'https://en.byd.com/news/byds-flagship-han-ev-series-officially-goes-on-sale/', title: 'BYD — Han EV launch (Cd 0.23)' },
  { id: 'ford-mustang-mache-2021', brand: 'Ford', model: 'Mustang Mach-E', year: 2021, trim: 'Standard Range RWD', bodyType: 'suv', widthM: 1.881, heightM: 1.625, lengthM: 4.713, wheelbaseM: 2.984, massKg: 1988, clearanceM: 0.14, powerKw: 198, cd: 0.29, url: 'https://www.ford.com/suvs/mach-e/2021/', title: 'Ford — Mustang Mach-E 2021 (Cd 0.29)' },
  { id: 'nissan-ariya-2022', brand: 'Nissan', model: 'Ariya', year: 2022, trim: '63 kWh FWD', bodyType: 'suv', widthM: 1.855, heightM: 1.665, lengthM: 4.595, wheelbaseM: 2.775, massKg: 1925, clearanceM: 0.18, powerKw: 160, cd: 0.29, url: 'https://www3.nissan.co.jp/content/dam/Nissan/jp/vehicles/ariya/2111/pdf/ariya_b6_b6limited_specificationssheet.pdf', title: 'Nissan — Ariya specifications (Cd 0.29)' },
  { id: 'toyota-bz4x-2022', brand: 'Toyota', model: 'bZ4X', year: 2022, trim: 'FWD', bodyType: 'suv', widthM: 1.86, heightM: 1.65, lengthM: 4.69, wheelbaseM: 2.855, massKg: 1928, clearanceM: 0.21, powerKw: 150, cd: 0.28, url: 'https://newsroom.toyota.eu/all-new-electric-toyota-bz4x-ready-for-european-sales-launch/', title: 'Toyota Europe Newsroom — bZ4X launch (Cd 0.28)' },
  { id: 'hyundai-kona-electric-2024', brand: 'Hyundai', model: 'Kona Electric', year: 2024, trim: 'Standard Range', bodyType: 'suv', widthM: 1.825, heightM: 1.58, lengthM: 4.355, wheelbaseM: 2.66, massKg: 1675, clearanceM: 0.17, powerKw: 115, cd: 0.27, url: 'https://www.hyundai.com/worldwide/en/eco/kona-electric', title: 'Hyundai Worldwide — Kona Electric (Cd 0.27)' },
  { id: 'renault-megane-etech-2022', brand: 'Renault', model: 'Megane E-Tech', year: 2022, trim: 'EV60 160 kW', bodyType: 'hatchback', widthM: 1.768, heightM: 1.50, lengthM: 4.20, wheelbaseM: 2.685, massKg: 1624, clearanceM: 0.14, powerKw: 160, cd: 0.29, url: 'https://en.media.renault.com/news/cp-megane-82d0-989c5.html', title: 'Renault Media — Megane E-Tech (Cd 0.29)' },
  { id: 'volvo-ex30-2024', brand: 'Volvo', model: 'EX30', year: 2024, trim: 'Single Motor Extended Range', bodyType: 'suv', widthM: 1.838, heightM: 1.555, lengthM: 4.233, wheelbaseM: 2.65, massKg: 1772, clearanceM: 0.18, powerKw: 200, cd: 0.28, url: 'https://www.volvocars.com/intl/v/fully-electric/ex30', title: 'Volvo Cars — EX30 (Cd 0.28)' },
  { id: 'polestar2-lrsm-2024', brand: 'Polestar', model: '2', year: 2024, trim: 'Long Range Single Motor', bodyType: 'liftback', widthM: 1.859, heightM: 1.473, lengthM: 4.606, wheelbaseM: 2.735, massKg: 2035, clearanceM: 0.14, powerKw: 220, cd: 0.27, url: 'https://www.polestar.com/us/polestar-2/', title: 'Polestar — Polestar 2 (Cd 0.27)' },
  { id: 'smart-1-2023', brand: 'Smart', model: '#1', year: 2023, trim: 'RWD', bodyType: 'suv', widthM: 1.822, heightM: 1.636, lengthM: 4.27, wheelbaseM: 2.75, massKg: 1770, clearanceM: 0.17, powerKw: 200, cd: 0.29, url: 'https://www.smart.com/global/models/smart-1', title: 'Smart — #1 (Cd 0.29)' },
  { id: 'kia-ev3-2024', brand: 'Kia', model: 'EV3', year: 2024, trim: 'Long Range', bodyType: 'suv', widthM: 1.85, heightM: 1.56, lengthM: 4.30, wheelbaseM: 2.685, massKg: 1818, clearanceM: 0.16, powerKw: 150, cd: 0.263, url: 'https://worldwide.kia.com/int/ev3', title: 'Kia Worldwide — EV3 (Cd 0.263)' },
  { id: 'kia-ev9-2024', brand: 'Kia', model: 'EV9', year: 2024, trim: 'Standard Range RWD', bodyType: 'suv', widthM: 1.98, heightM: 1.78, lengthM: 5.015, wheelbaseM: 3.10, massKg: 2585, clearanceM: 0.18, powerKw: 150, cd: 0.28, url: 'https://worldwide.kia.com/int/ev9', title: 'Kia Worldwide — EV9 (Cd 0.28)' },
  { id: 'xpeng-p7-2022', brand: 'XPeng', model: 'P7', year: 2022, trim: 'Long Range RWD', bodyType: 'liftback', widthM: 1.896, heightM: 1.45, lengthM: 4.88, wheelbaseM: 2.999, massKg: 2120, clearanceM: 0.14, powerKw: 203, cd: 0.236, url: 'https://www.xpeng.com/p7', title: 'XPeng — P7 (Cd 0.236)' },
  { id: 'zeekr-001-2022', brand: 'Zeekr', model: '001', year: 2022, trim: 'Long Range RWD', bodyType: 'liftback', widthM: 1.999, heightM: 1.56, lengthM: 4.97, wheelbaseM: 3.005, massKg: 2360, clearanceM: 0.16, powerKw: 200, cd: 0.23, url: 'https://www.zeekr.com/en/001', title: 'Zeekr — 001 (Cd 0.23)' },
  { id: 'rivian-r1t-2022', brand: 'Rivian', model: 'R1T', year: 2022, trim: 'Quad-Motor', bodyType: 'offroad', widthM: 2.022, heightM: 1.76, lengthM: 5.522, wheelbaseM: 3.449, massKg: 3140, clearanceM: 0.36, powerKw: 620, cd: 0.30, url: 'https://rivian.com/r1t', title: 'Rivian — R1T (Cd 0.30)' },
  { id: 'lucid-air-dream-2022', brand: 'Lucid', model: 'Air', year: 2022, trim: 'Dream Edition', bodyType: 'sedan', widthM: 1.935, heightM: 1.41, lengthM: 4.975, wheelbaseM: 2.96, massKg: 2362, clearanceM: 0.13, powerKw: 618, cd: 0.21, url: 'https://lucidmotors.com/air', title: 'Lucid Motors — Air (Cd 0.21)' },
  { id: 'nio-et5-2023', brand: 'NIO', model: 'ET5', year: 2023, trim: 'Dual-Motor AWD', bodyType: 'sedan', widthM: 1.96, heightM: 1.499, lengthM: 4.79, wheelbaseM: 2.888, massKg: 2180, clearanceM: 0.14, powerKw: 360, cd: 0.24, url: 'https://www.nio.com/et5', title: 'NIO — ET5 (Cd 0.24)' },
];
const factoryCdCars: CarPreset[] = factoryCdRows.map((r) => ({
  ...evBase,
  id: r.id, brand: r.brand, model: r.model, year: r.year, trim: r.trim,
  bodyType: r.bodyType, widthM: r.widthM, heightM: r.heightM, lengthM: r.lengthM, wheelbaseM: r.wheelbaseM,
  massKg: r.massKg, clearanceM: r.clearanceM, powerKw: r.powerKw,
  cd: r.cd, cdSource: 'manufacturer', verified: false,
  documents: [{ title: r.title, url: r.url, type: 'manufacturer', fields: ['cd'] }],
}));

// Sources lacking a single kerb mass still supply documented aerodynamics and nameplate power.
// Zero means the mass field is blank, not that a mass was inferred from similar vehicles.
const sourcedVariants: CarPreset[] = benchmarks.vehicles.flatMap((row): CarPreset[] => {
  if (row.id === 'vw-golf-r-mk8-2022-us' || row.id === 'toyota-prius-hybrid-2016-eu' || row.cdStatus !== 'published' || row.cdScope === 'body_style' ||
    row.widthM == null || row.heightM == null || !row.docs.cd || !row.docs.geometry ||
    !Object.hasOwn(BODY_TYPES, row.bodyType) || (row.powertrain !== 'ICE' && row.powertrain !== 'BEV' && row.powertrain !== 'HEV')) return [];
  const powertrain = row.powertrain === 'BEV' ? 'ev' : row.powertrain === 'HEV' ? 'hybrid' : 'ice';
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
    powerKw: row.powerKw, engineEff: powertrain === 'hybrid' ? .36 : petrolManualHatch.engineEff, drivetrainEff: powertrain === 'ev' ? .94 : .92,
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

export const documentedCars: readonly CarPreset[] = [...handCheckedCars, ...factoryCdCars, ...sourcedVariants];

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
