import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { Label } from "../components/Phone";
import { colors, fonts } from "../theme";
import { snap, fadeIn, sceneExit } from "../lib/anim";

const CARDS = [
  {
    kicker: "Your data",
    title: "No account. No sign-in.",
    body: "Your kitchen, recipes and chat stay on your device.",
  },
  {
    kicker: "Always on",
    title: "Works 100% offline.",
    body: "Web PWA and Android APK, with the on-device Tomo Model.",
  },
  {
    kicker: "Hands free",
    title: "Built-in cook timer.",
    body: "Start, pause and add a minute while you cook.",
  },
];

export const FeaturesScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const left = Math.round(interpolate(frame, [40, 140], [299, 296], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  }));
  const timer = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;

  return (
    <AbsoluteFill style={{ background: colors.cream, opacity: sceneExit(frame, durationInFrames, 8) }}>
      <div style={{ position: "absolute", top: 150, left: 0, right: 0, textAlign: "center" }}>
        <div style={{ opacity: fadeIn(frame, -4, 8) }}>
          <Label>Step three · Built for the kitchen</Label>
        </div>
        <div
          style={{
            fontFamily: fonts.display,
            fontSize: 96,
            lineHeight: 0.92,
            fontWeight: 800,
            textTransform: "uppercase",
            color: colors.ink,
            marginTop: 16,
            opacity: fadeIn(frame, -2, 10),
          }}
        >
          Simple by design.
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          top: 440,
          left: 70,
          right: 70,
          display: "flex",
          flexDirection: "column",
          gap: 30,
        }}
      >
        {CARDS.map((card, index) => {
          const enter = snap(frame, fps, 18 + index * 22, 170);
          return (
            <div
              key={card.title}
              style={{
                borderRadius: 20,
                border: `3px solid ${index === 1 ? colors.basil : colors.ink}`,
                background: index === 1 ? colors.basilTint : colors.paper,
                padding: "34px 36px",
                minHeight: 262,
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                transform: `translateY(${(1 - enter) * 120}px) scale(${0.96 + enter * 0.04})`,
                opacity: Math.min(1, enter),
                boxShadow: "0 30px 60px -46px rgba(8,16,12,0.4)",
              }}
            >
              <div
                style={{
                  fontFamily: fonts.body,
                  fontSize: 18,
                  fontWeight: 800,
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  color: index === 1 ? colors.basil : colors.tomatoDeep,
                }}
              >
                {card.kicker}
              </div>
              <div
                style={{
                  fontFamily: fonts.display,
                  fontSize: 66,
                  fontWeight: 800,
                  lineHeight: 0.95,
                  textTransform: "uppercase",
                  color: colors.ink,
                  marginTop: 10,
                }}
              >
                {card.title}
              </div>
              <div
                style={{
                  fontFamily: fonts.body,
                  fontSize: 24,
                  lineHeight: 1.35,
                  color: colors.inkSoft,
                  marginTop: 12,
                  maxWidth: 720,
                }}
              >
                {card.body}
              </div>

              {index === 2 && (
                <div
                  style={{
                    marginTop: 18,
                    width: "fit-content",
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    border: `3px solid ${colors.ink}`,
                    borderRadius: 10,
                    background: colors.cream,
                    padding: "10px 18px",
                  }}
                >
                  <span style={{ fontSize: 24 }} aria-hidden>
                    ⏱
                  </span>
                  <span
                    style={{
                      fontFamily: fonts.display,
                      fontSize: 54,
                      fontWeight: 800,
                      color: colors.tomato,
                      fontVariantNumeric: "tabular-nums",
                      lineHeight: 1,
                    }}
                  >
                    {timer}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div
        style={{
          position: "absolute",
          bottom: 150,
          left: 0,
          right: 0,
          textAlign: "center",
          fontFamily: fonts.body,
          fontSize: 26,
          fontWeight: 700,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: colors.inkMute,
          opacity: fadeIn(frame, 100, 12),
        }}
      >
        Web PWA · Android APK
      </div>
    </AbsoluteFill>
  );
};
