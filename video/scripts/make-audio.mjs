// Builds the promo audio: procedural BGM and SFX, plus Windows SAPI voice-over.
// Run with: node scripts/make-audio.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public", "audio");
mkdirSync(outDir, { recursive: true });

const RATE = 44100;

function writeWav(path, channels, sampleRate = RATE) {
  const left = channels[0];
  const right = channels[1] ?? channels[0];
  const frames = left.length;
  const buffer = Buffer.alloc(44 + frames * 4);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + frames * 4, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(2, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 4, 28);
  buffer.writeUInt16LE(4, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(frames * 4, 40);
  for (let i = 0; i < frames; i += 1) {
    const l = Math.max(-1, Math.min(1, left[i] ?? 0));
    const r = Math.max(-1, Math.min(1, right[i] ?? 0));
    buffer.writeInt16LE(Math.round(l * 32000), 44 + i * 4);
    buffer.writeInt16LE(Math.round(r * 32000), 46 + i * 4);
  }
  writeFileSync(path, buffer);
}

const silence = (seconds) => new Float32Array(Math.round(seconds * RATE));

function noise(duration) {
  const out = silence(duration);
  for (let i = 0; i < out.length; i += 1) out[i] = Math.random() * 2 - 1;
  return out;
}

function env(t, attack, decay) {
  if (t < attack) return t / attack;
  return Math.exp(-(t - attack) / decay);
}

function addNote(buffer, start, duration, freq, amp, decay = 0.18) {
  const startIndex = Math.floor(start * RATE);
  const total = Math.floor(duration * RATE);
  for (let i = 0; i < total; i += 1) {
    const t = i / RATE;
    const value = Math.sin(2 * Math.PI * freq * t) * env(t, 0.006, decay);
    const index = startIndex + i;
    if (index < buffer.length) buffer[index] += value * amp;
  }
}

function makePop() {
  const out = silence(0.22);
  addNote(out, 0, 0.2, 760, 0.5, 0.045);
  addNote(out, 0.01, 0.2, 1140, 0.25, 0.04);
  return out;
}

function makeTap() {
  const out = silence(0.1);
  const n = noise(0.1);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = n[i] * Math.exp(-i / (RATE * 0.012)) * 0.35;
  }
  addNote(out, 0, 0.08, 2100, 0.22, 0.012);
  return out;
}

function makeWhoosh() {
  const out = silence(0.55);
  const n = noise(0.55);
  let lp = 0;
  for (let i = 0; i < out.length; i += 1) {
    const t = i / out.length;
    const cutoff = 0.02 + t * 0.12;
    lp += cutoff * (n[i] - lp);
    out[i] = lp * Math.sin(Math.PI * t) * 1.4;
  }
  return out;
}

function makeChime() {
  const out = silence(0.9);
  [523.25, 659.25, 783.99].forEach((freq, index) => {
    addNote(out, 0.02 + index * 0.075, 0.7, freq, 0.24, 0.22);
  });
  return out;
}

function makeLock() {
  const out = silence(0.5);
  addNote(out, 0, 0.4, 96, 0.65, 0.09);
  addNote(out, 0.01, 0.3, 190, 0.3, 0.05);
  const n = noise(0.12);
  for (let i = 0; i < n.length; i += 1) {
    out[i + Math.floor(0.02 * RATE)] += n[i] * Math.exp(-i / (RATE * 0.03)) * 0.3;
  }
  return out;
}

