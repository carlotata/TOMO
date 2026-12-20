import React from "react";
import { AbsoluteFill, Composition, Series } from "remotion";
import "./style.css";
import { HookScene } from "./scenes/HookScene";
import { KitchenScene } from "./scenes/KitchenScene";
import { RandomizerScene } from "./scenes/RandomizerScene";
import { FeaturesScene } from "./scenes/FeaturesScene";
import { OutroScene } from "./scenes/OutroScene";
import { AudioTrack } from "./AudioTrack";
import { scenes, video } from "./theme";

const TomoPromo: React.FC = () => {
  return (
    <AbsoluteFill style={{ background: "#fff9f2" }}>
      <Series>
        <Series.Sequence durationInFrames={scenes.hook}>
          <HookScene />
        </Series.Sequence>
        <Series.Sequence durationInFrames={scenes.kitchen}>
          <KitchenScene />
        </Series.Sequence>
        <Series.Sequence durationInFrames={scenes.randomizer}>
          <RandomizerScene />
        </Series.Sequence>
        <Series.Sequence durationInFrames={scenes.features}>
          <FeaturesScene />
        </Series.Sequence>
        <Series.Sequence durationInFrames={scenes.outro}>
          <OutroScene />
        </Series.Sequence>
      </Series>
      <AudioTrack />
    </AbsoluteFill>
  );
};

export const RemotionRoot: React.FC = () => (
  <Composition
    id="TomoPromo"
    component={TomoPromo}
    durationInFrames={video.durationInFrames}
    fps={video.fps}
    width={video.width}
    height={video.height}
  />
);
