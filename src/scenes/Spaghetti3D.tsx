import React from "react";
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from "remotion";
import {clamp, ease, Grade} from "../engine";
import {BlackHoleObject, cueAt, Stage, Stars} from "./common3d";
import type {Beat} from "../types";

const Arrow: React.FC<{x: number; y: number; len: number; p: number; color: string}> = ({x, y, len, p, color}) => {
  const h = Math.max(0.001, len * p);
  return (
    <group position={[x, y, 0]} visible={p > 0.01}>
      <mesh position={[0, -h / 2, 0]}>
        <cylinderGeometry args={[0.07, 0.07, h, 16]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh position={[0, -h - 0.25, 0]} rotation={[0, 0, Math.PI]}>
        <coneGeometry args={[0.25, 0.6, 20]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  );
};

export const Spaghetti3D: React.FC<{beat: Beat; dur: number}> = ({beat, dur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = f / fps;
  const D = dur / fps;
  const cf = cueAt(beat, "feet", 0.25, D);
  const ch = Math.max(cf + 0.3, cueAt(beat, "head", 0.4, D));
  const cs = Math.max(ch + 0.3, cueAt(beat, "stretch", 0.6, D));

  const appear = interpolate(t, [0, 0.8], [0, 1], {...clamp, easing: ease});
  const st = interpolate(t, [cs - 0.6, cs + 2.8], [0, 1], {...clamp, easing: ease});
  const s = 1 + 2.6 * st;
  const sx = 1 - 0.55 * st;
  const feetY = interpolate(t, [0, D], [0.8, -2.4], {...clamp, easing: ease});
  const headY = feetY + 2.2 * s;
  const pf = interpolate(t, [cf, cf + 0.8], [0, 1], {...clamp, easing: ease});
  const ph = interpolate(t, [ch, ch + 0.6], [0, 1], {...clamp, easing: ease});
  const dolly = interpolate(t, [0, D], [0, 1.5], clamp);

  return (
    <AbsoluteFill>
      <Stage camera={{position: [0, 0, 18], fov: 40}}>
        <ambientLight intensity={0.8} />
        <directionalLight position={[3, 5, 6]} intensity={2.5} />
        <pointLight position={[0, -4, 3]} color="#ff8a30" intensity={60} decay={2} />
        <Stars t={t} />
        <group position={[0, 0, dolly]}>
          <group position={[0, -7.4, -1]}>
            <BlackHoleObject t={t} fade={appear} radius={3.2} tilt={0.22} />
          </group>
          <group position={[0, feetY, 0]} scale={[sx * appear, s * appear, sx * appear]} rotation={[0, t * 0.5, 0]}>
            <mesh position={[0, 2.0, 0]}>
              <sphereGeometry args={[0.21, 32, 32]} />
              <meshStandardMaterial color="#f2f2f2" roughness={0.5} />
            </mesh>
            <mesh position={[0, 1.3, 0]}>
              <capsuleGeometry args={[0.28, 0.7, 6, 20]} />
              <meshStandardMaterial color="#e8e8e8" roughness={0.5} />
            </mesh>
            <mesh position={[-0.15, 0.5, 0]}>
              <capsuleGeometry args={[0.12, 0.8, 6, 16]} />
              <meshStandardMaterial color="#dcdcdc" roughness={0.5} />
            </mesh>
            <mesh position={[0.15, 0.5, 0]}>
              <capsuleGeometry args={[0.12, 0.8, 6, 16]} />
              <meshStandardMaterial color="#dcdcdc" roughness={0.5} />
            </mesh>
            <mesh position={[-0.42, 1.35, 0]} rotation={[0, 0, 0.18]}>
              <capsuleGeometry args={[0.09, 0.6, 6, 16]} />
              <meshStandardMaterial color="#e8e8e8" roughness={0.5} />
            </mesh>
            <mesh position={[0.42, 1.35, 0]} rotation={[0, 0, -0.18]}>
              <capsuleGeometry args={[0.09, 0.6, 6, 16]} />
              <meshStandardMaterial color="#e8e8e8" roughness={0.5} />
            </mesh>
          </group>
          <Arrow x={1.6} y={feetY + 0.2} len={3.2} p={pf} color="#ff4d4d" />
          <Arrow x={1.6} y={headY + 0.6} len={1.0} p={ph} color="#4dd2ff" />
        </group>
      </Stage>
      <Grade />
    </AbsoluteFill>
  );
};
