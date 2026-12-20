// Voice-over through the Google Translate speech voice (no key). It sounds
// much more natural than the built-in Windows voice.
// Run with: node scripts/make-vo.mjs
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public", "audio");
mkdirSync(outDir, { recursive: true });

const LINES = [
  ["vo-1", "Half-empty fridge? Tomo starts with what you have."],
  ["vo-2", "Tick your kitchen. Seventy-seven ingredients, saved right on your device."],
  ["vo-3", "Roll a cooking style. Nib writes the whole meal: amounts, timings, steps."],
  ["vo-4", "No account. Works offline. And the cook timer is built in."],
  ["vo-5", "Tomo. Cook from what you have. Free on the web and on Android."],
];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

for (const [name, text] of LINES) {
  const url =
    "https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=" +
    encodeURIComponent(text);
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
    },
  });
  if (!res.ok) throw new Error(`${name}: speech request failed (${res.status})`);
  const type = res.headers.get("content-type") || "";
  if (!type.includes("audio")) throw new Error(`${name}: unexpected reply (${type})`);
  const audio = Buffer.from(await res.arrayBuffer());
  writeFileSync(join(outDir, `${name}.mp3`), audio);
  console.log(`${name}.mp3 ${(audio.length / 1024).toFixed(0)} KB`);
  await wait(400);
}

const ffprobe = join(
  root,
  "node_modules",
  "@remotion",
  "compositor-win32-x64-msvc",
  "ffprobe.exe"
);
if (existsSync(ffprobe)) {
  for (const [name] of LINES) {
    const out = execFileSync(ffprobe, [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      join(outDir, `${name}.mp3`),
    ]);
    console.log(`${name}: ${Number(out.toString().trim()).toFixed(2)}s`);
  }
}
