import React from "react";
import { Audio, Sequence, staticFile } from "remotion";

type Cue = { src: string; from: number; volume?: number };

const SFX: Cue[] = [
  // Hook: ingredient pops and the scene change.
  { src: "pop.wav", from: 46, volume: 0.38 },
  { src: "pop.wav", from: 54, volume: 0.34 },
  { src: "pop.wav", from: 62, volume: 0.38 },
  { src: "pop.wav", from: 70, volume: 0.34 },
  { src: "pop.wav", from: 78, volume: 0.38 },
  { src: "pop.wav", from: 86, volume: 0.34 },
  { src: "whoosh.wav", from: 110, volume: 0.35 },
  // Kitchen: five taps, then a soft chime and the cut.
  { src: "tap.wav", from: 150, volume: 0.3 },
  { src: "tap.wav", from: 166, volume: 0.3 },
  { src: "tap.wav", from: 182, volume: 0.3 },
  { src: "tap.wav", from: 198, volume: 0.3 },
  { src: "tap.wav", from: 214, volume: 0.3 },
  { src: "chime.wav", from: 280, volume: 0.3 },
  { src: "whoosh.wav", from: 292, volume: 0.35 },
  // Randomizer: the style locks, then the answer lands.
  { src: "lock.wav", from: 396, volume: 0.45 },
  { src: "pop.wav", from: 404, volume: 0.4 },
  { src: "chime.wav", from: 520, volume: 0.3 },
  { src: "whoosh.wav", from: 534, volume: 0.35 },
  // Features: one pop per card.
  { src: "pop.wav", from: 558, volume: 0.45 },
  { src: "pop.wav", from: 580, volume: 0.45 },
  { src: "pop.wav", from: 602, volume: 0.45 },
  { src: "whoosh.wav", from: 714, volume: 0.35 },
  // Outro: Nib lands and the call to action appears.
  { src: "chime.wav", from: 748, volume: 0.4 },
  { src: "pop.wav", from: 810, volume: 0.4 },
];

const VOICE: Cue[] = [
  { src: "vo-1.mp3", from: 12, volume: 1 },
  { src: "vo-2.mp3", from: 132, volume: 1 },
  { src: "vo-3.mp3", from: 308, volume: 1 },
  { src: "vo-4.mp3", from: 548, volume: 1 },
  { src: "vo-5.mp3", from: 730, volume: 1 },
];

// Music bed plus voice-over and sound effects. Every cue is a plain WAV file in
// public/audio, made by scripts/make-audio.mjs.
export const AudioTrack: React.FC = () => {
  return (
    <>
      <Audio src={staticFile("audio/bgm.wav")} volume={0.12} loop />
      {VOICE.map((cue) => (
        <Sequence key={`${cue.src}-${cue.from}`} from={cue.from} durationInFrames={200} layout="none">
          <Audio src={staticFile(`audio/${cue.src}`)} volume={cue.volume ?? 1} />
        </Sequence>
      ))}
      {SFX.map((cue, index) => (
        <Sequence key={`${cue.src}-${cue.from}-${index}`} from={cue.from} durationInFrames={40} layout="none">
          <Audio src={staticFile(`audio/${cue.src}`)} volume={cue.volume ?? 0.5} />
        </Sequence>
      ))}
    </>
  );
};
