import React from "react";
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {ThreeCanvas} from "@remotion/three";
import {useLoader} from "@react-three/fiber";
import {GLTFLoader} from "three/examples/jsm/loaders/GLTFLoader.js";
import * as THREE from "three";

export const MODEL_CENTER: [number, number, number] = [0, 3.49, 4.25];
export const CAM_Z = 30;
export const FOV = 30;
export const BASE_K = 0.7;

export type View = {
  az: number; el: number; zoom: number;
  tx: number; ty: number; tz: number;
  px: number; py: number;
};

const rad = (d: number) => (d * Math.PI) / 180;

export const makeMatrix = (v: View) => {
  const k = BASE_K * v.zoom;
  const m = new THREE.Matrix4().makeTranslation(v.px, v.py, 0);
  m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rad(v.el), rad(v.az), 0, "XYZ")));
  m.multiply(new THREE.Matrix4().makeScale(k, k, k));
  m.multiply(new THREE.Matrix4().makeTranslation(-v.tx, -v.ty, -v.tz));
  return m;
};

export const project = (p: [number, number, number], v: View, w: number, h: number) => {
  const cam = new THREE.PerspectiveCamera(FOV, w / h, 0.1, 200);
  cam.position.set(0, 0, CAM_Z);
  cam.updateMatrixWorld();
  const q = new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(makeMatrix(v)).project(cam);
  return {x: (q.x * 0.5 + 0.5) * w, y: (-q.y * 0.5 + 0.5) * h, z: q.z};
};

const Model: React.FC<{v: View; children?: React.ReactNode}> = ({v, children}) => {
  const gltf = useLoader(GLTFLoader, staticFile("voyager.glb")) as any;
  const k = BASE_K * v.zoom;
  return (
    <group position={[v.px, v.py, 0]} rotation={[rad(v.el), rad(v.az), 0]} scale={k}>
      <group position={[-v.tx, -v.ty, -v.tz]}>
        <primitive object={gltf.scene} />
        {children}
      </group>
    </group>
  );
};

export const ModelStage: React.FC<{v: View; children?: React.ReactNode}> = ({v, children}) => {
  const {width, height} = useVideoConfig();
  return (
    <ThreeCanvas
      width={width}
      height={height}
      camera={{position: [0, 0, CAM_Z], fov: FOV, near: 0.1, far: 200}}
      style={{position: "absolute", left: 0, top: 0}}
    >
      <ambientLight intensity={0.9} />
      <directionalLight position={[8, 10, 12]} intensity={2.4} />
      <directionalLight position={[-10, -4, -8]} intensity={1.0} color="#8fb4ff" />
      <Model v={v}>{children}</Model>
    </ThreeCanvas>
  );
};

/* ---------------- calibration 2: close-ups ---------------- */
const mk = (name: string, c: [number, number, number], zoom: number, az: number, el: number) => ({
  name, az, el, zoom, tx: c[0], ty: c[1], tz: c[2], px: 0, py: 0,
});

const VIEWS = [
  mk("0 (ignore)", [0, 3.49, 4.25], 1.1, 0, 0),
  mk("1 BUS close, az 30 el 20", [0, 0.2, 0], 3, 30, 20),
  mk("2 BUS from below, az -60 el -15", [0, 0, 0], 3, -60, -15),
  mk("3 LEFT truss (z -3), side az 90", [0, 0, -3], 3.5, 90, 8),
  mk("4 LEFT truss (z -3), az 35 el 25", [0, 0, -3], 3.5, 35, 25),
  mk("5 RIGHT truss (z 4.5), side az 90", [0, 0, 4.5], 3, 90, 8),
  mk("6 RIGHT truss (z 4.5), az -40 el 25", [0, 0, 4.5], 3, -40, 25),
  mk("7 DISH, az 20 el 35", [0, 1.5, 0], 3, 20, 35),
  mk("8 BOOM tip, side az 90", [0, 7, 10], 1.8, 90, 0),
];

type Tick = {p: [number, number, number]; t: string; c: string};
const ticks: Tick[] = [];
for (let x = -5; x <= 5; x++) if (x !== 0) ticks.push({p: [x, 0, 0], t: `x${x}`, c: "#ff6b6b"});
for (let y = -3; y <= 10; y++) ticks.push({p: [0, y, 0], t: y === 0 ? "0" : `y${y}`, c: "#6bff8a"});
for (let z = -6; z <= 14; z++) if (z !== 0) ticks.push({p: [0, 0, z], t: `z${z}`, c: "#6bb6ff"});

const Wire: React.FC<{c: [number, number, number]; s: [number, number, number]; color: string}> = ({c, s, color}) => (
  <mesh position={c} renderOrder={10}>
    <boxGeometry args={s} />
    <meshBasicMaterial color={color} wireframe depthTest={false} transparent />
  </mesh>
);

const Bar: React.FC<{c: [number, number, number]; s: [number, number, number]; color: string}> = ({c, s, color}) => (
  <mesh position={c} renderOrder={11}>
    <boxGeometry args={s} />
    <meshBasicMaterial color={color} depthTest={false} transparent opacity={0.8} />
  </mesh>
);

export const Calib: React.FC = () => {
  const f = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const v = VIEWS[Math.min(f, VIEWS.length - 1)];
  return (
    <AbsoluteFill style={{background: "radial-gradient(ellipse at 50% 45%, #101a30 0%, #04060c 80%)"}}>
      <ModelStage v={v}>
        <Bar c={[0, 0, 0]} s={[14, 0.03, 0.03]} color="#ff6b6b" />
        <Bar c={[0, 4, 0]} s={[0.03, 14, 0.03]} color="#6bff8a" />
        <Bar c={[0, 0, 4]} s={[0.03, 0.03, 20]} color="#6bb6ff" />
        <Wire c={[0, 1.505, 0]} s={[3.81, 1.61, 3.81]} color="#ff9933" />
        <Wire c={[0, 0.805, 0]} s={[1.84, 0.4, 1.84]} color="#ff33cc" />
      </ModelStage>
      {ticks.map((t, i) => {
        const q = project(t.p, v, width, height);
        if (q.x < 0 || q.x > width || q.y < 0 || q.y > height) return null;
        return (
          <div key={i} style={{position: "absolute", left: q.x, top: q.y, transform: "translate(-50%,-50%)",
            fontFamily: "Menlo, Consolas, monospace", fontWeight: 700, fontSize: 20, color: t.c,
            textShadow: "0 0 5px #000, 0 0 5px #000"}}>
            {t.t}
          </div>
        );
      })}
      <div style={{position: "absolute", left: 30, top: 24, fontFamily: "Menlo, Consolas, monospace",
        fontSize: 28, color: "#fff", textShadow: "0 2px 8px #000"}}>
        VIEW {v.name}
      </div>
      <div style={{position: "absolute", left: 30, top: 66, fontFamily: "Menlo, Consolas, monospace",
        fontSize: 20, color: "#cfd8ea", textShadow: "0 2px 8px #000"}}>
        X lal, Y hara, Z neela | orange = dish | pink = dish hub
      </div>
    </AbsoluteFill>
  );
};
