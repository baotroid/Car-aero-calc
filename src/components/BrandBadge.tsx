import type { ReactElement } from 'react';

const brandAliases = {
  audi: ['ауди'],
  bmw: ['бмв'],
  ford: ['форд'],
  hyundai: ['хёндэ', 'хендай', 'хёндай', 'хёнде', 'хюндай', 'хундай'],
  kia: ['киа', 'кия'],
  lada: ['лада', 'ваз', 'vaz', 'автоваз', 'avtovaz'],
  mazda: ['мазда'],
  'mercedes-benz': ['mercedes', 'мерседес', 'мерседес-бенц', 'мерседес-бенз'],
  nissan: ['ниссан', 'нисан'],
  renault: ['рено'],
  seat: ['сеат', 'сэат'],
  skoda: ['škoda', 'шкода'],
  tesla: ['тесла'],
  toyota: ['тойота', 'тоёта'],
  uaz: ['уаз'],
  volkswagen: ['vw', 'фольксваген', 'фольцваген', 'вольксваген'],
  volvo: ['вольво', 'волво'],
} as const;

type BrandId = keyof typeof brandAliases;

function brandKey(brand: string) {
  return brand.normalize('NFKC').toLowerCase().replace(/ё/g, 'е').replace(/[\s\p{Pd}._·]+/gu, '');
}

const brandsByAlias = new Map<string, BrandId>(
  (Object.keys(brandAliases) as BrandId[]).flatMap((id) =>
    [id, ...brandAliases[id]].map((alias): [string, BrandId] => [brandKey(alias), id]),
  ),
);

const tile = '#f8fbff';
const ink = '#18243a';
const red = '#b6152b';
const blue = '#153f70';
const white = '#fff';

