export interface SideGeometryPoint {
  x: number;
  y: number;
}

export interface SideGeometryImageSize {
  width: number;
  height: number;
}

export interface SideGeometryValues {
  windscreenDeg: number;
  rearSlopeDeg: number;
}

/** Coordinates and distances are in the same image-pixel space. */
export function isSideGeometrySegmentMeasurable(
  a: SideGeometryPoint,
  b: SideGeometryPoint,
  { width, height }: SideGeometryImageSize,
): boolean {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) return false;
  const inside = ({ x, y }: SideGeometryPoint) => x >= 0 && x <= width && y >= 0 && y <= height;
  const minimum = Math.max(1, Math.min(width, height) * 0.01);
  return inside(a) && inside(b) && Math.hypot(b.x - a.x, b.y - a.y) >= minimum;
}

/**
 * Mark the longitudinal reference, windscreen and rear line, two endpoints each.
 * Returns unsigned angles (0° horizontal, 90° vertical), independent of endpoint
 * order and camera roll. Does not correct perspective or verify the viewpoint.
 */
export function measureSideGeometry(
  points: readonly SideGeometryPoint[],
  size: SideGeometryImageSize,
): SideGeometryValues | null {
  if (points.length !== 6) return null;
  const [a, b, front1, front2, rear1, rear2] = points;
  if (!isSideGeometrySegmentMeasurable(a, b, size)
    || !isSideGeometrySegmentMeasurable(front1, front2, size)
    || !isSideGeometrySegmentMeasurable(rear1, rear2, size)) return null;

  const refLength = Math.hypot(b.x - a.x, b.y - a.y);
  const refX = (b.x - a.x) / refLength;
  const refY = (b.y - a.y) / refLength;
  const angle = (start: SideGeometryPoint, end: SideGeometryPoint) => {
    const x = end.x - start.x;
    const y = end.y - start.y;
    // Absolute cross- and dot-products fold the line angle into [0°, 90°].
    return Math.atan2(Math.abs(refX * y - refY * x), Math.abs(refX * x + refY * y)) * 180 / Math.PI;
  };
  return { windscreenDeg: angle(front1, front2), rearSlopeDeg: angle(rear1, rear2) };
}
