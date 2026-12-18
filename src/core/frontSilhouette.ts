export interface PointPx {
  x: number;
  y: number;
}

export const MAX_OUTLINE_POINTS = 512;
const MIN_SPAN_PX = 16;
const MIN_SPAN_FRACTION = 0.02;
const MIN_FILL_FRACTION = 0.1;
const EPS = 1e-7;

export type OutlineError = 'tooFew' | 'tooMany' | 'small' | 'degenerate' | 'intersection';

export type OutlineGeometry =
  | { ok: false; reason: OutlineError }
  | { ok: true; widthPx: number; heightPx: number; areaPx2: number };

const cross = (a: PointPx, b: PointPx, c: PointPx) =>
  (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

function segmentsMeet(a: PointPx, b: PointPx, c: PointPx, d: PointPx): boolean {
  const side = (p: PointPx, q: PointPx, r: PointPx) => {
    const value = cross(p, q, r);
    return Math.abs(value) <= EPS ? 0 : Math.sign(value);
  };
  const within = (p: PointPx, q: PointPx, r: PointPx) =>
    r.x >= Math.min(p.x, q.x) - EPS && r.x <= Math.max(p.x, q.x) + EPS &&
    r.y >= Math.min(p.y, q.y) - EPS && r.y <= Math.max(p.y, q.y) + EPS;
  const ac = side(a, b, c);
  const ad = side(a, b, d);
  const ca = side(c, d, a);
  const cb = side(c, d, b);
  return (ac * ad < 0 && ca * cb < 0) ||
    (ac === 0 && within(a, b, c)) || (ad === 0 && within(a, b, d)) ||
    (ca === 0 && within(c, d, a)) || (cb === 0 && within(c, d, b));
}

/** A single ordered ring in original image pixels; the closing edge is implicit. */
export function measureFrontSilhouette(
  points: readonly PointPx[], imageWidthPx: number, imageHeightPx: number,
): OutlineGeometry {
  const length = points.length;
  if (length < 3) return { ok: false, reason: 'tooFew' };
  if (length > MAX_OUTLINE_POINTS) return { ok: false, reason: 'tooMany' };
  if (!(Number.isFinite(imageWidthPx) && imageWidthPx > 0 &&
      Number.isFinite(imageHeightPx) && imageHeightPx > 0) || points.some(({ x, y }) =>
    !(x >= 0 && x <= imageWidthPx && y >= 0 && y <= imageHeightPx))) {
    return { ok: false, reason: 'degenerate' };
  }

  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const widthPx = Math.max(...xs) - Math.min(...xs);
  const heightPx = Math.max(...ys) - Math.min(...ys);
  if (widthPx <= EPS || heightPx <= EPS) return { ok: false, reason: 'degenerate' };
  if (widthPx < Math.max(MIN_SPAN_PX, MIN_SPAN_FRACTION * imageWidthPx) ||
      heightPx < Math.max(MIN_SPAN_PX, MIN_SPAN_FRACTION * imageHeightPx)) {
    return { ok: false, reason: 'small' };
  }

  let twiceSignedArea = 0;
  for (let i = 0; i < length; i++) {
    const a = points[i];
    const b = points[(i + 1) % length];
    const c = points[(i + 2) % length];
    if (Math.hypot(a.x - b.x, a.y - b.y) <= EPS) return { ok: false, reason: 'degenerate' };
    // Adjacent edges may share the endpoint, but not double back over each other.
    if (Math.abs(cross(a, b, c)) <= EPS && (a.x - b.x) * (c.x - b.x) + (a.y - b.y) * (c.y - b.y) > 0) {
      return { ok: false, reason: 'intersection' };
    }
    for (let j = i + 2; j < length; j++) {
      if (i === 0 && j === length - 1) continue; // Also adjacent (wraparound).
      if (segmentsMeet(a, b, points[j], points[(j + 1) % length])) {
        return { ok: false, reason: 'intersection' };
      }
    }
    twiceSignedArea += cross(points[0], a, b);
  }

  const areaPx2 = Math.abs(twiceSignedArea) / 2;
  if (!Number.isFinite(areaPx2) || areaPx2 < MIN_FILL_FRACTION * widthPx * heightPx) {
    return { ok: false, reason: 'degenerate' };
  }
  return { ok: true, widthPx, heightPx, areaPx2 };
}

/** Масштаб по произвольной отмеченной длине в пикселях (например, по диаметру шины на фото, T6.3). */
export function scaleMeasuredBySpanPx(
  measured: { widthPx: number; heightPx: number; areaPx2?: number }, spanPx: number, knownValueM: number,
): { widthM: number; heightM: number; areaM2: number | null; scaleMperPx: number } | null {
  if (!Number.isFinite(spanPx) || spanPx <= 0 || !Number.isFinite(knownValueM) || knownValueM <= 0) return null;
  const scaleMperPx = knownValueM / spanPx;
  const widthM = measured.widthPx * scaleMperPx;
  const heightM = measured.heightPx * scaleMperPx;
  const areaM2 = measured.areaPx2 != null ? measured.areaPx2 * scaleMperPx ** 2 : null;
  return [widthM, heightM].every((v) => Number.isFinite(v) && v > 0) ? { widthM, heightM, areaM2, scaleMperPx } : null;
}

/** Converts a measured silhouette using a known full span of the same ring. */
export function scaleFrontSilhouette(
  geometry: Extract<OutlineGeometry, { ok: true }>,
  knownAxis: 'width' | 'height', knownValueM: number,
): { widthM: number; heightM: number; areaM2: number } | null {
  if (!Number.isFinite(knownValueM) || knownValueM <= 0) return null;
  const scale = knownValueM / (knownAxis === 'width' ? geometry.widthPx : geometry.heightPx);
  const widthM = knownAxis === 'width' ? knownValueM : geometry.widthPx * scale;
  const heightM = knownAxis === 'height' ? knownValueM : geometry.heightPx * scale;
  const areaM2 = geometry.areaPx2 * scale ** 2;
  return [widthM, heightM, areaM2].every((value) => Number.isFinite(value) && value > 0)
    ? { widthM, heightM, areaM2 }
    : null;
}
