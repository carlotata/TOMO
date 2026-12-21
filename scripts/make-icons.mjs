// Draws the Tomo app icons and the transparent Nib sprite (PNG) from the
// Nib sprite grid. Run: node scripts/make-icons.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'public');

const SPRITE = [
  '.......gg.......',
  '.....gggggg.....',
  '....gg.gg.gg....',
  '...rrrrrrrrrr...',
  '..rhrrrrrrrrrr..',
  '.rrrrrrrrrrrrrr.',
  '.rrccccccccccrr.',
  '.rrccccccccccrr.',
  '.rrccccccccccrr.',
  '.rrccccccccccrr.',
  '.rrcccckkccccrr.',
  '.rrrrrrrrrrrrrr.',
  '..rrrrrrrrrrrr..',
  '...drrrrrrrrd...',
  '....rr....rr....',
  '....dd....dd....',
];
const SPRITE_SIZE = SPRITE.length;
const PALETTE = {
  r: [0xc3, 0x30, 0x0f],
  d: [0x9d, 0x26, 0x0c],
  h: [0xff, 0xe7, 0xda],
  c: [0xff, 0xf9, 0xf2],
  k: [0x16, 0x21, 0x1b],
  g: [0x1d, 0x6b, 0x46],
};
// Extra ink pixels drawn over the grid: two eyes, and the mouth is the two k cells.
const EYES = [
  [5, 7, 2, 2],
  [9, 7, 2, 2],
];
const RED = [0xc3, 0x30, 0x0f];
const CREAM = [0xff, 0xf9, 0xf2];

function insideRoundRect(px, py, x, y, w, h, r) {
  if (px < x || py < y || px > x + w || py > y + h) return false;
  const cx = Math.min(Math.max(px, x + r), x + w - r);
  const cy = Math.min(Math.max(py, y + r), y + h - r);
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= r * r;
}

// Renders a 64x64 design (same geometry as icon.svg) at `size` with 4x4 supersampling.
function render(size, maskable) {
  return png(size, size, renderRgba(size, maskable));
}

function renderRgba(size, maskable) {
  const SS = 4;
  const scale = 64 / size;
  const rgba = Buffer.alloc(size * size * 4);
  const bg = maskable
    ? { x: 0, y: 0, w: 64, h: 64, r: 0 }
    : { x: 0, y: 0, w: 64, h: 64, r: 14 };
  const tile = maskable
    ? { x: 14, y: 14, w: 36, h: 36, r: 10 }
    : { x: 7, y: 7, w: 50, h: 50, r: 12 };
  const sp = maskable ? { s: 1.9, t: 19.7 } : { s: 2.6, t: 13.8 };
  const cellMap = new Map();
  SPRITE.forEach((row, y) =>
    row.split('').forEach((ch, x) => {
      if (ch !== '.') cellMap.set(x + ',' + y, PALETTE[ch]);
    })
  );
  const ink = [0x16, 0x21, 0x1b];
  EYES.forEach(([x, y, w, h]) => {
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) cellMap.set(xx + ',' + yy, ink);
  });

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const dx = (px + (sx + 0.5) / SS) * scale;
          const dy = (py + (sy + 0.5) / SS) * scale;
          let color = null;
          if (insideRoundRect(dx, dy, bg.x, bg.y, bg.w, bg.h, bg.r)) color = RED;
          if (insideRoundRect(dx, dy, tile.x, tile.y, tile.w, tile.h, tile.r)) color = CREAM;
          const nx = (dx - sp.t) / sp.s;
          const ny = (dy - sp.t) / sp.s;
          if (nx >= 0 && ny >= 0 && nx < SPRITE_SIZE && ny < SPRITE_SIZE) {
            const cx = Math.floor(nx);
            const cy = Math.floor(ny);
            const cell = cellMap.get(cx + ',' + cy);
            if (cell) color = cell;
          }
          if (color) {
            r += color[0]; g += color[1]; b += color[2]; a += 1;
          }
        }
      }
      const n = SS * SS;
      const i = (py * size + px) * 4;
      if (a === 0) {
        rgba[i] = 0; rgba[i + 1] = 0; rgba[i + 2] = 0; rgba[i + 3] = 0;
      } else {
        rgba[i] = Math.round(r / a);
        rgba[i + 1] = Math.round(g / a);
        rgba[i + 2] = Math.round(b / a);
        rgba[i + 3] = Math.round((a / n) * 255);
      }
    }
  }
  return rgba;
}

