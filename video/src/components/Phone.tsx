import React from "react";
import { Img, staticFile } from "remotion";

// A squared phone frame that mimics the Tomo app surface, not a glossy mockup.
export const Phone: React.FC<{
  width: number;
  height: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ width, height, children, style }) => (
  <div
    style={{
      width,
      height,
      borderRadius: 52,
      padding: 10,
      background: "#16211b",
      boxShadow: "0 40px 90px -40px rgba(8,16,12,0.45)",
      ...style,
    }}
  >
    <div
      style={{
        width: "100%",
        height: "100%",
        borderRadius: 44,
        background: "#ffffff",
        overflow: "hidden",
        position: "relative",
      }}
    >
      {children}
    </div>
  </div>
);

// The app's flat tomato masthead.
export const Masthead: React.FC<{ status?: string }> = ({ status }) => (
  <div
    style={{
      background: "#c3300f",
      color: "#fff9f2",
      padding: "34px 26px 22px",
      display: "flex",
      alignItems: "center",
      gap: 14,
    }}
  >
    <div
      style={{
        width: 52,
        height: 52,
        borderRadius: 12,
        background: "#fff9f2",
        display: "grid",
        placeItems: "center",
        flex: "none",
      }}
    >
      <Img
        src={staticFile("nib.png")}
        style={{ width: 40, height: 40, imageRendering: "pixelated" }}
      />
    </div>
    <div style={{ minWidth: 0, flex: 1 }}>
      <div
        style={{
          fontFamily: '"Big Shoulders Display", sans-serif',
          fontWeight: 800,
          fontSize: 40,
          letterSpacing: "0.02em",
          lineHeight: 0.9,
          textTransform: "uppercase",
        }}
      >
        Tomo
      </div>
      <div
        style={{
          fontFamily: '"Schibsted Grotesk", sans-serif',
          fontSize: 15,
          fontWeight: 600,
          color: "#ffe7da",
          marginTop: 3,
        }}
      >
        {status ?? "Cook from what you have"}
      </div>
    </div>
    <div style={{ display: "grid", gap: 6, flex: "none" }} aria-hidden>
      <span style={{ width: 26, height: 3, background: "#fff9f2", borderRadius: 1 }} />
      <span style={{ width: 26, height: 3, background: "#fff9f2", borderRadius: 1 }} />
    </div>
  </div>
);

export const Label: React.FC<{ children: React.ReactNode; color?: string }> = ({
  children,
  color = "#3b463e",
}) => (
  <div
    style={{
      fontFamily: '"Schibsted Grotesk", sans-serif',
      fontSize: 18,
      fontWeight: 700,
      letterSpacing: "0.1em",
      textTransform: "uppercase",
      color,
    }}
  >
    {children}
  </div>
);
