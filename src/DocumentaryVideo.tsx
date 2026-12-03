import React from "react";
import {
  AbsoluteFill, Audio, Sequence, interpolate, staticFile,
  useCurrentFrame, useVideoConfig,
} from "remotion";
import {Captions, clamp, Grain, Letterbox, LowerThird, Music, SceneShell} from "./engine";
import {LayersScene} from "./scenes/Compare";
import {CutoutScene} from "./scenes/Cutout";
import {BlackHole3D} from "./scenes/BlackHole3D";
import {Star3D} from "./scenes/Star3D";
import {Spacetime3D} from "./scenes/Spacetime3D";
import {Spaghetti3D} from "./scenes/Spaghetti3D";
import {Horizon3D} from "./scenes/Horizon3D";
import type {Beat, Props} from "./types";

// director.py mein bhi yahi do values hain, dono same rakhna
export const LEAD = 0.35;
export const OVERLAP = 0.4;

const Body: React.FC<{beat: Beat; dur: number}> = ({beat, dur}) => {
  switch (beat.scene) {
    case "BH3D":
      return <BlackHole3D beat={beat} dur={dur} />;
    case "STAR":
      return <Star3D beat={beat} dur={dur} />;
    case "SPACETIME":
      return <Spacetime3D beat={beat} dur={dur} />;
    case "SPAGHETTI":
      return <Spaghetti3D beat={beat} dur={dur} />;
    case "HORIZON":
      return <Horizon3D beat={beat} dur={dur} />;
    default: {
      const hasCut = (beat.layers ?? []).some((l) => l.id.startsWith("cut"));
      return hasCut ? <CutoutScene beat={beat} /> : <LayersScene beat={beat} />;
    }
  }
};

const FadeText: React.FC<{dur: number; from: number; children: React.ReactNode}> = ({dur, from, children}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const a = from;
  const b = Math.max(a + 20, dur - OVERLAP * fps);
  const o = interpolate(f, [a, a + 8, b - 8, b], [0, 1, 1, 0], clamp);
  return <AbsoluteFill style={{opacity: o}}>{children}</AbsoluteFill>;
};

export const DocumentaryVideo: React.FC<Props> = ({beats, music}) => {
  const {fps} = useVideoConfig();
  return (
    <AbsoluteFill style={{background: "#000"}}>
      {music && <Music src={music} beats={beats} />}
      {beats.map((b, i) => {
        const from = Math.round(b.start * fps);
        const dur = Math.max(30, Math.round((b.end - b.start) * fps));
        return (
          <Sequence key={i} from={from} durationInFrames={dur}>
            <SceneShell dur={dur}>
              <Body beat={b} dur={dur} />
            </SceneShell>
            <FadeText dur={dur} from={4}>
              <LowerThird text={b.tag} />
            </FadeText>
            <FadeText dur={dur} from={Math.round(LEAD * fps)}>
              <Captions beat={b} />
            </FadeText>
            {b.audio && (
              <Sequence from={Math.round(LEAD * fps)} layout="none">
                <Audio src={staticFile(b.audio)} />
              </Sequence>
            )}
          </Sequence>
        );
      })}
      <Grain />
      <Letterbox />
    </AbsoluteFill>
  );
};
