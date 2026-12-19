// Downloads the Twemoji SVGs used by the Kitchen image style into
// public/ingredients/ and writes simple flat SVG pictograms for items with no
// matching emoji. Run once after changing ingredient ids. Each ingredient is
// a standalone SVG in public/ingredients/, so there is no sprite to rebuild.
//
// Twemoji graphics are licensed CC-BY 4.0 (https://github.com/twitter/twemoji).
// See public/ingredients/ATTRIBUTION.txt.

import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const OUT = path.resolve('public/ingredients');
const BASE = 'https://raw.githubusercontent.com/twitter/twemoji/master/assets/svg/';

const TWEMOJI = {
  onion: '1f9c5',
  'spring onion': '1f33f',
  tomato: '1f345',
  'bell pepper': '1fad1',
  garlic: '1f9c4',
  chilli: '1f336',
  avocado: '1f951',
  spinach: '1f96c',
  broccoli: '1f966',
  potato: '1f954',
  'sweet potato': '1f360',
  carrot: '1f955',
  mushroom: '1f344',
  cucumber: '1f952',
  corn: '1f33d',
  lemon: '1f34b',
  banana: '1f34c',
  apple: '1f34e',
  orange: '1f34a',
  mango: '1f96d',
  strawberry: '1f353',
  egg: '1f95a',
  milk: '1f95b',
  butter: '1f9c8',
  cheese: '1f9c0',
  chicken: '1f357',
  beef: '1f969',
  bacon: '1f953',
  sausage: '1f32d',
  shrimp: '1f990',
  tuna: '1f41f',
  salmon: '1f41f',
  rice: '1f35a',
  pasta: '1f35d',
  noodles: '1f35c',
  bread: '1f35e',
  oats: '1f33e',
  tortilla: '1f32f',
  bean: '1fad8',
  chickpea: '1fad8',
  'coconut milk': '1f965',
  'peanut butter': '1f95c',
  honey: '1f36f',
  stock: '1f372',
  parsley: '1f340',
  coriander: '1f343',
  basil: '1f33f',
  oregano: '1f33f',
  'olive oil': '1fad2',
  salt: '1f9c2',
};

function svgWrap(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body}</svg>\n`;
}

function bottle({ fill, cap = '#16211b', label = '#fff9f2', labelMark = '#c3300f' }) {
  return svgWrap(`
  <rect x="27" y="6" width="10" height="8" rx="1.5" fill="${cap}"/>
  <path d="M26 14h12v6c0 2 6 5 6 11v22a5 5 0 0 1-5 5H25a5 5 0 0 1-5-5V31c0-6 6-9 6-11v-6z" fill="${fill}" stroke="#16211b" stroke-width="2.4" stroke-linejoin="round"/>
  <rect x="24" y="32" width="16" height="14" rx="1.5" fill="${label}"/>
  <rect x="28" y="36" width="8" height="2.4" rx="1.2" fill="${labelMark}"/>
  <rect x="28" y="40.5" width="5" height="2" rx="1" fill="#16211b"/>`);
}

function jar({ fill, label = '#fff9f2', lid = '#16211b', mark = '#c3300f' }) {
  return svgWrap(`
  <rect x="20" y="8" width="24" height="8" rx="2" fill="${lid}"/>
  <rect x="16" y="16" width="32" height="40" rx="6" fill="${fill}" stroke="#16211b" stroke-width="2.4"/>
  <rect x="20" y="28" width="24" height="16" rx="2" fill="${label}"/>
  <circle cx="32" cy="36" r="4" fill="${mark}"/>`);
}

function bag({ fill, mark = '#c3300f' }) {
  return svgWrap(`
  <path d="M22 8h20l-3 8h-14l-3-8z" fill="#fff9f2" stroke="#16211b" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M19 16h26l4 34a5 5 0 0 1-5 6H20a5 5 0 0 1-5-6l4-34z" fill="${fill}" stroke="#16211b" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M25 36h14M25 42h10" stroke="${mark}" stroke-width="3" stroke-linecap="round"/>`);
}

function cup({ fill, band = '#c3300f' }) {
  return svgWrap(`
  <path d="M18 18h28l-3 34a5 5 0 0 1-5 4.5H26a5 5 0 0 1-5-4.5L18 18z" fill="${fill}" stroke="#16211b" stroke-width="2.4" stroke-linejoin="round"/>
  <rect x="15" y="12" width="34" height="7" rx="2" fill="#fff9f2" stroke="#16211b" stroke-width="2.4"/>
  <path d="M20 32h24" stroke="${band}" stroke-width="5"/>`);
}

function carton({ fill }) {
  return svgWrap(`
  <path d="M20 22 32 8l12 14v34H20V22z" fill="${fill}" stroke="#16211b" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M20 22h24M32 8v14" stroke="#16211b" stroke-width="2.4"/>
  <rect x="25" y="32" width="14" height="12" rx="1.5" fill="#fff9f2"/>
  <path d="M28 38h8" stroke="#c3300f" stroke-width="3" stroke-linecap="round"/>`);
}

