import { G } from '../core/constants';
import { useI18n } from '../i18n/I18nProvider';

interface ForceChartProps {
  cd: number;
  areaM2: number;
  rho: number;
  rollingResistance: number;
  massKg: number;
  slopeRad: number;
  speedKmh: number;
  availablePowerW: number;
  mode: 'force' | 'power';
}

const W = 660;
const H = 300;
const PAD = { left: 56, right: 16, top: 14, bottom: 34 };

/** Диаграмма сил/мощностей сопротивления от скорости (чистый SVG, без зависимостей). */
export function ForceChart(props: ForceChartProps) {
  const { t, n } = useI18n();
  const { cd, areaM2, rho, rollingResistance, massKg, slopeRad, speedKmh, availablePowerW, mode } = props;

  const rollingN = rollingResistance * massKg * G * Math.cos(slopeRad);
  const slopeN = massKg * G * Math.sin(slopeRad);
  const rollingTotal = rollingN + slopeN;
  const k = 0.5 * rho * cd * areaM2;

  const maxKmh = Math.max(180, Math.ceil((Math.max(speedKmh, 60) * 1.35) / 40) * 40);
  const samples = Array.from({ length: 61 }, (_, i) => (maxKmh / 60) * i);

  const dragAt = (kmh: number) => k * (kmh / 3.6) ** 2;
  const wheelAt = (kmh: number) => (dragAt(kmh) + rollingTotal) * (kmh / 3.6);
  const powerLimitKw = availablePowerW / 1000;

  const values =
    mode === 'force'
      ? samples.map((v) => [dragAt(v), rollingTotal, dragAt(v) + rollingTotal])
      : samples.map((v) => [(dragAt(v) * (v / 3.6)) / 1000, wheelAt(v) / 1000, powerLimitKw]);

  const rawMax = Math.max(...values.map((row) => Math.max(...row)));
  const yMax = niceMax(rawMax);
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;

  const sx = (kmh: number) => PAD.left + (kmh / maxKmh) * innerW;
  const sy = (value: number) => PAD.top + innerH - (Math.min(value, yMax) / yMax) * innerH;

  const path = (fn: (kmh: number) => number) =>
    samples.map((v, i) => `${i === 0 ? 'M' : 'L'}${sx(v).toFixed(1)},${sy(fn(v)).toFixed(1)}`).join(' ');

  const yTicks = 5;
  const xTicks = Math.round(maxKmh / 40);
  const legend =
    mode === 'force'
      ? [
          { color: 'var(--chart-drag)', label: t('chart.legendDrag') },
          { color: 'var(--chart-roll)', label: t('chart.legendRoll') },
          { color: 'var(--chart-total)', label: t('chart.legendTotal') },
        ]
      : [
          { color: 'var(--chart-drag)', label: t('chart.legendPd') },
          { color: 'var(--chart-total)', label: t('chart.legendPwheel') },
          { color: 'var(--chart-avail)', label: t('chart.legendPavail') },
        ];

  return (
    <div className="chart-card">
      <div className="chart-legend">
        {legend.map((item) => (
          <span key={item.label}>
            <span className="dot" style={{ background: item.color }} />
            {item.label}
          </span>
        ))}
      </div>
      <svg className="chart-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('chart.title')}>
        {Array.from({ length: yTicks + 1 }, (_, i) => {
          const value = (yMax / yTicks) * i;
          const y = sy(value);
          return (
            <g key={`y${i}`}>
              <line className="grid-line" x1={PAD.left} y1={y} x2={W - PAD.right} y2={y} />
              <text x={PAD.left - 8} y={y + 3} textAnchor="end">
                {formatTick(value, n)}
              </text>
            </g>
          );
        })}
        {Array.from({ length: xTicks + 1 }, (_, i) => {
          const kmh = (maxKmh / xTicks) * i;
          const x = sx(kmh);
          return (
            <g key={`x${i}`}>
              <line className="grid-line" x1={x} y1={PAD.top} x2={x} y2={H - PAD.bottom} />
              <text x={x} y={H - PAD.bottom + 16} textAnchor="middle">
                {Math.round(kmh)}
              </text>
            </g>
          );
        })}
        <line className="axis-line" x1={PAD.left} y1={H - PAD.bottom} x2={W - PAD.right} y2={H - PAD.bottom} />
        <line className="axis-line" x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={H - PAD.bottom} />
        <text x={W - PAD.right} y={H - PAD.bottom + 28} textAnchor="end">
          {t('chart.axisSpeed')}
        </text>
        <text x={PAD.left - 48} y={PAD.top + 4}>
          {mode === 'force' ? t('chart.unitForce') : t('chart.unitPower')}
        </text>

        {mode === 'force' ? (
          <>
            <path
              d={path(rollingTotal === 0 ? () => 0 : () => rollingTotal)}
              stroke="var(--chart-roll)"
              strokeWidth="2"
              fill="none"
            />
            <path d={path(dragAt)} stroke="var(--chart-drag)" strokeWidth="2.4" fill="none" />
            <path
              d={path((v) => dragAt(v) + rollingTotal)}
              stroke="var(--chart-total)"
              strokeWidth="2"
              strokeDasharray="5 3"
              fill="none"
            />
          </>
        ) : (
          <>
            <path
              d={`M${PAD.left},${sy(powerLimitKw)} L${W - PAD.right},${sy(powerLimitKw)}`}
              stroke="var(--chart-avail)"
              strokeWidth="2"
              strokeDasharray="6 4"
              fill="none"
            />
            <path
              d={path((v) => (dragAt(v) * (v / 3.6)) / 1000)}
              stroke="var(--chart-drag)"
              strokeWidth="2.4"
              fill="none"
            />
            <path
              d={path((v) => wheelAt(v) / 1000)}
              stroke="var(--chart-total)"
              strokeWidth="2"
              strokeDasharray="5 3"
              fill="none"
            />
          </>
        )}

        {speedKmh > 0 && speedKmh <= maxKmh ? (
          <g>
            <line className="marker" x1={sx(speedKmh)} y1={PAD.top} x2={sx(speedKmh)} y2={H - PAD.bottom} />
            <text x={sx(speedKmh) + 5} y={PAD.top + 10}>
              {n(speedKmh, 0)} {t('unit.kmh')}
            </text>
          </g>
        ) : null}
      </svg>
      <span className="hint">{t('chart.caption')}</span>
    </div>
  );
}

function niceMax(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

function formatTick(value: number, n: (v: number, digits?: number) => string): string {
  if (value >= 1000) return `${n(Math.round(value / 100) / 10, 1)}k`;
  if (value >= 10) return n(value, 0);
  return n(value, 1);
}
