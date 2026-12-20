import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { Phone, Masthead, Label } from "../components/Phone";
import { Ingredient } from "../components/Art";
import { colors, fonts } from "../theme";
import { snap, fadeIn, fadeUp, sceneExit } from "../lib/anim";

const TILES = [
  { id: "garlic", name: "Garlic" },
  { id: "onion", name: "Onion" },
  { id: "egg", name: "Egg" },
  { id: "tomato", name: "Tomato" },
  { id: "soy-sauce", name: "Soy sauce" },
  { id: "rice", name: "Rice" },
  { id: "chilli", name: "Chilli" },
  { id: "spring-onion", name: "Spring onion" },
  { id: "cooking-oil", name: "Cooking oil" },
];

const TAPS = [30, 46, 62, 78, 94];

export const KitchenScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const ticked = TAPS.filter((tap) => frame >= tap).length;

  const phoneIn = snap(frame, fps, 8, 170);

  return (
    <AbsoluteFill style={{ background: colors.cream, opacity: sceneExit(frame, durationInFrames, 8) }}>
      <div
        style={{
          position: "absolute",
          top: 130,
          left: 0,
          right: 0,
          textAlign: "center",
          padding: "0 80px",
        }}
      >
        <div style={{ opacity: fadeIn(frame, -4, 8) }}>
          <Label color={colors.basil}>Step one · Kitchen</Label>
        </div>
        <div
          style={{
            fontFamily: fonts.display,
            fontSize: 96,
            lineHeight: 0.92,
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.01em",
            color: colors.ink,
            marginTop: 16,
            opacity: fadeIn(frame, -2, 10),
            transform: `translateY(${fadeUp(frame, -2, 40)}px)`,
          }}
        >
          Tick what you
          <br />
          already have.
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 520,
          display: "flex",
          justifyContent: "center",
          transform: `translateY(${(1 - phoneIn) * 220}px) scale(${0.94 + phoneIn * 0.06})`,
          opacity: Math.min(1, phoneIn),
        }}
      >
        <Phone width={620} height={1050}>
          <Masthead />
          <div style={{ padding: "26px 26px 0" }}>
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
              <div
                style={{
                  fontFamily: fonts.display,
                  fontSize: 46,
                  fontWeight: 800,
                  textTransform: "uppercase",
                  color: colors.ink,
                }}
              >
                Your kitchen
              </div>
              <div
                style={{
                  fontFamily: fonts.body,
                  fontSize: 20,
                  fontWeight: 700,
                  color: colors.ink,
                  background: colors.basilTint,
                  border: `2px solid ${colors.basil}`,
                  borderRadius: 8,
                  padding: "6px 12px",
                }}
              >
                {ticked} ticked
              </div>
            </div>
            <p
              style={{
                fontFamily: fonts.body,
                fontSize: 20,
                color: colors.inkMute,
                margin: "8px 0 18px",
              }}
            >
              77 ingredients · Saved on device
            </p>

            <div
              style={{
                height: 62,
                border: `2px solid ${colors.lineStrong}`,
                borderRadius: 10,
                display: "flex",
                alignItems: "center",
                padding: "0 18px",
                fontFamily: fonts.body,
                fontSize: 21,
                color: colors.inkMute,
                gap: 12,
                marginBottom: 22,
              }}
            >
              <span style={{ fontSize: 24, opacity: 0.7 }}>⌕</span>
              Find or add an ingredient
            </div>

            <Label>Vegetables · Staples</Label>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: 12,
                marginTop: 14,
              }}
            >
              {TILES.map((tile, index) => {
                const tapFrame = TAPS[index];
                const hasTap = tapFrame !== undefined;
                const on = hasTap && frame >= tapFrame;
                const pulse = on
                  ? interpolate(frame, [tapFrame, tapFrame + 10], [0.92, 1], {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                    })
                  : 1;
                const ripple = hasTap
                  ? interpolate(frame, [tapFrame, tapFrame + 16], [0, 1], {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                    })
                  : 1;
                return (
                  <div
                    key={tile.id}
                    style={{
                      position: "relative",
                      height: 176,
                      borderRadius: 12,
                      border: `3px solid ${on ? colors.basil : colors.lineStrong}`,
                      background: on ? colors.basilTint : colors.paper,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      transform: `scale(${pulse})`,
                    }}
                  >
                    <Ingredient id={tile.id} size={84} />
                    <span
                      style={{
                        fontFamily: fonts.body,
                        fontSize: 18,
                        fontWeight: 700,
                        color: colors.ink,
                      }}
                    >
                      {tile.name}
                    </span>
                    {tile.id === "garlic" && on && (
                      <div
                        style={{
                          position: "absolute",
                          right: 10,
                          top: 10,
                          width: 24,
                          height: 24,
                          background: colors.basil,
                          borderRadius: 4,
                          color: colors.cream,
                          display: "grid",
                          placeItems: "center",
                          fontSize: 15,
                          fontWeight: 800,
                        }}
                      >
                        ✓
                      </div>
                    )}
                    {hasTap && frame >= tapFrame && frame < tapFrame + 16 && (
                      <div
                        style={{
                          position: "absolute",
                          left: "50%",
                          top: "50%",
                          width: 150,
                          height: 150,
                          marginLeft: -75,
                          marginTop: -75,
                          borderRadius: 999,
                          border: `4px solid ${colors.basil}`,
                          transform: `scale(${0.2 + ripple * 1.1})`,
                          opacity: 0.65 * (1 - ripple),
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              borderTop: `2px solid ${colors.line}`,
              background: colors.paper,
              padding: "18px 26px 26px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              opacity: fadeIn(frame, 104, 10),
            }}
          >
            <div
              style={{
                fontFamily: fonts.body,
                fontSize: 21,
                fontWeight: 600,
                color: colors.ink,
              }}
            >
              {ticked} items ready for Nib
            </div>
            <div
              style={{
                fontFamily: fonts.body,
                fontSize: 20,
                fontWeight: 700,
                color: colors.cream,
                background: colors.ink,
                borderRadius: 10,
                padding: "14px 20px",
              }}
            >
              Randomize →
            </div>
          </div>
        </Phone>
      </div>

      <div
        style={{
          position: "absolute",
          bottom: 110,
          left: 0,
          right: 0,
          textAlign: "center",
          fontFamily: fonts.body,
          fontSize: 26,
          fontWeight: 600,
          color: colors.inkMute,
          opacity: fadeIn(frame, 96, 12),
        }}
      >
        No endless scrolling. Tap, and the list is yours.
      </div>
    </AbsoluteFill>
  );
};
