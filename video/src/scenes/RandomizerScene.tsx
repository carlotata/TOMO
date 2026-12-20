import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { Nib } from "../components/Art";
import { Label } from "../components/Phone";
import { colors, fonts } from "../theme";
import { snap, fadeIn, sceneExit } from "../lib/anim";

const STYLES = ["QUICK STIR-FRY", "COMFORT SOUP", "ONE-PAN ROAST", "15-MIN SKILLET"];
const LOCK_FRAME = 96;

const CHAT_LINES = [
  "Garlic Rice With Fried Egg",
  "Serves 2 · 20 minutes · Easy",
  "1. Fry the garlic in 1 tbsp oil for 1 minute, until pale gold.",
  "2. Add the rice and soy sauce. Toss for 4 minutes.",
  "3. Fry the eggs on medium heat for 2 minutes.",
];

export const RandomizerScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const cycleIndex = Math.min(
    STYLES.length - 1,
    Math.max(0, Math.floor((frame - 14) / 20))
  );
  const locked = frame >= LOCK_FRAME;
  const style = locked ? "15-MIN SKILLET" : STYLES[Math.max(0, cycleIndex)];
  const lockPunch = locked
    ? interpolate(frame, [LOCK_FRAME, LOCK_FRAME + 6, LOCK_FRAME + 14], [1.16, 1.02, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 1;

  const chatIn = snap(frame, fps, 70, 170);
  const typed = Math.floor(interpolate(frame, [92, 196], [0, CHAT_LINES.length], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  }));

  return (
    <AbsoluteFill style={{ background: colors.cream, opacity: sceneExit(frame, durationInFrames, 8) }}>
      <div style={{ position: "absolute", top: 120, left: 0, right: 0, textAlign: "center" }}>
        <div style={{ opacity: fadeIn(frame, -4, 8) }}>
          <Label color={colors.tomatoDeep}>Step two · Randomizer</Label>
        </div>
        <div
          style={{
            fontFamily: fonts.display,
            fontSize: 88,
            lineHeight: 0.92,
            fontWeight: 800,
            textTransform: "uppercase",
            color: colors.ink,
            marginTop: 14,
            opacity: fadeIn(frame, -2, 10),
          }}
        >
          Roll a style.
        </div>
      </div>

      {/* Slot machine style card */}
      <div
        style={{
          position: "absolute",
          top: 390,
          left: 90,
          right: 90,
          height: 190,
          borderRadius: 18,
          border: `4px solid ${locked ? colors.tomato : colors.lineStrong}`,
          background: locked ? colors.tomato : colors.paper,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transform: `scale(${lockPunch})`,
          boxShadow: locked ? "0 30px 50px -30px rgba(195,48,15,0.6)" : "none",
          overflow: "hidden",
        }}
      >
        <div style={{ position: "absolute", left: 28, opacity: 0.55 }} aria-hidden>
          <span style={{ fontSize: 46, color: locked ? colors.cream : colors.inkMute }}>↻</span>
        </div>
        <div
          key={style}
          style={{
            fontFamily: fonts.display,
            fontSize: 82,
            fontWeight: 800,
            letterSpacing: "0.02em",
            color: locked ? colors.cream : colors.ink,
            textTransform: "uppercase",
            transform: `translateY(${locked ? 0 : Math.sin(frame / 2) * 8}px)`,
          }}
        >
          {style}
        </div>
      </div>

      <div
        style={{
          marginTop: 0,
          position: "absolute",
          top: 606,
          left: 0,
          right: 0,
          textAlign: "center",
          fontFamily: fonts.body,
          fontSize: 24,
          fontWeight: 600,
          color: colors.inkMute,
          opacity: fadeIn(frame, 16, 8),
        }}
      >
        {locked ? "Style locked. Nib takes it from here." : "Rolling a cooking style…"}
      </div>

      {/* Ask Nib chat card */}
      <div
        style={{
          position: "absolute",
          top: 720,
          left: 60,
          right: 60,
          height: 840,
          borderRadius: 22,
          border: `3px solid ${colors.lineStrong}`,
          background: colors.paper,
          overflow: "hidden",
          transform: `translateY(${(1 - chatIn) * 260}px)`,
          opacity: Math.min(1, chatIn),
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "20px 24px",
            borderBottom: `2px solid ${colors.line}`,
            background: colors.panel,
          }}
        >
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: 12,
              background: colors.creamSoft,
              display: "grid",
              placeItems: "center",
            }}
          >
            <Nib size={42} />
          </div>
          <div style={{ flex: 1 }}>
            <div
              style={{
                fontFamily: fonts.display,
                fontSize: 32,
                fontWeight: 800,
                textTransform: "uppercase",
                color: colors.ink,
                lineHeight: 1,
              }}
            >
              Ask Nib
            </div>
            <div
              style={{
                fontFamily: fonts.body,
                fontSize: 17,
                fontWeight: 600,
                color: colors.basil,
                marginTop: 4,
              }}
            >
              Online mode · Tomo Cloud
            </div>
          </div>
          <div
            style={{
              fontFamily: fonts.body,
              fontSize: 15,
              fontWeight: 700,
              color: colors.inkMute,
              border: `2px solid ${colors.lineStrong}`,
              borderRadius: 8,
              padding: "8px 12px",
            }}
          >
            Close
          </div>
        </div>

        <div style={{ padding: "26px 26px" }}>
          <div
            style={{
              marginLeft: "auto",
              width: "fit-content",
              maxWidth: "80%",
              background: colors.ink,
              color: colors.cream,
              borderRadius: 18,
              padding: "16px 20px",
              fontFamily: fonts.body,
              fontSize: 21,
              fontWeight: 500,
              lineHeight: 1.4,
              opacity: fadeIn(frame, 78, 10),
            }}
          >
            Garlic, onion, egg, tomato, soy sauce, rice. Roll me a 15-min skillet.
          </div>

          {CHAT_LINES.map((line, index) => {
            if (index >= typed) return null;
            const isTitle = index === 0;
            const isMeta = index === 1;
            return (
              <div
                key={line}
                style={{
                  marginTop: index === 0 ? 22 : 12,
                  fontFamily: isTitle ? fonts.display : fonts.body,
                  fontSize: isTitle ? 40 : isMeta ? 20 : 21,
                  fontWeight: isTitle ? 800 : isMeta ? 700 : 400,
                  lineHeight: isTitle ? 1 : 1.45,
                  letterSpacing: isTitle ? "0.01em" : undefined,
                  color: isMeta ? colors.basil : colors.ink,
                  textTransform: isTitle ? "uppercase" : undefined,
                }}
              >
                {line}
              </div>
            );
          })}

          {typed >= CHAT_LINES.length && (
            <div
              style={{
                marginTop: 26,
                borderRadius: 14,
                border: `2px solid ${colors.lineStrong}`,
                background: colors.basilTint,
                padding: "18px 20px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 16,
                opacity: fadeIn(frame, 194, 10),
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: fonts.body,
                    fontSize: 18,
                    fontWeight: 700,
                    color: colors.ink,
                  }}
                >
                  Save to AI recipes
                </div>
                <div
                  style={{
                    fontFamily: fonts.body,
                    fontSize: 16,
                    color: colors.inkMute,
                    marginTop: 4,
                  }}
                >
                  Servings and steps ready
                </div>
              </div>
              <div
                style={{
                  fontFamily: fonts.body,
                  fontSize: 16,
                  fontWeight: 800,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  color: colors.tomatoDeep,
                  background: colors.peach,
                  borderRadius: 8,
                  padding: "10px 14px",
                }}
              >
                Pending
              </div>
            </div>
          )}
        </div>

        {/* Composer bar keeps the card grounded while Nib streams. */}
        <div
          style={{
            position: "absolute",
            left: 24,
            right: 24,
            bottom: 24,
            height: 72,
            border: `2px solid ${colors.lineStrong}`,
            borderRadius: 12,
            background: colors.paper,
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "0 8px 0 18px",
          }}
        >
          <div
            style={{
              flex: 1,
              fontFamily: fonts.body,
              fontSize: 20,
              color: colors.inkMute,
            }}
          >
            Ask about this recipe…
          </div>
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: 10,
              background: colors.tomato,
              color: colors.cream,
              display: "grid",
              placeItems: "center",
              fontSize: 26,
              fontWeight: 700,
            }}
          >
            ↑
          </div>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          bottom: 84,
          left: 0,
          right: 0,
          textAlign: "center",
          fontFamily: fonts.display,
          fontSize: 44,
          fontWeight: 700,
          letterSpacing: "0.02em",
          textTransform: "uppercase",
          color: colors.inkSoft,
          opacity: fadeIn(frame, 120, 12),
        }}
      >
        Roll a style. Nib writes the meal.
      </div>
    </AbsoluteFill>
  );
};