// Simplified vector redrawings for small UI badges, not official artwork files.
// All marks identify their respective manufacturers; no external assets are loaded.
const emblems: Record<BrandId, ReactElement> = {
  audi: (
    <g fill="none" stroke={ink} strokeWidth="1.7">
      {[8.5, 16.15, 23.85, 31.5].map((x) => <circle key={x} cx={x} cy="20" r="5.6" />)}
    </g>
  ),
  bmw: (
    <>
      <circle cx="20" cy="20" r="14.9" fill={ink} />
      <circle cx="20" cy="20" r="9.25" fill={white} />
      <path d="M20 20h-8.5a8.5 8.5 0 0 1 8.5-8.5zm0 0h8.5a8.5 8.5 0 0 1-8.5 8.5z" fill="#1471aa" />
      <g fill={white} fontFamily="Arial, sans-serif" fontSize="5.1" fontWeight="700" textAnchor="middle">
        <text transform="translate(10.3 14.5) rotate(-52)">B</text>
        <text x="20" y="10.2">M</text>
        <text transform="translate(28.8 14.7) rotate(51)">W</text>
      </g>
    </>
  ),
  ford: (
    <>
      <ellipse cx="20" cy="20" rx="17" ry="9.2" fill={blue} />
      <ellipse cx="20" cy="20" rx="15.55" ry="7.8" fill="none" stroke={white} strokeWidth="0.7" />
      <path
        d="M8 16.6c1.7-2 5.3-3.1 8.5-2.6l5.8.9c1.7.3 3.2.1 4.1-.6M15.9 15.1c-2 .8-3 3-4 5.2-1.2 2.8-2.1 4.4-3.7 4.4-1.2 0-1.9-1.2-1.3-2.2m3.3-2.7 7-1.1c1.5-.3 1.7-1.3.8-1.6-.8-.3-1.3.5-.8 1.3l.7.7m2 1.3c-1.7-1.1-3.8.6-4 2.6-.1 1.2.8 1.7 1.8 1.1 1.6-.9 2.4-2.8 2-3.7l1.2 1.1c.7.1 1.3-.4 2.4-1.5l-1.7 4.3m1.7-3.3c.8-1 1.5-1.7 2.1-1.4.4.2.3.8-.1 1.1m3.7-.5c-1.4-1.2-3.5.8-3.7 2.5-.1 1.4.9 1.8 2.1.9 1.6-1.2 2.8-4.2 4.5-7.5l-3.4 6.7c-.8 1.9.9 1.8 2.9-.5"
        fill="none" stroke={white} strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round"
      />
    </>
  ),
  hyundai: (
    <>
      <ellipse cx="20" cy="20" rx="15.6" ry="9.1" fill="none" stroke={blue} strokeWidth="2.2" />
      <path d="m14.1 11.6-2.9 16.8 4.6-.2 1.3-5.8 5-2.9-1.2 8.9 4.8-.2 3.4-16.5-4.4.1-1.2 3.9-5.2 3.1 1.3-7.6z" fill={blue} />
    </>
  ),
  kia: (
    <path d="M4 25.8V15.2h2.5v5.5l5.9-5.5h3.4l-5 4.8 5 4.8v-6.2l3.6-3.4h3.2v10.6H20v-8l-1.7 1.7v6.3h-5.1l-4.3-4.1-2.4 2.1v2zm19 0 9.2-10.6H36v10.6h-2.5v-8.1l-6.9 8.1z" fill={ink} />
  ),
  lada: (
    <>
      <ellipse cx="20" cy="20" rx="16.1" ry="10" fill="none" stroke={ink} strokeWidth="2.3" />
      <path d="M22.4 11.2c-.7 3.7 1.5 7.3 6.8 9.5h-9.8c1.1-1.9 1.4-4.6.4-6.6-1 3-4.2 5.5-8.6 6.6l1.9 1.3h16.3l-5.1 4.5-8.8-.1-5.1-4.3-3.7-2.3c7.3-1.4 12.5-4.8 15.7-8.6z" fill={ink} />
    </>
  ),
  mazda: (
    <>
      <path d="M5.2 18.9c0-6.6 5-8.8 14.8-8.8s14.8 2.2 14.8 8.8c0 7.4-4.9 11.1-14.8 11.1S5.2 26.3 5.2 18.9z" fill="none" stroke={ink} strokeWidth="2.5" />
      <path d="M6.5 15.4c3 2.2 9.2 2.6 13.5 8.6 4.3-6 10.5-6.4 13.5-8.6v3.8c-5.5.9-9.7 3.8-13.5 9.7-3.8-5.9-8-8.8-13.5-9.7z" fill={ink} />
    </>
  ),
  'mercedes-benz': (
    <>
      <circle cx="20" cy="20" r="14" fill="none" stroke={ink} strokeWidth="2" />
      <path d="m20 6 2 12.8 10.2 8.3L20 22.8 7.8 27.1 18 18.8z" fill={ink} />
    </>
  ),
  nissan: (
    <>
      <path d="M8.25 14.1a13.2 13.2 0 0 1 23.5 0m0 11.8a13.2 13.2 0 0 1-23.5 0" fill="none" stroke={ink} strokeWidth="2.2" />
      <text x="20" y="23" fill={ink} fontFamily="Arial, sans-serif" fontSize="8.5" fontWeight="700" textAnchor="middle" textLength="32" lengthAdjust="spacing">NISSAN</text>
    </>
  ),
  renault: (
    <path d="M16.4 5h4.5L12 20l5.8 9.6 1.8-3.1-4-6.5 9-15 9 15-9 15h-4.5l9-15-5.9-9.7-1.8 3.1 4 6.6-9 15-9-15z" fill={ink} />
  ),
  seat: (
    <path d="M7 8.4c6.1-.7 19-.9 25.5.1l.5 5.8c-5.3-.5-11.3-.7-16.8-.4l16.9 7.5v2.7L6.6 12.7zm-.4 7.5 26.5 11.4-.3 4.3c-7.1.9-19.5.8-26.1-.1L6.4 26c5.7.5 11.9.6 17.4.2L6.5 18.6z" fill={ink} />
  ),
  skoda: (
    <>
      <circle cx="20" cy="20" r="13.8" fill="none" stroke={ink} strokeWidth="2.15" />
      <path d="M10 25.7h5.3c-.6-2.7-2.1-4.6-4.5-6.1l1.7-2.2c2.4.9 4.3 2.1 5.7 3.6-.9-2.8-2.7-5-4.7-6.6l2.8-2c2.1 1 3.7 2.4 4.9 4.2-.3-2.6-1-4.5-2-5.9l3.8-.6c3.5 3.5 4.3 9.2 2.2 15.6h1.7v-2.3l4 3.1-4 3.1v-1.5H11.4z" fill="#136943" />
      <circle cx="22.8" cy="20.5" r="1.7" fill={tile} />
    </>
  ),
  tesla: (
    <g fill={red}>
      <path d="M6.9 10.5c8.3-4.3 17.9-4.3 26.2 0l-1 2.1c-7.5-3.7-16.7-3.7-24.2 0z" />
      <path d="M9 14.5c2.9-1.4 5.7-2 8.5-2.2l2.5 3 2.5-3c2.8.2 5.6.8 8.5 2.2l-1.5 2.4c-2.1-1-4-1.4-6.1-1.6L20 33l-3.4-17.7c-2.1.2-4 .6-6.1 1.6z" />
    </g>
  ),
  toyota: (
    <g fill="none" stroke={red} strokeWidth="1.95">
      <ellipse cx="20" cy="20" rx="15.9" ry="10.25" />
      <ellipse cx="20" cy="20" rx="4.65" ry="10.25" />
      <ellipse cx="20" cy="15.3" rx="11.25" ry="5.55" />
    </g>
  ),
  uaz: (
    <g fill="#174d39">
      <ellipse cx="20" cy="15.5" rx="11.25" ry="9.6" fill="none" stroke="#174d39" strokeWidth="2" />
      <path d="m3.3 10.6 11.4 2.3 5.3 4.6 5.3-4.6 11.4-2.3-5.2 5.8-5.7.9-5.8 6.4-5.8-6.4-5.7-.9z" />
      <text x="20" y="34" fontFamily="Arial, sans-serif" fontSize="8" fontWeight="800" textAnchor="middle" textLength="20" lengthAdjust="spacing">UAZ</text>
    </g>
  ),
  volkswagen: (
    <>
      <circle cx="20" cy="20" r="14" fill="none" stroke={blue} strokeWidth="2" />
      <path d="m13.3 7.5 6.7 13.6 6.7-13.6M7.5 13.9l7.2 15.9 5.3-10 5.3 10 7.2-15.9" fill="none" stroke={blue} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M17.3 20.25h5.4" stroke={tile} strokeWidth="1.2" />
    </>
  ),
  volvo: (
    <>
      <circle cx="20" cy="20" r="12.2" fill="none" stroke={ink} strokeWidth="2.1" />
      <path d="M28 12.2 33.2 7m-6.1-.1h6.2v6.3" fill="none" stroke={ink} strokeWidth="2.15" />
      <rect x="5.3" y="16.4" width="29.4" height="7.2" rx="0.8" fill={ink} />
      <text x="20" y="22" fill={white} fontFamily="Georgia, serif" fontSize="5.8" fontWeight="700" textAnchor="middle" textLength="25" lengthAdjust="spacing">VOLVO</text>
    </>
  ),
};

