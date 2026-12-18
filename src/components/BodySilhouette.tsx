import { buildBodySilhouette, type BodySilhouetteInput } from '../core/bodySilhouette';
import './BodySilhouette.css';

interface Props extends BodySilhouetteInput {
  caption: string;
  windscreenLabel: string;
  rearLabel: string;
  onAngleChange?: (patch: { windscreenDeg?: number; rearSlopeDeg?: number }) => void;
}

/**
 * Силуэт по фактическим пропорциям автомобиля (T6.2): шаблон тела растянут
 * под реальные L/H, углы стёкол меняются ползунками прямо под силуэтом.
 * Анимация потока отключается при prefers-reduced-motion (CSS).
 */
export function BodySilhouette({ caption, windscreenLabel, rearLabel, onAngleChange, ...input }: Props) {
  const s = buildBodySilhouette(input);
  const path = s.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ' Z';
  const flowY = [14, 24, 34];
  return (
    <figure className="body-silhouette">
      <svg viewBox={`0 0 ${s.viewWidth} ${s.viewHeight}`} role="img" aria-label={caption} preserveAspectRatio="xMidYMid meet">
        <line x1="0" y1="94" x2={s.viewWidth} y2="94" className="silhouette-ground" />
        <g className="silhouette-flow" aria-hidden="true">
          {flowY.map((y) => (
            <path key={y} d={`M0 ${y} C ${s.viewWidth * 0.3} ${y - 6}, ${s.viewWidth * 0.55} ${y - 10}, ${s.viewWidth * 0.8} ${y - 4} L ${s.viewWidth} ${y + 2}`} />
          ))}
        </g>
        <path d={path} className="silhouette-body" strokeLinejoin="round" />
        <line {...s.windscreen} className="silhouette-glass" />
        <line {...s.rearSlope} className="silhouette-glass" />
        {s.wheels.map((w, i) => (
          <g key={i} className="silhouette-wheel">
            <circle cx={w.x} cy={w.y} r={w.r} />
            <circle cx={w.x} cy={w.y} r={w.r * 0.35} className="silhouette-hub" />
          </g>
        ))}
      </svg>
      <figcaption>{caption}</figcaption>
      {onAngleChange ? (
        <div className="silhouette-sliders">
          <label>
            <span>{windscreenLabel}: {Math.round(s.windscreenDeg)}°</span>
            <input type="range" min={10} max={70} step={1} value={Math.round(s.windscreenDeg)}
              aria-label={windscreenLabel}
              onChange={(e) => onAngleChange({ windscreenDeg: Number(e.target.value) })} />
          </label>
          <label>
            <span>{rearLabel}: {Math.round(s.rearSlopeDeg)}°</span>
            <input type="range" min={8} max={85} step={1} value={Math.round(s.rearSlopeDeg)}
              aria-label={rearLabel}
              onChange={(e) => onAngleChange({ rearSlopeDeg: Number(e.target.value) })} />
          </label>
        </div>
      ) : null}
    </figure>
  );
}
