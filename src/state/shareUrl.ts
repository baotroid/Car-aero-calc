import { BODY_TYPES, type BodyTypeId } from '../core/constants';
import { defaultParams } from '../core/vehicle';
import type { VehicleParams } from '../core/types';
import { sanitizeGeometry } from '../core/geometryCd';

/**
 * Параметры, которые переносятся ссылкой «Поделиться» (без фото и прочего мусора).
 *
 * v1 (legacy, только чтение): JSON с длинными ключами, все числовые поля обязательны.
 * v2 (чтение): короткие ключи, enum-значения словами, геометрия — объектом.
 * v3 (запись): то же самое, но enum-значения — индексы, геометрия — короткая
 * строка «L,wb,ws,rs,p». Ссылка получается максимально короткой: такой токен
 * не разрывается в мессенджерах и QR-код остаётся сканируемым.
 */
const NUMERIC_KEYS = [
  'widthM',
  'heightM',
  'massKg',
  'clearanceM',
  'rollingResistance',
  'drivetrainEff',
  'engineEff',
  'evEff',
  'availablePowerKw',
  'speedKmh',
  'slopeDeg',
  'airTempC',
  'airPressureKPa',
] as const;

const BOOLEAN_KEYS = ['roofBox', 'roofRack', 'openWindows', 'aeroKit', 'undertray', 'useStandardAir'] as const;

const OPTIONAL_NUMERIC = ['cd', 'cdOverride', 'frontalAreaM2', 'cdBaseOverride'] as const;

const NUMERIC_V2: ReadonlyArray<readonly [typeof NUMERIC_KEYS[number], string]> = [
  ['widthM', 'w'], ['heightM', 'h'], ['massKg', 'ms'], ['clearanceM', 'cl'],
  ['rollingResistance', 'rr'], ['drivetrainEff', 'de'], ['engineEff', 'ee'], ['evEff', 'ev'],
  ['availablePowerKw', 'ap'], ['speedKmh', 'sp'], ['slopeDeg', 'sl'], ['airTempC', 'at'],
  ['airPressureKPa', 'pr'],
];

type ShareToken = Record<string, unknown>;

const BODY_IDS = Object.keys(BODY_TYPES) as BodyTypeId[];
const AREA_MODES = ['auto', 'manual', 'photo'] as const;
const POWERTRAINS = ['ice', 'ev', 'hybrid'] as const;
const FUELS = ['petrol', 'diesel', 'lpg'] as const;

/** Геометрия в строку: длина, база, углы и источник углов (m/p). */
function encodeGeometry(g: NonNullable<VehicleParams['geometry']>): string {
  const parts = [
    g.lengthM != null ? String(round3(g.lengthM)) : '',
    g.wheelbaseM != null ? String(round3(g.wheelbaseM)) : '',
    g.windscreenDeg != null ? String(round3(g.windscreenDeg)) : '',
    g.rearSlopeDeg != null ? String(round3(g.rearSlopeDeg)) : '',
    g.anglesSource ? g.anglesSource[0] : '',
  ];
  while (parts.length > 0 && parts[parts.length - 1] === '') parts.pop();
  return parts.join(',');
}

function decodeGeometryString(raw: unknown): VehicleParams['geometry'] {
  if (typeof raw !== 'string' || raw === '') return undefined;
  const parts = raw.split(',');
  const num = (i: number): number | undefined => {
    const v = parts[i];
    if (!v) return undefined;
    const x = Number(v);
    return Number.isFinite(x) ? x : undefined;
  };
  const source = parts[4] === 'p' ? 'photo' : parts[4] === 'm' ? 'manual' : undefined;
  return sanitizeGeometry({
    lengthM: num(0), wheelbaseM: num(1), windscreenDeg: num(2), rearSlopeDeg: num(3), anglesSource: source,
  });
}

function boolMask(params: VehicleParams): number {
  return BOOLEAN_KEYS.reduce((mask, key, i) => mask | (params[key] ? 1 << i : 0), 0);
}

/** Округление для ссылки: дробные хвосты фото-замеров (1.5871217712177121)
 * раздувают токен и QR без пользы; точности 3 знака более чем достаточно. */
const round3 = (value: number): number => (Number.isFinite(value) ? Math.round(value * 1000) / 1000 : value);

