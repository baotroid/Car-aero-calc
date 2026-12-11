import type { BodyTypeId } from '../core/constants';

/**
 * Схематичный силуэт кузова (side view) для карточек и экрана результата.
 * Не является чертежом — только визуальный ориентир типа кузова.
 */
export function CarGlyph({ bodyType, size = 120 }: { bodyType: BodyTypeId; size?: number }) {
  const tall = bodyType === 'suv' || bodyType === 'offroad' || bodyType === 'van' || bodyType === 'wagon';
  const sport = bodyType === 'sport' || bodyType === 'liftback';

  const roofY = tall ? 13 : sport ? 26 : 21;
  const beltY = tall ? 34 : sport ? 39 : 37;
  const bodyBottom = 52;
  const windshieldX = tall ? 92 : sport ? 104 : 98;
  const rearGlassX = tall ? 196 : sport ? 188 : 192;
  const roofFrontX = tall ? 62 : sport ? 72 : 66;
  const roofRearX = tall ? 208 : sport ? 202 : 205;
  const wheelR = tall ? 11 : 10;
  const wheelY = 54;

  return (
    <svg
      width={size}
      height={(size * 70) / 240}
      viewBox="0 0 240 70"
      fill="none"
      role="img"
      aria-label="схема кузова"
    >
      <defs>
        <linearGradient id="carBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(56,189,248,0.55)" />
          <stop offset="100%" stopColor="rgba(34,211,238,0.14)" />
        </linearGradient>
      </defs>
      <path
        d={`M18 ${bodyBottom} L18 ${beltY} Q20 ${beltY - 6} 34 ${beltY - 5} L${roofFrontX} ${roofY + 2}
            Q${roofFrontX + 14} ${roofY} ${roofFrontX + 22} ${roofY} L${roofRearX - 16} ${roofY}
            Q${roofRearX - 2} ${roofY + 1} ${roofRearX + 6} ${roofY + 12} L${rearGlassX + 22} ${beltY + 2}
            Q224 ${beltY + 5} 224 ${bodyBottom} Z`}
        fill="url(#carBody)"
        stroke="rgba(56,189,248,0.75)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d={`M${windshieldX} ${beltY - 1} L${roofFrontX + 14} ${roofY + 3} M${rearGlassX - 6} ${beltY - 1} L${roofRearX - 14} ${roofY + 3}`}
        stroke="rgba(148,163,184,0.55)"
        strokeWidth="1.5"
      />
      <line x1="126" y1={roofY + 2} x2="126" y2={beltY - 2} stroke="rgba(148,163,184,0.35)" strokeWidth="1.5" />
      <circle cx="62" cy={wheelY} r={wheelR} stroke="rgba(226,232,240,0.75)" strokeWidth="2.4" />
      <circle cx="180" cy={wheelY} r={wheelR} stroke="rgba(226,232,240,0.75)" strokeWidth="2.4" />
      <circle cx="62" cy={wheelY} r="3" fill="rgba(226,232,240,0.55)" />
      <circle cx="180" cy={wheelY} r="3" fill="rgba(226,232,240,0.55)" />
      {/* Вектор набегающего потока */}
      <g stroke="rgba(34,211,238,0.5)" strokeWidth="1.4" strokeLinecap="round">
        <line x1="2" y1="30" x2="14" y2="30" />
        <line x1="0" y1="38" x2="12" y2="38" />
        <line x1="3" y1="46" x2="13" y2="46" />
      </g>
      {/* Вихревая дорожка за кормой */}
      <path
        d="M230 32 q8 -4 4 -9 M232 40 q9 -3 5 -9 M231 48 q7 -2 4 -7"
        stroke="rgba(167,139,250,0.5)"
        strokeWidth="1.3"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}
