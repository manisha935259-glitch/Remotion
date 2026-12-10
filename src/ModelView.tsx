import React, {useEffect, useMemo, useState} from "react";
import {AbsoluteFill, cancelRender, continueRender, delayRender, interpolate, staticFile, useVideoConfig} from "remotion";
import {ThreeCanvas} from "@remotion/three";
import {GLTFLoader} from "three/examples/jsm/loaders/GLTFLoader.js";
import * as THREE from "three";
import {clamp, ease, Grade, Hud, LayerView, useSec} from "./engine";
import {FONT, GOLD, PAPER} from "./theme";
import type {Beat, ModelKey, Part} from "./types";

const CAM_Z = 30;
const FOV = 30;
const BASE_K = 0.7;
const rad = (d: number) => (d * Math.PI) / 180;

type V3 = [number, number, number];
type View = {az: number; el: number; zoom: number; tx: number; ty: number; tz: number; px: number; py: number};
type Loaded = {scene: THREE.Object3D; anchors: Record<Part, V3>};

const DEFAULTS: Record<Part, V3> = {
  all: [0, 3.49, 4.25],
  dish: [0, 1.5, 0],
  bus: [0, -0.2, 0],
  rtg: [0, -0.1, 4.0],
  boom: [0, 5.5, 9.5],
  scan: [0, 0.2, -4.0],
};

/* model ke vertices se boom, rtg aur camera platform ka centre nikalna */
const computeAnchors = (scene: THREE.Object3D): Record<Part, V3> => {
  scene.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  const acc: Record<string, number[]> = {boom: [0, 0, 0, 0], rtg: [0, 0, 0, 0], scan: [0, 0, 0, 0]};
  const add = (a: number[], x: number, y: number, z: number) => {
    a[0] += x; a[1] += y; a[2] += z; a[3] += 1;
  };
  scene.traverse((o: any) => {
    if (!o.isMesh) return;
    const pos = o.geometry && o.geometry.attributes && o.geometry.attributes.position;
    if (!pos) return;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      const {x, y, z} = v;
      if (z > 6) add(acc.boom, x, y, z);
      else if (z > 3.3 && z < 5.0 && y < 0.9 && Math.abs(x) < 2) add(acc.rtg, x, y, z);
      else if (z < -3.0) add(acc.scan, x, y, z);
    }
  });
  const out: Record<Part, V3> = {...DEFAULTS};
  (["boom", "rtg", "scan"] as const).forEach((k) => {
    const a = acc[k];
    if (a[3] > 50) out[k] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]];
  });
  console.log("ANCHORS", JSON.stringify(out));
  return out;
};

let cache: Promise<Loaded> | null = null;
const loadModel = (): Promise<Loaded> => {
  if (!cache) {
    cache = new Promise<Loaded>((res, rej) => {
      new GLTFLoader().load(
        staticFile("voyager.glb"),
        (g: any) => res({scene: g.scene, anchors: computeAnchors(g.scene)}),
        undefined,
        (e: any) => rej(e)
      );
    });
  }
  return cache;
};

const useModel = (): Loaded | null => {
  const [handle] = useState(() => delayRender("voyager.glb", {timeoutInMilliseconds: 600000}));
  const [m, setM] = useState<Loaded | null>(null);
  useEffect(() => {
    loadModel()
      .then((x) => {
        setM(x);
        continueRender(handle);
      })
      .catch((e) => cancelRender(e));
  }, [handle]);
  return m;
};

const makeMatrix = (v: View) => {
  const k = BASE_K * v.zoom;
  const m = new THREE.Matrix4().makeTranslation(v.px, v.py, 0);
  m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rad(v.el), rad(v.az), 0, "XYZ")));
  m.multiply(new THREE.Matrix4().makeScale(k, k, k));
  m.multiply(new THREE.Matrix4().makeTranslation(-v.tx, -v.ty, -v.tz));
  return m;
};

const project = (p: V3, v: View, w: number, h: number) => {
  const cam = new THREE.PerspectiveCamera(FOV, w / h, 0.1, 200);
  cam.position.set(0, 0, CAM_Z);
  cam.updateMatrixWorld();
  const q = new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(makeMatrix(v)).project(cam);
  return {x: (q.x * 0.5 + 0.5) * w, y: (-q.y * 0.5 + 0.5) * h};
};

const viewAt = (keys: ModelKey[], A: Record<Part, V3>, t: number): View => {
  const ks = [...keys].sort((a, b) => (a.t ?? 0) - (b.t ?? 0));
  let cur = {az: -30, el: 18, zoom: 1, px: 0, py: 0, look: "all" as Part};
  const rows = ks.map((k) => {
    cur = {
      az: k.az ?? cur.az, el: k.el ?? cur.el, zoom: k.zoom ?? cur.zoom,
      px: k.px ?? cur.px, py: k.py ?? cur.py, look: k.look ?? cur.look,
    };
    const p = A[cur.look] ?? A.all;
    return {t: k.t ?? 0, az: cur.az, el: cur.el, zoom: cur.zoom, px: cur.px, py: cur.py, tx: p[0], ty: p[1], tz: p[2]};
  });
  if (!rows.length) {
    const p = A.all;
    rows.push({t: 0, az: -30, el: 18, zoom: 1, px: 0, py: 0, tx: p[0], ty: p[1], tz: p[2]});
  }
  const xs: number[] = [];
  rows.forEach((r) => {
    let tt = r.t;
    if (xs.length && tt <= xs[xs.length - 1]) tt = xs[xs.length - 1] + 0.001;
    xs.push(tt);
  });
  const g = (n: "az" | "el" | "zoom" | "px" | "py" | "tx" | "ty" | "tz") =>
    xs.length === 1 ? rows[0][n] : interpolate(t, xs, rows.map((r) => r[n]), {...clamp, easing: ease});
  return {az: g("az"), el: g("el"), zoom: g("zoom"), px: g("px"), py: g("py"), tx: g("tx"), ty: g("ty"), tz: g("tz")};
};