export function encodeShareParams(params: VehicleParams): string {
  const defaults = defaultParams();
  const compact: ShareToken = { v: 3 };
  if (params.brand) compact.b = params.brand;
  if (params.model) compact.m = params.model;
  if (params.year != null) compact.y = params.year;
  if (params.trim) compact.tr = params.trim;
  if (params.tireSize) compact.ts = params.tireSize;
  if (params.bodyType !== defaults.bodyType) compact.bt = BODY_IDS.indexOf(params.bodyType);
  if (params.areaMode !== defaults.areaMode) compact.am = AREA_MODES.indexOf(params.areaMode);
  if (params.powertrain !== defaults.powertrain) compact.pt = POWERTRAINS.indexOf(params.powertrain);
  if (params.fuel !== defaults.fuel) compact.f = FUELS.indexOf(params.fuel);
  const geometry = sanitizeGeometry(params.geometry);
  if (geometry) compact.g = encodeGeometry(geometry);
  if (params.ratedPowerKw) compact.rp = round3(params.ratedPowerKw);
  if (params.areaMode === 'photo') compact.pm = params.photoAreaMethod === 'box' ? 1 : 0;
  for (const [key, short] of NUMERIC_V2) {
    if (params[key] !== defaults[key]) compact[short] = round3(params[key]);
  }
  const mask = boolMask(params);
  if (mask !== boolMask(defaults)) compact.bm = mask;
  if (params.cd != null) compact.cd = round3(params.cd);
  if (params.cdOverride != null) compact.co = round3(params.cdOverride);
  if (params.frontalAreaM2 != null) compact.fa = round3(params.frontalAreaM2);
  if (params.cdBaseOverride != null) compact.cb = round3(params.cdBaseOverride);
  return toBase64Url(JSON.stringify(compact));
}

export function decodeShareParams(token: string): VehicleParams | null {
  try {
    const raw = fromBase64Url(token);
    if (!raw) return null;
    const data = JSON.parse(raw) as ShareToken;
    if (data.v === 3) return decodeV3(data);
    if (data.v === 2) return decodeV2(data);
    if (data.v !== 1) return null;
    return decodeV1(data);
  } catch {
    return null;
  }
}

function decodeV3(data: ShareToken): VehicleParams | null {
  const params = defaultParams();
  if (typeof data.b === 'string') params.brand = clampText(data.b, 60);
  if (typeof data.m === 'string') params.model = clampText(data.m, 80);
  if (typeof data.tr === 'string') params.trim = clampText(data.tr, 100);
  if (typeof data.ts === 'string') params.tireSize = clampText(data.ts, 20);
  if (typeof data.y === 'number' && Number.isFinite(data.y)) params.year = Math.round(data.y);
  if (data.bt !== undefined) {
    if (typeof data.bt !== 'number' || !BODY_IDS[data.bt]) return null;
    params.bodyType = BODY_IDS[data.bt];
  }
  if (data.am !== undefined) {
    if (typeof data.am !== 'number' || !AREA_MODES[data.am]) return null;
    params.areaMode = AREA_MODES[data.am];
  }
  if (data.pt !== undefined) {
    if (typeof data.pt !== 'number' || !POWERTRAINS[data.pt]) return null;
    params.powertrain = POWERTRAINS[data.pt];
  }
  if (data.f !== undefined) {
    if (typeof data.f !== 'number' || !FUELS[data.f]) return null;
    params.fuel = FUELS[data.f];
  }
  params.geometry = decodeGeometryString(data.g);
  if (typeof data.rp === 'number' && data.rp >= 1 && data.rp <= 3000) params.ratedPowerKw = data.rp;
  if (params.areaMode === 'photo' && typeof data.pm === 'number') params.photoAreaMethod = data.pm === 1 ? 'box' : 'outline';
  for (const [key, short] of NUMERIC_V2) {
    const value = data[short];
    if (value === undefined) continue;
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    params[key] = value;
  }
  if (typeof data.bm === 'number' && Number.isFinite(data.bm)) {
    BOOLEAN_KEYS.forEach((key, i) => { params[key] = (data.bm as number) & (1 << i) ? true : false; });
  }
  const optional: Array<[string, 'cd' | 'cdOverride' | 'frontalAreaM2' | 'cdBaseOverride']> = [
    ['cd', 'cd'], ['co', 'cdOverride'], ['fa', 'frontalAreaM2'], ['cb', 'cdBaseOverride'],
  ];
  for (const [short, key] of optional) {
    const value = data[short];
    if (value === undefined) continue;
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    params[key] = value;
  }
  return finishDecoded(params);
}

function finishDecoded(params: VehicleParams): VehicleParams {
  if (params.cdOverride != null) params.cdSource = 'manual';
  else if (params.cd != null) params.cdSource = 'manufacturer';
  else params.cdSource = 'estimate';
  return params;
}

