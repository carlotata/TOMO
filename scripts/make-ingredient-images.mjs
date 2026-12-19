// Downloads the Twemoji SVGs used by the Kitchen image style into
// public/ingredients/ and writes a few simple flat SVG pictograms for items
// with no matching emoji. Run once after changing ingredient ids.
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
  lemon: '1f34b',
  banana: '1f34c',
  egg: '1f95a',
  milk: '1f95b',
  butter: '1f9c8',
  cheese: '1f9c0',
  chicken: '1f357',
  tuna: '1f41f',
  rice: '1f35a',
  pasta: '1f35d',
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
    'Simple bottle, jar, bag and cup pictograms were drawn for Tomo.\n',
  'utf8'
);
console.log(`Wrote ${downloaded} Twemoji SVGs and ${Object.keys(CUSTOM).length} custom SVGs to public/ingredients/`);
