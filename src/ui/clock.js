const ROMAN_NUMERALS = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const SIZE = 560;
const CX = 280;
const CY = 280;

function buildCarvedLayers(defId, innerMarkup) {
  return [
    `<defs><g id="${defId}">${innerMarkup}</g></defs>`,
    `<use href="#${defId}" x="0.95" y="1.15" class="fg-carve-rim"/>`,
    `<use href="#${defId}" class="fg-carve-groove"/>`,
    `<use href="#${defId}" x="-0.65" y="-0.85" class="fg-carve-wall"/>`,
  ].join('');
}

function buildFlameTongue(cx, cy, y0, h, w, sway, angle, fillOpacity, strokeWidth) {
  const tipY = y0 - h;
  const d = [
    `M${cx - w} ${y0}`,
    `C${cx - w * 1.25} ${y0 - h * 0.4}, ${cx + sway * w * 1.55} ${y0 - h * 0.62}, ${cx + sway * w * 0.32} ${tipY}`,
    `C${cx + sway * w * 0.75} ${y0 - h * 0.54}, ${cx + w * 0.52} ${y0 - h * 0.27}, ${cx + w} ${y0}`,
    'Z',
  ].join(' ');
  return `<path d="${d}" fill="currentColor" fill-opacity="${fillOpacity}" stroke-width="${strokeWidth}" transform="rotate(${angle} ${cx} ${cy})"/>`;
}

// Shared occult/alchemical line glyphs reused across the dial and editorial timepiece.
export const OCCULT_GLYPHS = {
  solarEye:
    '<path d="M-12 0 Q0 -9 12 0 Q0 9 -12 0 Z" stroke-width="1.05"/><circle r="3.2" fill="currentColor" stroke="none"/><line x1="0" y1="-11" x2="0" y2="-6.5" stroke-width="0.85"/><line x1="0" y1="6.5" x2="0" y2="11" stroke-width="0.85"/>',
  crescent:
    '<path d="M3 -9 A9 9 0 1 0 3 9 A6.8 6.8 0 1 1 3 -9 Z" fill="currentColor" fill-opacity="0.32" stroke-width="0.95"/><path d="M8 -3 L9.5 0 L8 3 L6.5 0 Z" fill="currentColor" stroke="none"/>',
  triangle:
    '<polygon points="0,-10 9,7 -9,7" stroke-width="1"/><line x1="-11" y1="-1" x2="11" y2="-1" stroke-width="0.9"/><circle cx="0" cy="2" r="1.6" fill="currentColor" stroke="none"/>',
  planetary:
    '<circle cx="0" cy="-4" r="5" stroke-width="1"/><line x1="0" y1="1" x2="0" y2="11" stroke-width="1"/><line x1="-5.5" y1="6.5" x2="5.5" y2="6.5" stroke-width="0.95"/><path d="M-6 -10 Q0 -6 6 -10" stroke-width="0.85"/>',
  eclipse:
    '<circle r="7.5" stroke-width="0.95"/><circle cx="3" cy="0" r="4.5" stroke-width="0.8"/><line x1="0" y1="-12" x2="0" y2="12" stroke-width="0.85"/>',
  diamondStar:
    '<path d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="currentColor" fill-opacity="0.28" stroke-width="0.8"/>',
  dottedNode:
    '<circle r="2.2" fill="currentColor" stroke="none"/><circle r="6" stroke-width="0.7" stroke-dasharray="2 3"/>',
};

// Curving flamboyant flame sunburst (organic S-curve tongues radiating from a ring)
function buildFlameSun(cx, cy, ringR, outerR, count = 10, fillOpacity = '0.32') {
  const parts = [`<circle cx="${cx}" cy="${cy}" r="${ringR}" stroke-width="1.1"/>`];
  const span = outerR - ringR;
  const y0 = cy - ringR + 0.6;
  for (let i = 0; i < count; i++) {
    const isMajor = i % 2 === 0;
    const h = isMajor ? span : span * 0.68;
    const w = isMajor ? ringR * 0.42 : ringR * 0.3;
    parts.push(buildFlameTongue(cx, cy, y0, h, w, isMajor ? 1 : -1, (i * 360) / count, fillOpacity, '0.9'));
  }
  return parts.join('');
}