// Flat Tomo pictograms for items with no single Twemoji glyph. Drawn in the
// same simple shapes and ink outline as the bottle, jar, bag and cup set.
function podPile({ fill, dot = '#fff9f2', count = 3 }) {
  const pods = [];
  for (let i = 0; i < count; i += 1) {
    const x = 12 + i * 14;
    const y = 20 + (i % 2) * 8;
    pods.push(
      `<path d="M${x} ${y + 8}c0-8 6-14 14-12 4 1 6 4 6 8 0 2-2 4-5 4-6 0-9 4-9 8 0-6-6-6-6-8z" fill="${fill}" stroke="#16211b" stroke-width="2.4" stroke-linejoin="round"/>`,
      `<circle cx="${x + 9}" cy="${y + 7}" r="2" fill="${dot}"/>`
    );
  }
  return svgWrap(pods.join(''));
}

function leaf({ fill, vein = '#1d6b46' }) {
  return svgWrap(`
  <path d="M30 56c-14-4-20-18-14-32 4-9 12-14 18-16 6 8 8 22 2 34-2 6-4 11-6 14z" fill="${fill}" stroke="#16211b" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M30 52c2-12 4-24 5-38M31 40c-4-2-7-6-8-11M33 34c4-2 7-5 9-9M31 46c4 0 7-2 10-5" fill="none" stroke="${vein}" stroke-width="2.2" stroke-linecap="round"/>`);
}

function root({ fill, sprout = '#4e8c3a' }) {
  return svgWrap(`
  <path d="M18 26c6-6 22-6 28 0 4 6 2 20-6 28-4 4-12 4-16 0-8-8-10-22-6-28z" fill="${fill}" stroke="#16211b" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M25 24c-2-6 0-10 4-14M32 24c0-6 2-10 4-14M38 25c2-4 4-7 8-9" fill="none" stroke="${sprout}" stroke-width="3" stroke-linecap="round"/>
  <path d="M23 36c4 2 10 2 15 0M25 44c3 2 9 2 12 0" fill="none" stroke="#16211b" stroke-width="1.8" stroke-linecap="round" opacity="0.35"/>`);
}