function monogram(brand: string) {
  const words = brand.match(/\p{L}[\p{L}\p{M}]*/gu) ?? [];
  const initials = words.length > 1
    ? words.slice(0, 2).flatMap((word) => word.match(/^\p{L}\p{M}*/u) ?? [])
    : (words[0]?.match(/\p{L}\p{M}*/gu) ?? []).slice(0, 2);
  return initials.slice(0, 2).join('').toUpperCase() || '?';
}

export function BrandBadge({
  brand,
  size = 40,
  decorative = false,
}: {
  brand?: string | null;
  size?: number;
  decorative?: boolean;
}) {
  const label = brand?.trim() ?? '';
  const id = brandsByAlias.get(brandKey(label));
  const initials = id ? '' : monogram(label.normalize('NFKC'));

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : label || 'Неизвестная марка'}
      aria-hidden={decorative || undefined}
      focusable="false"
    >
      {/* A neutral backing keeps the original mark colors legible in either app theme. */}
      <rect x="0.75" y="0.75" width="38.5" height="38.5" rx="9" fill={tile} stroke="#687990" strokeWidth="1.25" />
      {id ? emblems[id] : (
        <text
          x="20" y="20" dy="0.35em" textAnchor="middle" fill={ink}
          fontFamily="system-ui, sans-serif" fontSize={Array.from(initials).length > 2 ? 11 : 15} fontWeight="700"
        >
          {initials}
        </text>
      )}
    </svg>
  );
}
