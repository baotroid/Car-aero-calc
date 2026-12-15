import { BODY_TYPES, type BodyTypeId } from '../core/constants';
import { defaultParams } from '../core/vehicle';
import type { VehicleParams } from '../core/types';
import { sanitizeGeometry } from '../core/geometryCd';

/** Параметры, которые переносятся ссылкой «Поделиться» (без фото и прочего мусора). */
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

type ShareToken = Record<string, unknown>;

export function encodeShareParams(params: VehicleParams): string {
  const compact: ShareToken = {
    v: 1,
    b: params.brand,
    m: params.model,
    y: params.year,
    bt: params.bodyType,
    am: params.areaMode,
    pt: params.powertrain,
    f: params.fuel,
  };
  if (params.trim) compact.tr = params.trim;
  if (params.geometry) compact.geometry = sanitizeGeometry(params.geometry);
  if (params.ratedPowerKw) compact.ratedPowerKw = params.ratedPowerKw;
  if (params.areaMode === 'photo' && params.photoAreaMethod) compact.photoAreaMethod = params.photoAreaMethod;
  for (const key of NUMERIC_KEYS) compact[key] = params[key];
  for (const key of BOOLEAN_KEYS) compact[key] = params[key];
  for (const key of OPTIONAL_NUMERIC) if (params[key] != null) compact[key] = params[key];
  return toBase64Url(JSON.stringify(compact));
}

export function decodeShareParams(token: string): VehicleParams | null {
  try {
    const raw = fromBase64Url(token);
    if (!raw) return null;
    const data = JSON.parse(raw) as ShareToken;
    if (!data || typeof data !== 'object' || data.v !== 1) return null;

    const params = defaultParams();
    if (typeof data.b === 'string') params.brand = clampText(data.b, 60);
    if (typeof data.m === 'string') params.model = clampText(data.m, 80);
    if (typeof data.tr === 'string') params.trim = clampText(data.tr, 100);
    if (typeof data.y === 'number' && Number.isFinite(data.y)) params.year = Math.round(data.y);
    if (typeof data.bt === 'string' && Object.hasOwn(BODY_TYPES, data.bt)) params.bodyType = data.bt as BodyTypeId;
    if (data.am === 'auto' || data.am === 'manual' || data.am === 'photo') params.areaMode = data.am;
    params.geometry = sanitizeGeometry(data.geometry);
    if (typeof data.ratedPowerKw === 'number' && data.ratedPowerKw >= 1 && data.ratedPowerKw <= 3000) params.ratedPowerKw = data.ratedPowerKw;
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
    if (params.cdOverride != null) params.cdSource = 'manual';
    else if (params.cd != null) params.cdSource = 'manufacturer';
    else params.cdSource = 'estimate';
    return params;
  } catch {
    return null;
  }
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
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}
