import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'public/ingredients';
const names = readdirSync(dir)
  .filter((name) => name.endsWith('.svg') && name !== 'sprite.svg')
  .sort();

const symbols = names.map((name) => {
  const id = name.replace(/\.svg$/, '');
  const raw = readFileSync(join(dir, name), 'utf8');
  const viewBoxMatch = raw.match(/viewBox="([^"]+)"/);
  const viewBox = viewBoxMatch ? viewBoxMatch[1] : '0 0 36 36';
  const inner = raw
    .replace(/^[\s\S]*?<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '')
    .trim();
  return `  <symbol id="${id}" viewBox="${viewBox}">\n    ${inner}\n  </symbol>`;
});

const sprite = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" style="display:none">\n${symbols.join('\n')}\n</svg>\n`;

writeFileSync(join(dir, 'sprite.svg'), sprite);
console.log(`Wrote ${names.length} symbols to ${dir}/sprite.svg`);
