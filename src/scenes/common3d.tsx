import React, {useMemo} from "react";
import {AbsoluteFill, useVideoConfig} from "remotion";
import {ThreeCanvas} from "@remotion/three";
import * as THREE from "three";
import type {Beat} from "../types";

export const rng = (seed: number) => {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/* named cue time (scene seconds) or fallback fraction of the scene */
export const cueAt = (beat: Beat, name: string, frac: number, D: number): number => {
  const v = beat.cues?.[name];
  const x = typeof v === "number" ? v : frac * D;
  return Math.min(Math.max(x, 0.15), Math.max(0.3, D - 0.4));
};

export const Stage: React.FC<{camera?: any; children: React.ReactNode}> = ({camera, children}) => {
  const {width, height} = useVideoConfig();
  return (
    <>
      <AbsoluteFill style={{background: "radial-gradient(ellipse at 50% 50%, #0a0f1e 0%, #02030a 80%)"}} />
      <ThreeCanvas
        width={width}
        height={height}
        camera={camera ?? {position: [0, 0, 16], fov: 40}}
        style={{position: "absolute", left: 0, top: 0}}
      >
        {children}
      </ThreeCanvas>
    </>
  );
};

export const Stars: React.FC<{t: number; n?: number; r?: number}> = ({t, n = 1500, r = 70}) => {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const rnd = rng(7);
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1;
      const a = rnd() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const rad = r * (0.6 + 0.4 * rnd());
      p[i * 3] = rad * s * Math.cos(a);
      p[i * 3 + 1] = rad * u;
      p[i * 3 + 2] = rad * s * Math.sin(a);
    }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return g;
  }, [n, r]);
  return (
    <points geometry={geo} rotation={[0, t * 0.012, 0]} frustumCulled={false}>
      <pointsMaterial color="#cfe0ff" size={0.2} sizeAttenuation transparent opacity={0.85} depthWrite={false} />
    </points>
  );
};