// Single-image 32-bit ICO (BITMAPINFOHEADER, bottom-up BGRA plus a 1-bit mask),
// so old clients that only ask for /favicon.ico get a real icon.
function ico(size) {
  const rgba = renderRgba(size, false);
  const rowBytes = size * 4;
  const xor = Buffer.alloc(rowBytes * size);
  for (let y = 0; y < size; y++) {
    const src = y * rowBytes;
    const dst = (size - 1 - y) * rowBytes;
    for (let x = 0; x < size; x++) {
      const i = src + x * 4;
      const o = dst + x * 4;
      xor[o] = rgba[i + 2];
      xor[o + 1] = rgba[i + 1];
      xor[o + 2] = rgba[i];
      xor[o + 3] = rgba[i + 3];
    }
  }
  const maskRow = Math.ceil(size / 32) * 4;
  const mask = Buffer.alloc(maskRow * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (rgba[(y * size + x) * 4 + 3] === 0) {
        const o = (size - 1 - y) * maskRow + (x >> 3);
        mask[o] |= 0x80 >> (x & 7);
      }
    }
  }
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeInt32LE(size * 2, 8); // XOR data plus the AND mask
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  header.writeUInt32LE(xor.length + mask.length, 20);
  const image = Buffer.concat([header, xor, mask]);
  const dir = Buffer.alloc(6);
  dir.writeUInt16LE(1, 2);
  dir.writeUInt16LE(1, 4);
  const entry = Buffer.alloc(16);
  entry[0] = size;
  entry[1] = size;
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(image.length, 8);
  entry.writeUInt32LE(22, 12);
  return Buffer.concat([dir, entry, image]);
}

// Minimal RGBA PNG writer.
function png(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body) >>> 0);
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function crc32(buf) {
  let c;
  let crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// Transparent PNG export of the pixel sprite, matching src/lib/Nib.jsx.
function renderNib(size) {
  const cell = Math.floor(size / 16);
  const offset = Math.floor((size - cell * SPRITE_SIZE) / 2);
  const rgba = Buffer.alloc(size * size * 4);
  const ink = [0x16, 0x21, 0x1b];
  const cellMap = new Map();
  SPRITE.forEach((row, y) =>
    row.split('').forEach((ch, x) => {
      if (ch !== '.') cellMap.set(x + ',' + y, PALETTE[ch]);
    })
  );
  // Eyes are two 2x2 ink blocks, same as the SVG component.
  [[4, 7], [8, 7]].forEach(([ex, ey]) => {
    for (let yy = ey; yy < ey + 2; yy++)
      for (let xx = ex; xx < ex + 2; xx++) cellMap.set(xx + ',' + yy, ink);
  });
  for (let cy = 0; cy < SPRITE_SIZE; cy++) {
    for (let cx = 0; cx < SPRITE_SIZE; cx++) {
      const color = cellMap.get(cx + ',' + cy);
      if (!color) continue;
      const x0 = offset + cx * cell;
      const y0 = offset + cy * cell;
      for (let py = y0; py < y0 + cell; py++) {
        for (let px = x0; px < x0 + cell; px++) {
          const i = (py * size + px) * 4;
          rgba[i] = color[0];
          rgba[i + 1] = color[1];
          rgba[i + 2] = color[2];
          rgba[i + 3] = 255;
        }
      }
    }
  }
  return png(size, size, rgba);
}

mkdirSync(out, { recursive: true });
const nib = renderNib(512);
writeFileSync(join(out, 'nib.png'), nib);
console.log('nib.png', '512x512 (transparent RGBA)', nib.length + ' bytes');
const jobs = [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-192.png', 192, true],
  ['icon-maskable-512.png', 512, true],
  ['apple-touch-icon.png', 180, true],
];
for (const [name, size, maskable] of jobs) {
  const data = render(size, maskable);
  writeFileSync(join(out, name), data);
  console.log(name, size + 'x' + size, data.length + ' bytes');
}

// Fallback icon for clients that request /favicon.ico directly.
const favicon = ico(32);
writeFileSync(join(out, 'favicon.ico'), favicon);
console.log('favicon.ico', '32x32', favicon.length + ' bytes');

// ---------- Android launcher icons and splash screens ----------
const ANDROID_RES = join(here, '..', 'android', 'app', 'src', 'main', 'res');

function renderAndroidIcon(size, maskable, transparentBg) {
  const SS = 4;
  const scale = 64 / size;
  const rgba = Buffer.alloc(size * size * 4);
  const bg = maskable
    ? { x: 0, y: 0, w: 64, h: 64, r: 0 }
    : { x: 0, y: 0, w: 64, h: 64, r: 14 };
  const tile = maskable
    ? { x: 14, y: 14, w: 36, h: 36, r: 10 }
    : { x: 7, y: 7, w: 50, h: 50, r: 12 };
  const sp = maskable ? { s: 1.9, t: 19.7 } : { s: 2.6, t: 13.8 };
  const cellMap = new Map();
  SPRITE.forEach((row, y) =>
    row.split('').forEach((ch, x) => {
      if (ch !== '.') cellMap.set(x + ',' + y, PALETTE[ch]);
    })
  );
  const ink = [0x16, 0x21, 0x1b];
  EYES.forEach(([x, y, w, h]) => {
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) cellMap.set(xx + ',' + yy, ink);
  });

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0, count = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const dx = (px + (sx + 0.5) / SS) * scale;
          const dy = (py + (sy + 0.5) / SS) * scale;
          let color = null;
          if (!transparentBg && insideRoundRect(dx, dy, bg.x, bg.y, bg.w, bg.h, bg.r)) color = RED;
          if (insideRoundRect(dx, dy, tile.x, tile.y, tile.w, tile.h, tile.r)) color = CREAM;
          const nx = (dx - sp.t) / sp.s;
          const ny = (dy - sp.t) / sp.s;
          if (nx >= 0 && ny >= 0 && nx < SPRITE_SIZE && ny < SPRITE_SIZE) {
            const cx = Math.floor(nx);
            const cy = Math.floor(ny);
            const cell = cellMap.get(cx + ',' + cy);
            if (cell) color = cell;
          }
          if (color) {
            r += color[0]; g += color[1]; b += color[2]; a += 1; count += 1;
          }
        }
      }
      const i = (py * size + px) * 4;
      if (count === 0) {
        rgba[i] = 0; rgba[i + 1] = 0; rgba[i + 2] = 0; rgba[i + 3] = 0;
      } else {
        rgba[i] = Math.round(r / count);
        rgba[i + 1] = Math.round(g / count);
        rgba[i + 2] = Math.round(b / count);
        rgba[i + 3] = Math.round((count / (SS * SS)) * 255);
      }
    }
  }
  return png(size, size, rgba);
}

