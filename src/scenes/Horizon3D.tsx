import React, {useMemo} from "react";
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from "remotion";
import {clamp, ease, Grade} from "../engine";
import {BlackHoleObject, cueAt, makeShell, Photon, Stage, Stars} from "./common3d";
import type {Beat} from "../types";

const TRAVEL = 2.6;

export const Horizon3D: React.FC<{beat: Beat; dur: number}> = ({beat, dur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = f / fps;
  const D = dur / fps;
  const hz = cueAt(beat, "hz", 0.12, D);
  const tA = Math.max(hz + 0.8, cueAt(beat, "out", 0.4, D));
  const tB = Math.max(tA + 0.8, cueAt(beat, "in", 0.65, D));

  const fade = interpolate(t, [0, 1.4], [0, 1], {...clamp, easing: ease});
  const hzA = interpolate(t, [hz, hz + 1.0], [0, 1], {...clamp, easing: ease});
  const shell = useMemo(() => makeShell("#ff3b30", 2.2), []);
  shell.uniforms.uOpacity.value = 0.9 * hzA;

  const A = (tt: number): [number, number, number] => {
    const p = Math.min(1, Math.max(0, (tt - tA) / TRAVEL));
    const x = -14 + 28 * p;
    return [x, 4.2 - 1.2 * Math.exp(-Math.pow(x / 3.5, 2)), 0];
  };
  const B = (tt: number): [number, number, number] => {
    const p = Math.min(1, Math.max(0, (tt - tB) / TRAVEL));
    return [-14 * (1 - p), 1.8 * (1 - p * p), 0];
  };

  const dolly = interpolate(t, [0, D], [-2, 2.5], {...clamp, easing: ease});
  return (
    <AbsoluteFill>
      <Stage camera={{position: [0, 1.2, 16], fov: 40}}>
        <Stars t={t} />
        <group position={[0, 0, dolly]} rotation={[0, -0.35 + 0.04 * t, 0]}>
          <BlackHoleObject t={t} fade={fade} radius={1.6} tilt={0.25} halo={false} />
          <mesh scale={2.6} visible={hzA > 0.01}>
            <sphereGeometry args={[1, 64, 48]} />
            <primitive object={shell} attach="material" />
          </mesh>
          <mesh scale={2.6} visible={hzA > 0.01}>
            <sphereGeometry args={[1, 32, 20]} />
            <meshBasicMaterial color="#ff5a4a" wireframe transparent opacity={0.22 * hzA} />
          </mesh>
          <Photon fn={A} t={t} t0={tA} t1={tA + TRAVEL + 0.5} color="#fff2a8" size={0.18} span={1.4} />
          <Photon fn={B} t={t} t0={tB} t1={tB + TRAVEL} color="#9fe7ff" size={0.18} span={1.4} />
        </group>
      </Stage>
      <Grade />
    </AbsoluteFill>
  );
};
