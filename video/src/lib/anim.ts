import { spring, interpolate, Easing } from "remotion";

// Snappy spring with a small overshoot, no wobble.
export const snap = (frame: number, fps: number, delay = 0, damping = 200) =>
  spring({
    frame: frame - delay,
    fps,
    config: { damping, stiffness: 140, mass: 0.8 },
  });

export const softSpring = (frame: number, fps: number, delay = 0) =>
  spring({
    frame: frame - delay,
    fps,
    config: { damping: 28, stiffness: 90, mass: 1 },
  });

export const fadeUp = (frame: number, delay = 0, distance = 60) =>
  interpolate(frame, [delay, delay + 14], [distance, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

export const fadeIn = (frame: number, delay = 0, duration = 12) =>
  interpolate(frame, [delay, delay + duration], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

// Fade out at the end of a scene so cuts feel clean.
export const sceneExit = (frame: number, length: number, fade = 10) =>
  interpolate(frame, [length - fade, length], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

export const progress = (frame: number, start: number, end: number) =>
  interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