// Breaking-frame wavy solar corona tongues & arcane rim reliefs around r=186
function buildRimCoronaAndArcana() {
  const parts = [];

  // 12 major + 12 minor curving flame tongues breaking past the outer dial ring
  for (let i = 0; i < 24; i++) {
    const isMajor = i % 2 === 0;
    const isCardinal = i % 6 === 0;
    const h = isCardinal ? 44 : (isMajor ? 33 : 19);
    const w = isCardinal ? 11.5 : (isMajor ? 8.5 : 5.5);
    parts.push(
      buildFlameTongue(CX, CY, CY - 185, h, w, isMajor ? 1 : -1, i * 15, isMajor ? '0.26' : '0.18', isCardinal ? '1.1' : '0.85'),
    );
  }

  // Asymmetric broken outer astrolabe arc on the visible upper-left rim (250°..355°)
  parts.push(
    `<path d="M 74 344 A 216 216 0 0 1 258 65" stroke-width="0.85" stroke-dasharray="14 6 3 6" opacity="0.72"/>`,
    `<path d="M 52 296 A 229 229 0 0 1 214 60" stroke-width="0.6" opacity="0.48"/>`,
  );

  // Esoteric alchemical / occult glyphs floating along the broken outer rim
  const glyphs = [
    { deg: 318, r: 228, svg: OCCULT_GLYPHS.solarEye },
    { deg: 288, r: 224, svg: OCCULT_GLYPHS.crescent },
    { deg: 342, r: 226, svg: OCCULT_GLYPHS.triangle },
    { deg: 262, r: 220, svg: OCCULT_GLYPHS.planetary },
    { deg: 14, r: 226, svg: OCCULT_GLYPHS.eclipse },
    { deg: 302, r: 238, svg: OCCULT_GLYPHS.diamondStar },
    { deg: 330, r: 210, svg: OCCULT_GLYPHS.dottedNode },
  ];

  for (const g of glyphs) {
    const rad = ((g.deg - 90) * Math.PI) / 180;
    const gx = (CX + Math.cos(rad) * g.r).toFixed(1);
    const gy = (CY + Math.sin(rad) * g.r).toFixed(1);
    parts.push(`<g transform="translate(${gx} ${gy}) rotate(${g.deg})">${g.svg}</g>`);
  }

  return parts.join('');
}

function buildDialSvg() {
  const ticks = [];
  for (let i = 0; i < 60; i++) {
    const deg = i * 6;
    const isQuarter = i % 15 === 0;
    const isHour = i % 5 === 0;
    if (isQuarter) {
      ticks.push(
        `<path d="M${CX} 99 L${CX + 3.2} 108 L${CX} 115 L${CX - 3.2} 108 Z" fill="currentColor" stroke="none" transform="rotate(${deg} ${CX} ${CY})"/>`,
      );
    } else if (isHour) {
      ticks.push(
        `<line x1="${CX}" y1="101" x2="${CX}" y2="112" stroke-width="1.35" transform="rotate(${deg} ${CX} ${CY})"/>`,
      );
    } else {
      ticks.push(
        `<line x1="${CX}" y1="102.5" x2="${CX}" y2="107.5" stroke-width="0.7" opacity="0.55" transform="rotate(${deg} ${CX} ${CY})"/>`,
      );
    }
  }

  const guides = [0, 45, 90, 135]
    .map(deg => `<line x1="${CX}" y1="166" x2="${CX}" y2="394" stroke-width="0.55" opacity="${deg % 90 === 0 ? '0.35' : '0.2'}" transform="rotate(${deg} ${CX} ${CY})"/>`)
    .join('');

  const numerals = ROMAN_NUMERALS.map((num, idx) =>
    `<text x="${CX}" y="135" text-anchor="middle" dominant-baseline="central" font-size="18.5" font-weight="500" letter-spacing="0.08em" stroke="none" fill="currentColor" transform="rotate(${idx * 30} ${CX} ${CY})">${num}</text>`,
  ).join('');

  const innerDots = Array.from({ length: 12 }, (_, idx) => {
    const deg = idx * 30 + 15;
    return `<circle cx="${CX}" cy="158" r="1.25" fill="currentColor" stroke="none" opacity="0.65" transform="rotate(${deg} ${CX} ${CY})"/>`;
  }).join('');

  const dialGeometry = [
    buildRimCoronaAndArcana(),
    `<circle cx="${CX}" cy="${CY}" r="186" stroke-width="1.5"/>`,
    `<circle cx="${CX}" cy="${CY}" r="179" stroke-width="0.7" opacity="0.6"/>`,
    `<circle cx="${CX}" cy="${CY}" r="174" stroke-width="0.95" opacity="0.82"/>`,
    `<circle cx="${CX}" cy="${CY}" r="122" stroke-width="1.15" opacity="0.85"/>`,
    `<circle cx="${CX}" cy="${CY}" r="115" stroke-width="0.65" stroke-dasharray="2 5.5" opacity="0.62"/>`,
    `<circle cx="${CX}" cy="${CY}" r="82" stroke-width="0.65" opacity="0.4"/>`,
    guides,
    ticks.join(''),
    numerals,
    innerDots,
  ].join('');

  return [
    `<svg class="fg-clock-layer fg-clock-dial" viewBox="0 0 ${SIZE} ${SIZE}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`,
    buildCarvedLayers('fg-clock-dial-def', dialGeometry),
    '</svg>',
  ].join('');
}

