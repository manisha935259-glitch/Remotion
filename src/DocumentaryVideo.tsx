import React from "react";
import {AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {Captions, clamp, LayersScene, Letterbox, LEAD, LowerThird, Music, OVERLAP, SceneShell} from "./engine";
import {ModelScene} from "./ModelView";
import {DiagramScene} from "./Diagrams";
import {ShotsScene} from "./Shots";
import {PlanetScene} from "./Planet3D";
import type {Beat, Props} from "./types";

const FadeText: React.FC<{dur: number; from: number; children: React.ReactNode}> = ({dur, from, children}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const b = Math.max(from + 20, dur - OVERLAP * fps);
  const o = interpolate(f, [from, from + 8, b - 8, b], [0, 1, 1, 0], clamp);
  return <AbsoluteFill style={{opacity: o}}>{children}</AbsoluteFill>;
};

const Body: React.FC<{beat: Beat}> = ({beat}) => {
  if (beat.scene === "MODEL") return <ModelScene beat={beat} />;
  if (beat.scene === "DIAGRAM" && beat.diagram?.kind === "planet3d") return <PlanetScene beat={beat} />;
  if (beat.scene === "DIAGRAM") return <DiagramScene beat={beat} />;
  if (beat.scene === "SHOTS") return <ShotsScene beat={beat} />;
  return <LayersScene beat={beat} />;
};

export const DocumentaryVideo: React.FC<Props> = ({beats, music}) => {
  const {fps, durationInFrames} = useVideoConfig();
  const frame = useCurrentFrame();
  // shuru aur aakhir me black se dissolve — jab video loop ho to bhi clean lage
  const intro = interpolate(frame, [0, 16], [0, 1], clamp);
  const outro = interpolate(frame, [durationInFrames - 26, durationInFrames - 1], [1, 0], clamp);
  return (
    <AbsoluteFill style={{background: "#000"}}>
      <AbsoluteFill style={{opacity: intro * outro}}>
      {music && <Music src={music} beats={beats} />}
      {beats.map((b, i) => {
        const from = Math.round(b.start * fps);
        const dur = Math.max(30, Math.round((b.end - b.start) * fps));
        return (
          <Sequence key={i} from={from} durationInFrames={dur}>
            <SceneShell dur={dur}>
              <Body beat={b} />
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
      </AbsoluteFill>
      <Letterbox />
    </AbsoluteFill>
  );
};