const VERT_N = `
varying vec3 vN;
void main(){
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/* soft glow around a sphere (use on a bigger sphere) */
export const makeGlow = (color: string, power = 3) =>
  new THREE.ShaderMaterial({
    uniforms: {uColor: {value: new THREE.Color(color)}, uPower: {value: power}, uOpacity: {value: 1}},
    vertexShader: VERT_N,
    fragmentShader: `
      uniform vec3 uColor; uniform float uPower; uniform float uOpacity; varying vec3 vN;
      void main(){
        float i = pow(max(0.0, 0.72 - dot(vN, vec3(0.0, 0.0, 1.0))), uPower);
        i = clamp(i, 0.0, 1.5);
        gl_FragColor = vec4(uColor * i * 2.0, i * uOpacity);
      }`,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
  });

/* thin bright shell (silhouette glow) for shockwaves */
export const makeShell = (color: string, power = 2.5) =>
  new THREE.ShaderMaterial({
    uniforms: {uColor: {value: new THREE.Color(color)}, uPower: {value: power}, uOpacity: {value: 1}},
    vertexShader: VERT_N,
    fragmentShader: `
      uniform vec3 uColor; uniform float uPower; uniform float uOpacity; varying vec3 vN;
      void main(){
        float i = pow(1.0 - abs(dot(vN, vec3(0.0, 0.0, 1.0))), uPower);
        gl_FragColor = vec4(uColor * 1.6, i * uOpacity);
      }`,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    transparent: true,
    depthWrite: false,
  });

/* accretion disk / lensed halo ring shader (ring lies in XY plane) */
export const makeDisk = (halo: number) =>
  new THREE.ShaderMaterial({
    uniforms: {
      uTime: {value: 0}, uIn: {value: 1.7}, uOut: {value: 6.2},
      uFade: {value: 1}, uHalo: {value: halo},
    },
    vertexShader: `
      varying vec3 vP;
      void main(){
        vP = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uIn; uniform float uOut; uniform float uFade; uniform float uHalo;
      varying vec3 vP;
      void main(){
        float r = length(vP.xy);
        float a = atan(vP.y, vP.x);
        float t = clamp((r - uIn) / (uOut - uIn), 0.0, 1.0);
        float heat = pow(1.0 - t, 2.0);
        float w1 = sin(a * 5.0 - uTime * 1.6 / (0.4 + t) + t * 9.0) * 0.5 + 0.5;
        float w2 = sin(a * 13.0 - uTime * 2.4 / (0.4 + t) + t * 21.0) * 0.5 + 0.5;
        float band = 0.45 + 0.55 * (0.6 * w1 + 0.4 * w2);
        float dop = 0.55 + 0.45 * cos(a - 0.5);
        vec3 col = mix(vec3(1.0, 0.30, 0.04), vec3(1.0, 0.92, 0.75), pow(heat, 1.3));
        float edge = smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.55, 1.0, t));
        float lens = mix(1.0, pow(abs(sin(a)), 1.2), uHalo);
        float I = heat * band * dop * edge * lens * uFade;
        gl_FragColor = vec4(col * 2.4, I);
      }`,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
  });

export const BlackHoleObject: React.FC<{
  t: number; fade?: number; radius?: number; tilt?: number; halo?: boolean;
}> = ({t, fade = 1, radius = 1.5, tilt = 0.2, halo = true}) => {
  const disk = useMemo(() => makeDisk(0), []);
  const hal = useMemo(() => makeDisk(1), []);
  const glow = useMemo(() => makeGlow("#ffb060", 4), []);
  disk.uniforms.uTime.value = t;
  disk.uniforms.uIn.value = radius * 1.12;
  disk.uniforms.uOut.value = radius * 4.3;
  disk.uniforms.uFade.value = fade;
  hal.uniforms.uTime.value = t;
  hal.uniforms.uIn.value = radius * 1.04;
  hal.uniforms.uOut.value = radius * 2.4;
  hal.uniforms.uFade.value = fade * 0.9;
  glow.uniforms.uOpacity.value = fade;
  return (
    <group visible={fade > 0.001}>
      <mesh>
        <sphereGeometry args={[radius, 64, 64]} />
        <meshBasicMaterial color="#000000" />
      </mesh>
      <mesh scale={1.22}>
        <sphereGeometry args={[radius, 48, 48]} />
        <primitive object={glow} attach="material" />
      </mesh>
      <group rotation={[-Math.PI / 2 + tilt, 0, 0]}>
        <mesh>
          <ringGeometry args={[radius * 1.12, radius * 4.3, 192, 1]} />
          <primitive object={disk} attach="material" />
        </mesh>
      </group>
      {halo && (
        <mesh>
          <ringGeometry args={[radius * 1.04, radius * 2.4, 192, 1]} />
          <primitive object={hal} attach="material" />
        </mesh>
      )}
    </group>
  );
};

/* glowing moving point with a fading trail */
export const Photon: React.FC<{
  fn: (tt: number) => [number, number, number];
  t: number; t0: number; t1: number; color?: string; size?: number; n?: number; span?: number;
}> = ({fn, t, t0, t1, color = "#ffe9a8", size = 0.2, n = 48, span = 1.2}) => {
  const line = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const m = new THREE.LineBasicMaterial({color, transparent: true, opacity: 0.85});
    const l = new THREE.Line(g, m);
    l.frustumCulled = false;
    return l;
  }, [n, color]);
  const glow = useMemo(() => makeGlow(color, 2.2), [color]);
  const end = Math.min(Math.max(t, t0), t1);
  const pa = line.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < n; i++) {
    const tt = Math.max(t0, end - span * (1 - i / (n - 1)));
    const p = fn(tt);
    pa.setXYZ(i, p[0], p[1], p[2]);
  }
  pa.needsUpdate = true;
  const head = fn(end);
  const on = t >= t0 && t <= t1;
  return (
    <group visible={on}>
      <primitive object={line} />
      <mesh position={head}>
        <sphereGeometry args={[size, 20, 20]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      <mesh position={head} scale={size * 4}>
        <sphereGeometry args={[1, 24, 24]} />
        <primitive object={glow} attach="material" />
      </mesh>
    </group>
  );
};