function makeBgm(seconds = 32) {
  const total = Math.floor(seconds * RATE);
  const left = new Float32Array(total);
  const right = new Float32Array(total);
  const bpm = 96;
  const beat = 60 / bpm;
  const bars = Math.ceil(seconds / (beat * 4));
  // Cmaj7, Am7, Fmaj7, G7 voicings (warm, no low mud).
  const chords = [
    [261.63, 329.63, 392.0, 493.88],
    [220.0, 261.63, 329.63, 392.0],
    [174.61, 261.63, 329.63, 440.0],
    [196.0, 246.94, 329.63, 392.0],
  ];
  const roots = [65.41, 55.0, 43.65, 49.0];

  for (let bar = 0; bar < bars; bar += 1) {
    const chord = chords[bar % chords.length];
    const root = roots[bar % roots.length];
    const barStart = bar * beat * 4;
    // Plucked arpeggio on eighth notes.
    for (let step = 0; step < 8; step += 1) {
      const note = chord[(step + bar) % chord.length] * (step >= 4 ? 2 : 1);
      const start = barStart + step * beat * 0.5;
      addNote(left, start, 0.45, note, 0.055, 0.14);
      addNote(right, start + 0.012, 0.45, note, 0.05, 0.14);
    }
    // Soft bass on beats 1 and 3.
    [0, 2].forEach((step) => {
      const start = barStart + step * beat;
      addNote(left, start, beat * 1.6, root, 0.16, 0.55);
      addNote(right, start, beat * 1.6, root, 0.16, 0.55);
    });
    // Shaker on eighths.
    for (let step = 0; step < 8; step += 1) {
      const start = barStart + step * beat * 0.5;
      const n = noise(0.06);
      const startIndex = Math.floor(start * RATE);
      for (let i = 0; i < n.length; i += 1) {
        const v = n[i] * Math.exp(-i / (RATE * 0.011)) * (step % 2 ? 0.012 : 0.02);
        const index = startIndex + i;
        if (index < total) {
          left[index] += v;
          right[index] += v * 0.8;
        }
      }
    }
  }

  // Gentle fade in and out so the loop is seamless and unobtrusive.
  const fade = Math.floor(0.6 * RATE);
  for (let i = 0; i < fade; i += 1) {
    const gain = i / fade;
    left[i] *= gain;
    right[i] *= gain;
    left[total - 1 - i] *= gain;
    right[total - 1 - i] *= gain;
  }
  return [left, right];
}

writeWav(join(outDir, "pop.wav"), [makePop()]);
writeWav(join(outDir, "tap.wav"), [makeTap()]);
writeWav(join(outDir, "whoosh.wav"), [makeWhoosh()]);
writeWav(join(outDir, "chime.wav"), [makeChime()]);
writeWav(join(outDir, "lock.wav"), [makeLock()]);
writeWav(join(outDir, "bgm.wav"), makeBgm());

// Voice-over through Windows speech. The SAPI voice ships with Windows, so
// there is no extra service or key.
const LINES = [
  ["vo-1", "Half-empty fridge? Tomo starts with what you have."],
  ["vo-2", "Tick your kitchen. Seventy-seven ingredients, saved on your device."],
  ["vo-3", "Roll a cooking style. Nib writes one meal, with amounts and timings."],
  ["vo-4", "No account. Works offline. A cook timer is built in."],
  ["vo-5", "Tomo. Cook from what you have. Free on web and Android."],
];

const isWindows = process.platform === "win32";
if (isWindows) {
  const psLines = LINES.map(([name, text]) => {
    const path = join(outDir, `${name}.wav`).replace(/'/g, "''");
    const safe = text.replace(/'/g, "''");
    return `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SelectVoice('Microsoft Zira Desktop'); $s.Rate = 2; $s.Volume = 100; $s.SetOutputToWaveFile('${path}'); $s.Speak('${safe}'); $s.Dispose();`;
  }).join("\n");
  const scriptPath = join(root, "scripts", "make-vo.ps1");
  writeFileSync(scriptPath, `${psLines}\n`, "utf8");
  execFileSync(
    "powershell.exe",
    ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", scriptPath],
    { stdio: "inherit" }
  );
  for (const [name] of LINES) {
    const path = join(outDir, `${name}.wav`);
    const ok = existsSync(path) && readFileSync(path).length > 44;
    console.log(`${ok ? "ok" : "MISSING"} ${path}`);
  }
} else {
  console.warn("Voice-over uses Windows speech. Run this script on Windows to make the VO files.");
}
