/**
 * Типоразмер шин и наружный диаметр колеса (T6.3).
 * Формат «225/55 R17»: ширина мм / профиль % / посадочный диаметр обода в дюймах.
 * Наружный диаметр D = rim·25.4 + 2·width·profile/100 (мм).
 */
export interface TireSize {
  widthMm: number;
  profilePct: number;
  rimIn: number;
  diameterM: number;
}

const TIRE_RE = /^\s*(\d{3})\s*\/\s*(\d{2})\s*(?:zr|r)\s*(\d{1,2}(?:[.,]\d)?)\s*$/i;

export function parseTireSize(input: string | undefined | null): TireSize | null {
  if (!input) return null;
  const m = TIRE_RE.exec(input);
  if (!m) return null;
  const widthMm = Number(m[1]);
  const profilePct = Number(m[2]);
  const rimIn = Number(m[3].replace(',', '.'));
  if (!(widthMm >= 125 && widthMm <= 395)) return null;
  if (!(profilePct >= 25 && profilePct <= 85)) return null;
  if (!(rimIn >= 12 && rimIn <= 24)) return null;
  const diameterM = (rimIn * 25.4 + 2 * widthMm * (profilePct / 100)) / 1000;
  if (!(diameterM >= 0.4 && diameterM <= 1.1)) return null;
  return { widthMm, profilePct, rimIn, diameterM: Math.round(diameterM * 10000) / 10000 };
}

export function formatTireSize(t: TireSize): string {
  return `${t.widthMm}/${t.profilePct} R${t.rimIn}`;
}