function renderSplash(width, height) {
  const rgba = Buffer.alloc(width * height * 4);
  // Tomato background.
  for (let i = 0; i < width * height; i++) {
    rgba[i * 4] = 0xc3;
    rgba[i * 4 + 1] = 0x30;
    rgba[i * 4 + 2] = 0x0f;
    rgba[i * 4 + 3] = 255;
  }
  // Draw Nib centered, scaled to ~22% of the shorter side.
  const minSide = Math.min(width, height);
  const cell = Math.max(1, Math.floor(minSide * 0.22 / SPRITE_SIZE));
  const spriteW = cell * SPRITE_SIZE;
  const spriteH = cell * SPRITE_SIZE;
  const offsetX = Math.floor((width - spriteW) / 2);
  const offsetY = Math.floor((height - spriteH) / 2);
  const cellMap = new Map();
  SPRITE.forEach((row, y) =>
    row.split('').forEach((ch, x) => {
      if (ch !== '.') cellMap.set(x + ',' + y, PALETTE[ch]);
    })
  );
  const ink = [0x16, 0x21, 0x1b];
  [[4, 7], [8, 7]].forEach(([ex, ey]) => {
    for (let yy = ey; yy < ey + 2; yy++)
      for (let xx = ex; xx < ex + 2; xx++) cellMap.set(xx + ',' + yy, ink);
  });
  for (let cy = 0; cy < SPRITE_SIZE; cy++) {
    for (let cx = 0; cx < SPRITE_SIZE; cx++) {
      const color = cellMap.get(cx + ',' + cy);
      if (!color) continue;
      for (let py = 0; py < cell; py++) {
        for (let px = 0; px < cell; px++) {
          const x = offsetX + cx * cell + px;
          const y = offsetY + cy * cell + py;
          if (x < 0 || y < 0 || x >= width || y >= height) continue;
          const i = (y * width + x) * 4;
          rgba[i] = color[0];
          rgba[i + 1] = color[1];
          rgba[i + 2] = color[2];
          rgba[i + 3] = 255;
        }
      }
    }
  }
  return png(width, height, rgba);
}

const iconSizes = [
  ['mdpi', 48],
  ['hdpi', 72],
  ['xhdpi', 96],
  ['xxhdpi', 144],
  ['xxxhdpi', 192],
];
for (const [density, size] of iconSizes) {
  const dir = join(ANDROID_RES, `mipmap-${density}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'ic_launcher.png'), renderAndroidIcon(size, false, false));
  writeFileSync(join(dir, 'ic_launcher_round.png'), renderAndroidIcon(size, true, false));
  const fgSize = Math.round(size * 108 / 48);
  writeFileSync(join(dir, 'ic_launcher_foreground.png'), renderAndroidIcon(fgSize, true, true));
  console.log('android icon', density, size);
}

const splashJobs = [
  ['drawable/splash.png', 480, 320],
  ['drawable-land-mdpi/splash.png', 480, 320],
  ['drawable-land-hdpi/splash.png', 800, 480],
  ['drawable-land-xhdpi/splash.png', 1280, 720],
  ['drawable-land-xxhdpi/splash.png', 1600, 960],
  ['drawable-land-xxxhdpi/splash.png', 1920, 1280],
  ['drawable-port-mdpi/splash.png', 320, 480],
  ['drawable-port-hdpi/splash.png', 480, 800],
  ['drawable-port-xhdpi/splash.png', 720, 1280],
  ['drawable-port-xxhdpi/splash.png', 960, 1600],
  ['drawable-port-xxxhdpi/splash.png', 1280, 1920],
];
for (const [rel, w, h] of splashJobs) {
  const full = join(ANDROID_RES, rel);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, renderSplash(w, h));
  console.log('android splash', rel, w, h);
}

// Update adaptive icon background color to tomato.
import { writeFileSync as _w } from 'node:fs';
_w(join(ANDROID_RES, 'values', 'ic_launcher_background.xml'),
  '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#C3300F</color>\n</resources>\n');
console.log('android background color updated');