const Model: React.FC<{scene: THREE.Object3D; v: View}> = ({scene, v}) => {
  const k = BASE_K * v.zoom;
  return (
    <group position={[v.px, v.py, 0]} rotation={[rad(v.el), rad(v.az), 0]} scale={k}>
      <group position={[-v.tx, -v.ty, -v.tz]}>
        <primitive object={scene} />
      </group>
    </group>
  );
};

const Stars: React.FC<{t: number}> = ({t}) => {
  const geo = useMemo(() => {
    const n = 700;
    const p = new Float32Array(n * 3);
    let s = 12345;
    const r = () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
    for (let i = 0; i < n; i++) {
      p[i * 3] = (r() - 0.5) * 150;
      p[i * 3 + 1] = (r() - 0.5) * 90;
      p[i * 3 + 2] = -30 - r() * 60;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return g;
  }, []);
  return (
    <points geometry={geo} position={[Math.sin(t * 0.05) * 2, 0, 0]} frustumCulled={false}>
      <pointsMaterial color="#cfe0ff" size={0.3} sizeAttenuation transparent opacity={0.85} depthWrite={false} />
    </points>
  );
};

export const ModelScene: React.FC<{beat: Beat}> = ({beat}) => {
  const t = useSec();
  const {width, height} = useVideoConfig();
  const m = useModel();
  const A = m ? m.anchors : DEFAULTS;
  const v = viewAt(beat.model ?? [], A, t);
  const layers = beat.layers ?? [];
  const back = layers.filter((l) => l.id.startsWith("bg"));
  const front = layers.filter((l) => !l.id.startsWith("bg"));
  return (
    <AbsoluteFill style={{background: "radial-gradient(ellipse at 50% 45%, #101a30 0%, #04060c 80%)"}}>
      {back.map((l) => (
        <LayerView key={l.id} layer={l} />
      ))}
      {m && (
        <ThreeCanvas
          width={width}
          height={height}
          camera={{position: [0, 0, CAM_Z], fov: FOV, near: 0.1, far: 200}}
          style={{position: "absolute", left: 0, top: 0}}
        >
          <ambientLight intensity={0.9} />
          <directionalLight position={[8, 10, 12]} intensity={2.4} />
          <directionalLight position={[-10, -4, -8]} intensity={1.0} color="#8fb4ff" />
          {back.length === 0 && <Stars t={t} />}
          <Model scene={m.scene} v={v} />
        </ThreeCanvas>
      )}
      {front.map((l) => (
        <LayerView key={l.id} layer={l} />
      ))}
      <Hud items={beat.hud} />
      {(beat.labels ?? []).map((L, i) => {
        const st = L.t ?? 0;
        const o = interpolate(t, [st, st + 0.5, st + L.dur - 0.5, st + L.dur], [0, 1, 1, 0], clamp);
        if (o <= 0.001) return null;
        const p = project(A[L.at] ?? A.all, v, width, height);
        const dx = L.dx ?? 240;
        const dy = L.dy ?? -150;
        const ex = Math.min(width - 80, Math.max(80, p.x + dx));
        const ey = Math.min(height - 200, Math.max(160, p.y + dy));
        const grow = interpolate(t, [st, st + 0.6], [0, 1], {...clamp, easing: ease});
        const right = dx >= 0;
        return (
          <React.Fragment key={i}>
            <AbsoluteFill style={{
              opacity: o * 0.9,
              background: `radial-gradient(circle at ${p.x}px ${p.y}px, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 170px, rgba(0,0,0,.6) 480px)`,
            }} />
            <svg width={width} height={height} style={{position: "absolute", left: 0, top: 0, opacity: o}}>
              <circle cx={p.x} cy={p.y} r={9} fill="none" stroke="#ffd400" strokeWidth={3} />
              <circle cx={p.x} cy={p.y} r={3} fill="#ffd400" />
              <line x1={p.x} y1={p.y} x2={p.x + (ex - p.x) * grow} y2={p.y + (ey - p.y) * grow} stroke="#ffd400" strokeWidth={2.5} />
              <line x1={ex} y1={ey} x2={ex + (right ? 1 : -1) * 380 * grow} y2={ey} stroke="#ffd400" strokeWidth={2.5} />
            </svg>
            <div style={{
              position: "absolute", top: ey - 26, opacity: o * grow,
              left: right ? ex : undefined, right: right ? undefined : width - ex,
              display: "flex", alignItems: "center", gap: 14,
              padding: "11px 20px", borderRadius: 6,
              background: "rgba(4,6,12,.80)",
              border: "1px solid rgba(255,255,255,.14)",
              boxShadow: "0 12px 34px rgba(0,0,0,.55)",
              fontFamily: FONT, fontWeight: 700, fontSize: 30, letterSpacing: 4, color: PAPER,
              textShadow: "0 2px 12px #000", whiteSpace: "nowrap",
            }}>
              <span style={{display: "inline-block", width: 5, height: 26, background: GOLD}} />
              {L.text.toUpperCase()}
            </div>
          </React.Fragment>
        );
      })}
      <Grade />
    </AbsoluteFill>
  );
};
