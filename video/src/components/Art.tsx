import React from "react";
import { Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// Nib, the tomato-red pixel kitchen sprite. The PNG is the real project asset.
export const Nib: React.FC<{
  size: number;
  style?: React.CSSProperties;
  bob?: boolean;
}> = ({ size, style, bob = true }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const offset = bob ? Math.sin((frame / fps) * Math.PI * 1.1) * size * 0.03 : 0;
  return (
    <Img
      src={staticFile("nib.png")}
      style={{
        width: size,
        height: size,
        objectFit: "contain",
        imageRendering: "pixelated",
        transform: `translateY(${offset}px)`,
        ...style,
      }}
    />
  );
};

export const Ingredient: React.FC<{
  id: string;
  size: number;
  style?: React.CSSProperties;
}> = ({ id, size, style }) => (
  <Img
    src={staticFile(`ingredients/${id}.svg`)}
    style={{ width: size, height: size, objectFit: "contain", ...style }}
  />
);
