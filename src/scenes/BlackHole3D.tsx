import React from "react";
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from "remotion";
import {clamp, ease, Grade} from "../engine";
import {BlackHoleObject, cueAt, Stage, Stars} from "./common3d";
import type {Beat} from "../types";

export const BlackHole3D: React.FC<{beat: Beat; dur: number}> = ({beat, dur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = f / fps;
  const D = dur / fps;
  const push = cueAt(beat, "push", 0.35, D);
  const fade = interpolate(t, [0, 1.8], [0, 1], {...clamp, easing: ease});
  const z = interpolate(t, [0, push, D], [-5, -2, 3], {...clamp, easing: ease});
  const tilt = 0.1 + 0.32 * interpolate(t, [0, D], [0, 1], {...clamp, easing: ease});
  const roll = interpolate(t, [0, D], [-0.05, 0.05], clamp);
  return (
    <AbsoluteFill>
      <Stage camera={{position: [0, 0.4, 16], fov: 40}}>
        <Stars t={t} />
        <group position={[0, 0, z]} rotation={[0, 0, roll]}>
          <BlackHoleObject t={t} fade={fade} radius={1.6} tilt={tilt} />
        </group>
      </Stage>
      <Grade />
    </AbsoluteFill>
  );
};