const CUSTOM = {
  yogurt: cup({ fill: '#fff9f2', band: '#eaf3ec' }),
  cream: carton({ fill: '#fff9f2' }),
  flour: bag({ fill: '#f2f4ef' }),
  paprika: jar({ fill: '#c3300f', lid: '#9d260c', mark: '#fff9f2' }),
  'curry powder': jar({ fill: '#ffe7da', mark: '#c3300f' }),
  'soy sauce': bottle({ fill: '#3b463e', label: '#fff9f2', labelMark: '#c3300f' }),
  'sesame oil': bottle({ fill: '#9d260c', label: '#fff9f2', labelMark: '#16211b' }),
  'cooking oil': bottle({ fill: '#ffe7da', label: '#fff9f2', labelMark: '#1d6b46' }),
  vinegar: bottle({ fill: '#f2f4ef', label: '#fff9f2', labelMark: '#16211b' }),
  mustard: jar({ fill: '#ffe7da', lid: '#9d260c', mark: '#9d260c' }),
  mayonnaise: jar({ fill: '#fff9f2', lid: '#c3300f', mark: '#c3300f' }),
  ketchup: bottle({ fill: '#c3300f', cap: '#9d260c', label: '#fff9f2', labelMark: '#1d6b46' }),
  'tomato paste': jar({ fill: '#c3300f', lid: '#16211b', mark: '#fff9f2' }),
  turmeric: jar({ fill: '#e8b93c', lid: '#16211b', mark: '#9d260c' }),
  cinnamon: svgWrap(`
  <rect x="14" y="20" width="36" height="8" rx="4" transform="rotate(-12 32 24)" fill="#b06a3b" stroke="#16211b" stroke-width="2.4"/>
  <rect x="14" y="32" width="36" height="8" rx="4" transform="rotate(-12 32 36)" fill="#b06a3b" stroke="#16211b" stroke-width="2.4"/>
  <rect x="16" y="44" width="32" height="8" rx="4" transform="rotate(-12 32 48)" fill="#c98a57" stroke="#16211b" stroke-width="2.4"/>`),
  'black pepper': svgWrap(`
  <path d="M22 20h20l4 32a5 5 0 0 1-5 6H23a5 5 0 0 1-5-6l4-32z" fill="#3b463e" stroke="#16211b" stroke-width="2.4" stroke-linejoin="round"/>
  <rect x="21" y="10" width="22" height="10" rx="3" fill="#16211b"/>
  <circle cx="27" cy="13" r="1.3" fill="#fff9f2"/><circle cx="32" cy="13" r="1.3" fill="#fff9f2"/><circle cx="37" cy="13" r="1.3" fill="#fff9f2"/>
  <rect x="25" y="32" width="14" height="10" rx="1.5" fill="#fff9f2"/>`),
  sugar: svgWrap(`
  <path d="M14 38h36l-4 16H18l-4-16z" fill="#f2f4ef" stroke="#16211b" stroke-width="2.4" stroke-linejoin="round"/>
  <rect x="20" y="22" width="12" height="12" rx="1.5" fill="#fff9f2" stroke="#16211b" stroke-width="2.4"/>
  <rect x="33" y="24" width="11" height="11" rx="1.5" fill="#fff9f2" stroke="#16211b" stroke-width="2.4"/>
  <rect x="27" y="12" width="11" height="11" rx="1.5" fill="#fff9f2" stroke="#16211b" stroke-width="2.4"/>`),
  peas: podPile({ fill: '#6cae4a', dot: '#eaf3ec', count: 3 }),
  'green beans': svgWrap(`
  <path d="M10 44c10-18 26-30 42-32-2 16-12 30-28 36-6 2-12 2-14-4z" fill="#6cae4a" stroke="#16211b" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M16 42c10-12 22-22 32-27" fill="none" stroke="#1d6b46" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="22" cy="38" r="2" fill="#fff9f2"/><circle cx="30" cy="32" r="2" fill="#fff9f2"/><circle cx="38" cy="25" r="2" fill="#fff9f2"/>`),
  cabbage: svgWrap(`
  <circle cx="32" cy="34" r="22" fill="#8cc66a" stroke="#16211b" stroke-width="2.4"/>
  <path d="M32 12c-10 10-12 26-4 44M32 12c10 10 12 26 4 44M12 34c8 2 12 8 12 18M52 34c-8 2-12 8-12 18" fill="none" stroke="#1d6b46" stroke-width="2.4" stroke-linecap="round"/>`),
  zucchini: svgWrap(`
  <path d="M10 46c4-12 18-26 34-32 6-2 10 2 10 8-4 14-18 28-34 32-6 2-12-2-10-8z" fill="#4e8c3a" stroke="#16211b" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M55 15c2-5 4-8 7-10M54 14c-3-2-6-3-9-3" fill="none" stroke="#1d6b46" stroke-width="3" stroke-linecap="round"/>
  <path d="M20 44c8-8 18-18 28-24" fill="none" stroke="#a6d388" stroke-width="2.4" stroke-linecap="round"/>`),
  celery: root({ fill: '#a6d388', sprout: '#4e8c3a' }),
  lettuce: leaf({ fill: '#8cc66a', vein: '#1d6b46' }),
  ginger: root({ fill: '#d9b36c', sprout: '#6cae4a' }),
  lime: svgWrap(`
  <circle cx="32" cy="34" r="20" fill="#7cb342" stroke="#16211b" stroke-width="2.4"/>
  <path d="M32 34 20 22M32 34l16-4M32 34l-4 14M32 34l12 10" fill="none" stroke="#eaf3ec" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M44 16c3-3 7-5 11-5" fill="none" stroke="#1d6b46" stroke-width="3" stroke-linecap="round"/>`),
  tofu: svgWrap(`
  <rect x="12" y="20" width="40" height="28" rx="4" fill="#fff9f2" stroke="#16211b" stroke-width="2.4"/>
  <path d="M12 30h40M28 20v28" fill="none" stroke="#c5cdc4" stroke-width="2"/>
  <rect x="18" y="34" width="6" height="4" rx="1" fill="#ffe7da"/>
  <path d="M44 16c2-4 6-6 10-6" fill="none" stroke="#1d6b46" stroke-width="3" stroke-linecap="round"/>`),
  pork: svgWrap(`
  <path d="M12 34c2-12 12-20 24-20 12 0 20 8 20 18 0 12-10 20-24 20-12 0-22-6-20-18z" fill="#f1a6a0" stroke="#16211b" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M22 28c6-4 14-4 20 0M24 38c6 4 14 4 20 0" fill="none" stroke="#fff9f2" stroke-width="4" stroke-linecap="round"/>
  <circle cx="24" cy="28" r="3" fill="#fff9f2"/>`),
};

const fileFor = (id) => `${id.replace(/\s+/g, '-')}.svg`;

await mkdir(OUT, { recursive: true });
for (const name of await readdir(OUT)) {
  if (name.endsWith('.svg')) await rm(path.join(OUT, name));
}
let downloaded = 0;
for (const [id, code] of Object.entries(TWEMOJI)) {
  const response = await fetch(`${BASE}${code}.svg`);
  if (!response.ok) throw new Error(`Failed ${id} (${code}): ${response.status}`);
  const text = await response.text();
  await writeFile(path.join(OUT, fileFor(id)), text, 'utf8');
  downloaded += 1;
}
for (const [id, text] of Object.entries(CUSTOM)) {
  await writeFile(path.join(OUT, fileFor(id)), text, 'utf8');
}
await writeFile(
  path.join(OUT, 'ATTRIBUTION.txt'),
  'Food icons in this folder come from Twemoji (https://github.com/twitter/twemoji),\n' +
    'licensed CC-BY 4.0 (https://creativecommons.org/licenses/by/4.0/).\n' +
    'Simple bottle, jar, bag, cup and vegetable pictograms were drawn for Tomo.\n',
  'utf8'
);
console.log(`Wrote ${downloaded} Twemoji SVGs and ${Object.keys(CUSTOM).length} custom SVGs to public/ingredients/`);
