// Assemble a standalone design sheet; no external assets are loaded by the SVG.
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const design = new URL('../docs/design/', import.meta.url);
const profiles = [
  {
    file: 'golf-r-mk8', prefix: 'golf-', title: 'Volkswagen Golf R Mk8',
    note: 'Пятидверный кузов · ровная линия крыши · короткая корма',
    flow: { nose: 223, bonnet: 128, crown: 443, roofRear: 635, top: 49, tail: 738, tailTop: 94 },
  },
  {
    file: 'civic-type-r-fl5', prefix: 'civic-', title: 'Honda Civic Type R FL5',
    note: 'Длинный капот · низкая крыша · отдельное заднее антикрыло',
    flow: { nose: 204, bonnet: 130, crown: 455, roofRear: 625, top: 55, tail: 756, tailTop: 93 },
  },
  {
    file: 'gr-yaris', prefix: 'yaris-', title: 'Toyota GR Yaris',
    note: 'Трёхдверный кузов · короткая база · выраженная задняя арка',
    flow: { nose: 240, bonnet: 128, crown: 452, roofRear: 615, top: 50, tail: 720, tailTop: 101 },
  },
];

const readProfile = async (item) => {
  const svg = await readFile(new URL(`profiles/${item.file}.svg`, design), 'utf8');
  const root = svg.match(/<svg\b([^>]*)>([\s\S]*)<\/svg>\s*$/u);
  if (!root || !/\bviewBox=["']0 0 960 250["']/u.test(root[1])) throw new Error(`${item.file}: expected viewBox 0 0 960 250`);
  const ids = [...root[2].matchAll(/\bid=["']([^"']+)["']/gu)].map((match) => match[1]);
  if (new Set(ids).size !== ids.length || ids.some((id) => !id.startsWith(item.prefix))) {
    throw new Error(`${item.file}: duplicate or unprefixed id`);
  }
  if (/<(?:script|image|foreignObject)\b|\b(?:xlink:)?href=["'](?!#)/iu.test(root[2])) {
    throw new Error(`${item.file}: external dependency or unexpected element`);
  }
  for (const match of root[2].matchAll(/(?:url\(#|\b(?:xlink:)?href=["']#)([\w-]+)/gu)) {
    if (!ids.includes(match[1])) throw new Error(`${item.file}: undefined id ${match[1]}`);
  }
  const sourceNotes = svg.slice(0, root.index).match(/<!--[\s\S]*?-->/gu) ?? [];
  return [...sourceNotes, root[2]].join('\n');
};

// Diagram only: trajectories deliberately sit outside the profile; no flow data are implied.
function flow({ nose, bonnet, crown, roofRear, top, tail, tailTop }) {
  const lanes = [
    { start: 76, hoodGap: 58, roofGap: 33, rearGap: 49, end: 70, opacity: '.72', weight: 2.0 },
    { start: 115, hoodGap: 42, roofGap: 24, rearGap: 37, end: 101, opacity: '.86', weight: 2.35 },
    { start: 158, hoodGap: 26, roofGap: 15, rearGap: 24, end: 136, opacity: '1', weight: 2.65 },
    { start: 190, hoodGap: 13, roofGap: 8, rearGap: 12, end: 166, opacity: '.94', weight: 2.35 },
  ];
  const topLanes = lanes.map(({ start, hoodGap, roofGap, rearGap, end, opacity, weight }) => {
    const hood = bonnet - hoodGap;
    const ridge = top - roofGap;
    const exit = tailTop - rearGap;
    const d = `M 105 ${start} C ${nose - 62} ${start} ${nose - 32} ${hood + 10} ${nose + 36} ${hood}
      C ${nose + 92} ${hood - 7} ${crown - 69} ${ridge} ${crown} ${ridge}
      S ${roofRear + 4} ${ridge + 4} ${tail - 16} ${exit}
      S 816 ${end - 2} 850 ${end}`;
    return `<path d="${d}" opacity="${opacity}" stroke-width="${weight}" marker-end="url(#sheet-arrow)"/>`;
  }).join('\n');
  return `<g class="air" aria-hidden="true">
    ${topLanes}
    <path d="M105 227 C${nose - 39} 230 ${nose + 1} 234 ${nose + 59} 234 H${tail - 43} C${tail - 12} 234 807 228 850 226" stroke-width="2.5" marker-end="url(#sheet-arrow)"/>
    <path d="M${tail + 3} 197 C${tail + 27} 193 798 196 824 201 S841 202 850 199" stroke-width="2.1" opacity=".8" marker-end="url(#sheet-arrow)"/>
  </g>`;
}

const escape = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const cards = await Promise.all(profiles.map(async (model, i) => {
  const number = `0${i + 1}`;
  const illustration = await readProfile(model);
  return `<g transform="translate(0 ${161 + i * 385})" role="group" aria-label="${escape(model.title)}">
    <rect x="26" y="0" width="948" height="367" rx="19" fill="url(#sheet-panel)" stroke="#b4c9db"/>
    <rect x="43" y="51" width="914" height="286" rx="12" fill="url(#sheet-grid)"/>
    <path d="M43 50H957 M43 337H957" fill="none" stroke="#c5d5e2"/>
    <rect x="46" y="12" width="40" height="27" rx="7" fill="#dceaf8" stroke="#bad1e6"/>
    <text class="label-number" x="66" y="31" text-anchor="middle">${number}</text>
    <text class="model" x="99" y="34">${escape(model.title)}</text>
    <text class="kicker small" x="953" y="30" text-anchor="end">БОКОВОЙ ВИД / ${number}</text>
    <g clip-path="url(#sheet-scene)">
      <g transform="translate(-88 44) scale(1.225)">
        <path d="M113 223H847" stroke="#8ea9c2" stroke-width="1" opacity=".6"/>
        <ellipse cx="480" cy="224" rx="272" ry="6" fill="#284666" opacity=".09"/>
        ${flow(model.flow)}
        <g data-profile="${model.file}">${illustration}</g>
      </g>
    </g>
    <circle cx="48" cy="351" r="3" fill="#3279bd"/>
    <text class="features" x="60" y="356">${escape(model.note)}</text>
  </g>`;
}));

const result = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1000" height="1329" viewBox="0 0 1000 1329" xml:lang="ru" role="img" aria-labelledby="sheet-title sheet-description">
  <title id="sheet-title">CarAero — Golf R Mk8, Civic Type R FL5 и GR Yaris</title>
  <desc id="sheet-description">Три боковых профиля, перерисованные по референсам. Синяя палитра общая для трёх моделей. Оранжевые стрелки показывают условное обтекание слева направо. Это иллюстрации для выбора, а не чертежи или результаты CFD.</desc>
  <style>
    svg { font-family: "Segoe UI", Arial, sans-serif; }
    .brand, .heading, .label-number, .model { fill: #172f49; }
    .brand { font-size: 19px; font-weight: 750; }
    .heading { font-size: 51px; font-weight: 750; letter-spacing: -1.6px; }
    .subtitle { font-size: 19px; fill: #48637d; }
    .kicker { font-size: 13px; font-weight: 700; letter-spacing: 1.65px; fill: #496789; }
    .small { font-size: 11px; letter-spacing: 1.25px; }
    .label-number { font-size: 15px; font-weight: 750; }
    .model { font-size: 27px; font-weight: 720; letter-spacing: -.3px; }
    .features { font-size: 15px; fill: #3a566f; font-weight: 550; }
    .footer { font-size: 12px; fill: #48637d; }
    .air { fill: none; stroke: #c95510; stroke-linecap: round; stroke-linejoin: round; }
  </style>
  <defs>
    <linearGradient id="sheet-background" x2="0" y2="1" gradientUnits="objectBoundingBox">
      <stop stop-color="#f3f8fc"/><stop offset="1" stop-color="#e9f1f8"/>
    </linearGradient>
    <linearGradient id="sheet-panel" x2="0" y2="1">
      <stop stop-color="#f9fcff"/><stop offset="1" stop-color="#eef5fb"/>
    </linearGradient>
    <pattern id="sheet-grid-fine" width="18" height="18" patternUnits="userSpaceOnUse">
      <path d="M18 0H0V18" fill="none" stroke="#b6cadd" stroke-width=".6" opacity=".45"/>
    </pattern>
    <pattern id="sheet-grid" width="90" height="90" patternUnits="userSpaceOnUse">
      <rect width="90" height="90" fill="url(#sheet-grid-fine)"/>
      <path d="M90 0H0V90" fill="none" stroke="#a8bfd5" stroke-width="1" opacity=".55"/>
    </pattern>
    <marker id="sheet-arrow" markerWidth="10" markerHeight="8" refX="8" refY="4" orient="auto" markerUnits="userSpaceOnUse">
      <path d="M1 1L8 4 1 7" fill="none" stroke="#c95510" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
    </marker>
    <clipPath id="sheet-scene"><rect x="44" y="51" width="912" height="286" rx="12"/></clipPath>
  </defs>
  <rect x="0" y="0" width="1000" height="1329" fill="url(#sheet-background)"/>
  <rect x="29" y="22" width="27" height="27" rx="7" fill="#183f68"/>
  <path d="M34 33Q39 29 44 31T51 30 M34 39Q39 35 44 37T51 36" fill="none" stroke="#a7cfff" stroke-width="1.6" stroke-linecap="round"/>
  <text class="brand" x="65" y="42">CarAero</text>
  <text class="kicker" x="972" y="39" text-anchor="end">ЛИСТ ВЫБОРА / 02</text>
  <path d="M28 58H972" stroke="#b6cada"/>
  <text class="heading" x="27" y="109">Три профиля по референсам</text>
  <text class="subtitle" x="29" y="137">Синяя гамма Golf R · Сопоставимые пропорции</text>
  <path d="M772 115H970" class="air" stroke-width="2.6" marker-end="url(#sheet-arrow)"/>
  <text class="kicker small" x="969" y="137" text-anchor="end">НАПРАВЛЕНИЕ ПОТОКА</text>
  ${cards.join('\n')}
  <text class="footer" x="29" y="1319">Профили приближённые, не размерные чертежи.</text>
  <text class="footer" x="971" y="1319" text-anchor="end">Линии потока условны, не результат CFD.</text>
</svg>\n`;

// Use the same GR Yaris profile and paths in the app, with a transparent panel for both themes.
const selected = profiles.find((profile) => profile.file === 'gr-yaris');
if (!selected) throw new Error('Missing GR Yaris profile');
const appArtFile = `${selected.file}-airflow.svg`;
const appArt = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="101 9 758 232" role="img" aria-labelledby="mark-title">
  <title id="mark-title">${escape(selected.title)}</title>
  <style>.air {fill:none;stroke:#e67023;stroke-linecap:round;stroke-linejoin:round}.air path {stroke-width:3.4}</style>
  <defs>
    <pattern id="mark-grid" width="29" height="29" patternUnits="userSpaceOnUse"><path d="M29 0H0V29" fill="none" stroke="#6e95b7" stroke-opacity=".32" stroke-width=".8"/></pattern>
    <marker id="sheet-arrow" markerWidth="10" markerHeight="8" refX="8" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M1 1L8 4 1 7" fill="none" stroke="#e67023" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></marker>
  </defs>
  <rect x="101" y="9" width="758" height="232" fill="url(#mark-grid)"/>
  <path d="M112 223H847" stroke="#6e95b7" stroke-opacity=".55"/>
  ${flow(selected.flow)}
  ${await readProfile(selected)}
</svg>\n`;

const appAssets = new URL('../src/assets/', import.meta.url);
await mkdir(appAssets, { recursive: true });
await Promise.all([
  writeFile(new URL('hot-hatch-concepts.svg', design), result),
  writeFile(new URL(appArtFile, appAssets), appArt),
]);
console.log(`Built docs/design/hot-hatch-concepts.svg (${profiles.length} profiles) and src/assets/${appArtFile}`);