function decodeV2(data: ShareToken): VehicleParams | null {
  const params = defaultParams();
  if (typeof data.b === 'string') params.brand = clampText(data.b, 60);
  if (typeof data.m === 'string') params.model = clampText(data.m, 80);
  if (typeof data.tr === 'string') params.trim = clampText(data.tr, 100);
  if (typeof data.ts === 'string') params.tireSize = clampText(data.ts, 20);
  if (typeof data.y === 'number' && Number.isFinite(data.y)) params.year = Math.round(data.y);
  if (typeof data.bt === 'string' && Object.hasOwn(BODY_TYPES, data.bt)) params.bodyType = data.bt as BodyTypeId;
  if (data.am === 'auto' || data.am === 'manual' || data.am === 'photo') params.areaMode = data.am;
  if (data.pt === 'ice' || data.pt === 'ev' || data.pt === 'hybrid') params.powertrain = data.pt;
  if (data.f === 'petrol' || data.f === 'diesel' || data.f === 'lpg') params.fuel = data.f;
  params.geometry = sanitizeGeometry(data.g);
  if (typeof data.rp === 'number' && data.rp >= 1 && data.rp <= 3000) params.ratedPowerKw = data.rp;
  if (params.areaMode === 'photo' && (data.pm === 'outline' || data.pm === 'box')) params.photoAreaMethod = data.pm;
  for (const [key, short] of NUMERIC_V2) {
    const value = data[short];
    if (value === undefined) continue;
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    params[key] = value;
  }
  if (typeof data.bm === 'number' && Number.isFinite(data.bm)) {
    BOOLEAN_KEYS.forEach((key, i) => { params[key] = (data.bm as number) & (1 << i) ? true : false; });
  }
  const optional: Array<[string, keyof VehicleParams]> = [['cd', 'cd'], ['co', 'cdOverride'], ['fa', 'frontalAreaM2'], ['cb', 'cdBaseOverride']];
  for (const [short, key] of optional) {
    const value = data[short];
    if (value === undefined) continue;
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    (params[key] as number | null) = value;
  }
  return finishDecoded(params);
}

function decodeV1(data: ShareToken): VehicleParams | null {
  const params = defaultParams();
  if (typeof data.b === 'string') params.brand = clampText(data.b, 60);
  if (typeof data.m === 'string') params.model = clampText(data.m, 80);
  if (typeof data.tr === 'string') params.trim = clampText(data.tr, 100);
  if (typeof data.y === 'number' && Number.isFinite(data.y)) params.year = Math.round(data.y);
  if (typeof data.bt === 'string' && Object.hasOwn(BODY_TYPES, data.bt)) params.bodyType = data.bt as BodyTypeId;
  if (data.am === 'auto' || data.am === 'manual' || data.am === 'photo') params.areaMode = data.am;
  params.geometry = sanitizeGeometry(data.geometry);
  if (typeof data.ratedPowerKw === 'number' && data.ratedPowerKw >= 1 && data.ratedPowerKw <= 3000) params.ratedPowerKw = data.ratedPowerKw;
  if (typeof data.tireSize === 'string') params.tireSize = clampText(data.tireSize, 20);
  if (params.areaMode === 'photo' && (data.photoAreaMethod === 'outline' || data.photoAreaMethod === 'box')) params.photoAreaMethod = data.photoAreaMethod;
  if (data.pt === 'ice' || data.pt === 'ev' || data.pt === 'hybrid') params.powertrain = data.pt;
  if (data.f === 'petrol' || data.f === 'diesel' || data.f === 'lpg') params.fuel = data.f;

  for (const key of NUMERIC_KEYS) {
    const value = data[key];
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    params[key] = value;
  }
  for (const key of BOOLEAN_KEYS) {
    const value = data[key];
    if (typeof value === 'boolean') params[key] = value;
  }
  for (const key of OPTIONAL_NUMERIC) {
    const value = data[key];
    if (typeof value === 'number' && Number.isFinite(value)) params[key] = value;
  }
  return finishDecoded(params);
}

export function buildShareLink(params: VehicleParams): string {
  const { origin, pathname } = window.location;
  return `${origin}${pathname}#p=${encodeShareParams(params)}`;
}

export function readShareHash(): VehicleParams | null {
  const hash = window.location.hash;
  const match = /(?:^#|&)p=([A-Za-z0-9_-]+)/.exec(hash);
  if (!match) return null;
  return decodeShareParams(match[1]);
}

function clampText(value: string, max: number): string {
  return value.replace(/[\u0000-\u001f<>]/g, '').slice(0, max);
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(token: string): string | null {
  try {
    const base64 = token.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const bytes = Uint8Array.from(binaryToBytes(padded));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

function binaryToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
