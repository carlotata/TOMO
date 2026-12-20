import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { Nib, Ingredient } from "../components/Art";
import { colors, fonts } from "../theme";
import { snap, fadeIn, fadeUp, sceneExit } from "../lib/anim";

const LINES = ["STARING AT A", "HALF-EMPTY", "FRIDGE?"];

const ORBIT = [
  { id: "garlic", angle: -128 },
  { id: "onion", angle: -68 },
  { id: "egg", angle: -12 },
  { id: "tomato", angle: 48 },
  { id: "soy-sauce", angle: 112 },
  { id: "rice", angle: 168 },
];

export const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const headlineShift = interpolate(frame, [42, 62], [0, -70], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ background: colors.cream, opacity: sceneExit(frame, durationInFrames, 8) }}>
      <div
        style={{
          position: "absolute",
          top: 150,
          left: 0,
          right: 0,
          textAlign: "center",
          opacity: fadeIn(frame, -4, 8),
        }}
      >
        <div
          style={{
            fontFamily: fonts.body,
            fontSize: 26,
            fontWeight: 700,
            letterSpacing: "0.24em",
            color: colors.inkMute,
          }}
        >
          TOMO · COOK FROM WHAT YOU HAVE
        </div>
      </div>

      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "flex-start",
          paddingTop: 270,
        }}
      >
        <div style={{ transform: `translateY(${headlineShift}px)`, textAlign: "center" }}>
          {LINES.map((line, index) => {
            const enter = snap(frame, fps, index * 7, 170);
            return (
              <div key={line} style={{ overflow: "hidden", height: 190 }}>
                <div
                  style={{
                    fontFamily: fonts.display,
                    fontSize: 190,
                    lineHeight: 0.9,
                    fontWeight: 800,
                    letterSpacing: "0.005em",
                    textTransform: "uppercase",
                    color: index === 2 ? colors.tomato : colors.ink,
                    transform: `translateY(${(1 - enter) * 100}%)`,
                  }}
                >
                  {line}
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>

      {/* Orbiting ingredients around Nib */}
      <div
        style={{
          position: "absolute",
          left: 540,
          top: 1330,
          width: 0,
          height: 0,
        }}
      >
        <div
          style={{
            position: "absolute",
            width: 300,
            height: 300,
            left: -150,
            top: -150,
            borderRadius: 60,
            background: colors.paper,
            border: `4px solid ${colors.ink}`,
            display: "grid",
            placeItems: "center",
            transform: `scale(${snap(frame, fps, 36, 160)})`,
          }}
        >
          <Nib size={220} />
        </div>

        {ORBIT.map((item, index) => {
          const enter = snap(frame, fps, 46 + index * 7, 150);
          const rad = (item.angle * Math.PI) / 180;
          const radius = 330;
          const x = Math.cos(rad) * radius;
          const y = Math.sin(rad) * radius * 0.92;
          return (
            <div
              key={item.id}
              style={{
                position: "absolute",
                width: 180,
                height: 180,
                left: x - 90,
                top: y - 90,
                borderRadius: 24,
                background: colors.paper,
                border: `3px solid ${colors.lineStrong}`,
                display: "grid",
                placeItems: "center",
                boxShadow: "0 18px 30px -20px rgba(8,16,12,0.35)",
                transform: `scale(${enter}) rotate(${(1 - enter) * -14}deg)`,
                opacity: enter,
              }}
            >
              <Ingredient id={item.id} size={128} />
            </div>
          );
        })}
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 150,
          textAlign: "center",
          fontFamily: fonts.display,
          fontSize: 58,
          fontWeight: 700,
          letterSpacing: "0.02em",
          textTransform: "uppercase",
          color: colors.inkSoft,
          opacity: fadeIn(frame, 84, 10),
          transform: `translateY(${fadeUp(frame, 84, 30)}px)`,
        }}
      >
        Tomo starts with what you have.
      </div>
    </AbsoluteFill>
  );
};
