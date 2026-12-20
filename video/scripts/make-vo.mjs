// Voice-over through Microsoft Edge neural voices (realistic, free, no key).
// Requires the `edge-tts` CLI (pip install edge-tts). Falls back instructions
// if it is missing. Run with: node scripts/make-vo.mjs
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public", "audio");
mkdirSync(outDir, { recursive: true });

const EDGE_TTS = existsSync(
  "C:/Users/carlo/AppData/Local/Python/pythoncore-3.14-64/Scripts/edge-tts"
)
  ? "C:/Users/carlo/AppData/Local/Python/pythoncore-3.14-64/Scripts/edge-tts"
  : "edge-tts";

const LINES = [
  ["vo-1", "Half-empty fridge? Tomo starts with what you have."],
  ["vo-2", "Tick your kitchen. Seventy-seven ingredients, saved right on your device."],
  ["vo-3", "Roll a cooking style. Nib writes the whole meal: amounts, timings, steps."],
  ["vo-4", "No account. Works offline. And the cook timer is built in."],
  ["vo-5", "Tomo. Cook from what you have. Free on the web and on Android."],
];

const VOICE = "en-US-AriaNeural";

for (const [name, text] of LINES) {
  const target = join(outDir, `${name}.mp3`);
  execFileSync(
    EDGE_TTS,
    ["-t", text, "-v", VOICE, "--write-media", target, "--no-progress"],
    { stdio: "ignore" }
  );
  console.log(`${name}.mp3 written`);
}
