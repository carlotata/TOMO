import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { Nib } from "../components/Art";
import { colors, fonts } from "../theme";
import { snap, fadeIn, sceneExit } from "../lib/anim";

export const OutroScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const nibIn = snap(frame, fps, 4, 120);
  const bounce = Math.abs(Math.sin(((frame - 16) / fps) * Math.PI * 1.4)) * 22;
  const ctaIn = snap(frame, fps, 46, 180);

  return (
    <AbsoluteFill
      style={{
        background: colors.cream,
        alignItems: "center",
        justifyContent: "center",
        opacity: sceneExit(frame, durationInFrames, 6),
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 240,
          width: 320,
          height: 320,
          borderRadius: 68,
          background: colors.paper,
          border: `4px solid ${colors.ink}`,
          display: "grid",
          placeItems: "center",
          transform: `translateY(${(1 - nibIn) * -90 + bounce}px) scale(${0.8 + nibIn * 0.2})`,
          opacity: Math.min(1, nibIn),
        }}
      >
        <Nib size={250} />
      </div>

      <div
        style={{
          position: "absolute",
          top: 640,
          left: 0,
          right: 0,
          textAlign: "center",
          transform: `scale(${snap(frame, fps, 24, 190)})`,
        }}
      >
        <div
          style={{
            fontFamily: fonts.display,
            fontSize: 260,
            fontWeight: 800,
            lineHeight: 0.82,
            letterSpacing: "0.015em",
            textTransform: "uppercase",
            color: colors.ink,
          }}
        >
          Tomo
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          top: 930,
          left: 0,
          right: 0,
          textAlign: "center",
          fontFamily: fonts.body,
          fontSize: 46,
          fontWeight: 600,
          color: colors.inkSoft,
          opacity: fadeIn(frame, 34, 12),
        }}
      >
        Cook from what you have.
      </div>

      <div
        style={{
          position: "absolute",
          top: 1150,
          left: 0,
          right: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 26,
          opacity: Math.min(1, ctaIn),
          transform: `translateY(${(1 - ctaIn) * 70}px)`,
        }}
      >
        <div
          style={{
            background: colors.tomato,
            color: colors.cream,
            borderRadius: 999,
            padding: "30px 56px",
            fontFamily: fonts.body,
            fontSize: 38,
            fontWeight: 700,
            letterSpacing: "0.01em",
            boxShadow: "0 26px 50px -24px rgba(195,48,15,0.7)",
          }}
        >
          Try free at tomokitchen.vercel.app
        </div>
        <div
          style={{
            fontFamily: fonts.body,
            fontSize: 25,
            fontWeight: 700,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: colors.inkMute,
          }}
        >
          Web PWA & Android APK
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          bottom: 90,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          gap: 14,
          opacity: fadeIn(frame, 60, 12),
        }}
        aria-hidden
      >
        {[0, 1, 2, 3, 4, 5].map((block) => (
          <span
            key={block}
            style={{
              width: 26,
              height: 26,
              borderRadius: 3,
              border: `3px solid ${colors.basil}`,
              background:
                frame > 70 + block * 6 ? colors.basil : "transparent",
            }}
          />
        ))}
      </div>
    </AbsoluteFill>
  );
};