function buildHandSvg(cls, markup) {
  return [
    '<div class="fg-clock-layer fg-clock-hand-light">',
    `<svg class="fg-clock-layer fg-clock-hand ${cls}" viewBox="0 0 ${SIZE} ${SIZE}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${markup}</svg>`,
    '</div>',
  ].join('');
}

// Shorter breaking-frame hour lance (r=228 past r=186 dial rim) with curving flame sun emblem
const HOUR_MARKUP = [
  `<path d="M280 52 L283.4 134 L285.8 176 L282.8 258 L280 332 L277.2 258 L274.2 176 L276.6 134 Z" fill="currentColor" fill-opacity="0.26" stroke-width="1.25"/>`,
  `<path d="M280 124 L283 174 L280 202 L277 174 Z" stroke-width="0.85"/>`,
  buildFlameSun(CX, 168, 7.5, 22, 8, '0.32'),
  `<circle cx="${CX}" cy="338" r="5" stroke-width="1.1"/>`,
].join('');

// Longer breaking-frame minute spear (r=268 far past dial rim) with flame sun & occult cross tail
const MINUTE_MARKUP = [
  `<path d="M280 12 L282.2 134 L282 232 L280 356 L278 232 L277.8 134 Z" fill="currentColor" fill-opacity="0.22" stroke-width="1.15"/>`,
  buildFlameSun(CX, 134, 6.2, 20, 10, '0.3'),
  `<path d="M280 356 L283.5 366 L280 374 L276.5 366 Z" fill="currentColor" fill-opacity="0.28" stroke-width="0.95"/>`,
  `<line x1="274" y1="366" x2="286" y2="366" stroke-width="0.85"/>`,
].join('');

const PIVOT_MARKUP = [
  buildFlameSun(CX, CY, 8.5, 19, 8, '0.26'),
  `<circle cx="${CX}" cy="${CY}" r="5.6" stroke-width="1.35" fill="currentColor" fill-opacity="0.32"/>`,
  `<circle cx="${CX}" cy="${CY}" r="2.2" fill="currentColor" stroke="none"/>`,
].join('');

export const ROMAN_CLOCK_HTML = [
  '<div class="fg-clock-bg" aria-hidden="true">',
  buildDialSvg(),
  buildHandSvg('fg-clock-hour', HOUR_MARKUP),
  buildHandSvg('fg-clock-minute', MINUTE_MARKUP),
  `<svg class="fg-clock-layer fg-clock-pivot" viewBox="0 0 ${SIZE} ${SIZE}" fill="none" stroke="currentColor" aria-hidden="true">${buildCarvedLayers('fg-clock-pivot-def', PIVOT_MARKUP)}</svg>`,
  '</div>',
].join('');
