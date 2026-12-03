import React, {useMemo} from "react";
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from "remotion";
import * as THREE from "three";
import {clamp, ease, Grade} from "../engine";
import {BlackHoleObject, cueAt, makeGlow, Photon, Stage, Stars} from "./common3d";
import type {Beat} from "../types";

const NS = 80;
const L = 41;
const S = 100;
const EXT = 13;
const depthAt = (x: number, z: number, w: number) => (-w * 5.2) / (1 + (x * x + z * z) * 0.2);

export const Spacetime3D: React.FC<{beat: Beat; dur: number}> = ({beat, dur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = f / fps;
  const D = dur / fps;
  const bend = cueAt(beat, "bend", 0.2, D);
  const pit = Math.max(bend + 0.8, cueAt(beat, "pit", 0.62, D));
  const w = Math.min(
    1,
    0.55 * interpolate(t, [bend, bend + 2.2], [0, 1], {...clamp, easing: ease}) +
      0.45 * interpolate(t, [pit - 0.4, pit + 2], [0, 1], {...clamp, easing: ease})
  );

  const surf = useMemo(() => {
    const g = new THREE.PlaneGeometry(26, 26, NS, NS);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const lineGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const verts = L * (S - 1) * 4;
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
    return g;
  }, []);

  const sp = surf.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) {
    sp.setY(i, depthAt(sp.getX(i), sp.getZ(i), w));
  }
  sp.needsUpdate = true;
  surf.computeVertexNormals();

  const pa = lineGeo.attributes.position as THREE.BufferAttribute;
  const ca = lineGeo.attributes.color as THREE.BufferAttribute;
  let k = 0;
  const put = (x: number, z: number) => {
    const y = depthAt(x, z, w) + 0.03;
    pa.setXYZ(k, x, y, z);
    const m = Math.min(1, -y / 4.5);
    ca.setXYZ(k, 0.25 + 0.75 * m, 0.75 - 0.2 * m, 1.0 - 0.85 * m);
    k++;
  };
  for (let i = 0; i < L; i++) {
    const c = -EXT + (2 * EXT * i) / (L - 1);
    for (let j = 0; j < S - 1; j++) {
      const a = -EXT + (2 * EXT * j) / (S - 1);
      const b = -EXT + (2 * EXT * (j + 1)) / (S - 1);
      put(a, c); put(b, c);
      put(c, a); put(c, b);
    }
  }
  pa.needsUpdate = true;
  ca.needsUpdate = true;

  const startM = bend + 0.6;
  const marble = (tt: number): [number, number, number] => {
    const u = Math.min(1, Math.max(0, (tt - startM) / Math.max(0.5, D - startM)));
    const e = u * u * (3 - 2 * u);
    const rad = 9 - 7.6 * Math.pow(e, 1.2);
    const ang = 0.9 + 0.7 * tt + 4 * u * u;
    const x = rad * Math.cos(ang);
    const z = rad * Math.sin(ang);
    return [x, depthAt(x, z, w) + 0.4, z];
  };

  const hA = interpolate(t, [pit, pit + 1.2], [0, 1], {...clamp, easing: ease});
  const glow = useMemo(() => makeGlow("#ffcc33", 2.5), []);
  const mp = marble(Math.max(t, startM));
  const dolly = interpolate(t, [0, D], [-3, 3], {...clamp, easing: ease});

  return (
    <AbsoluteFill>
      <Stage camera={{position: [0, 10, 20], fov: 42}}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[6, 10, 4]} intensity={2.2} />
        <pointLight position={[0, -2, 0]} color="#ff8a30" intensity={40 * w} decay={2} />
        <Stars t={t} />
        <group position={[0, 0, dolly]} rotation={[0, 0.5 + 0.05 * t, 0]}>
          <mesh geometry={surf} position={[0, -0.02, 0]} frustumCulled={false}>
            <meshStandardMaterial color="#0f1c3d" emissive="#08122a" roughness={0.55} metalness={0.25}
              side={THREE.DoubleSide} />
          </mesh>
          <lineSegments geometry={lineGeo} frustumCulled={false}>
            <lineBasicMaterial vertexColors transparent opacity={0.9} />
          </lineSegments>
          <Photon fn={marble} t={t} t0={startM} t1={D + 1} color="#ffcc33" size={0.3} span={1.8} n={64} />
          <mesh position={mp} visible={t >= startM} scale={0.01} />
          <group position={[0, depthAt(0, 0, w) + 0.05, 0]}>
            <BlackHoleObject t={t} fade={hA} radius={0.9} tilt={0} halo={false} />
          </group>
        </group>
      </Stage>
      <Grade />
    </AbsoluteFill>
  );
};
