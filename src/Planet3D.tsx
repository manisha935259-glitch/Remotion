import React, {useEffect, useMemo, useState} from "react";
import {AbsoluteFill, cancelRender, continueRender, delayRender, interpolate, staticFile, useVideoConfig} from "remotion";
import {ThreeCanvas} from "@remotion/three";
import {GLTFLoader} from "three/examples/jsm/loaders/GLTFLoader.js";
import * as THREE from "three";
import {clamp, Grade, LayerView, useSec} from "./engine";
import type {Beat} from "./types";

const FONT = "Helvetica Neue, Helvetica, Arial, sans-serif";
const rad = (d: number) => (d * Math.PI) / 180;
const JUP_X = 16;
const SAT_X = 46;

type Assets = {model: THREE.Object3D; jup: THREE.Texture; sat: THREE.Texture; ring: THREE.Texture};

let modelP: Promise<THREE.Object3D> | null = null;
const loadVoyager = (): Promise<THREE.Object3D> => {
  if (!modelP) {
    modelP = new Promise((res, rej) => {
      new GLTFLoader().load(staticFile("voyager.glb"), (g: any) => res(g.scene), undefined, (e: any) => rej(e));
    });
  }
  return modelP;
};

const bandTex = (colors: string[], seed: number) => {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d")!;
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  let y = 0;
  while (y < 512) {
    const h = 6 + rnd() * 28;
    g.fillStyle = colors[Math.floor(rnd() * colors.length)];
    g.fillRect(0, y, 1024, h);
    y += h;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const ringTex = () => {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 4;
  const g = c.getContext("2d")!;
  for (let x = 0; x < 512; x++) {
    const u = x / 512;
    let a = 0.15 + 0.8 * Math.abs(Math.sin(u * 38) * Math.sin(u * 11 + 1));
    if (u > 0.62 && u < 0.68) a = 0.04;
    if (u < 0.05 || u > 0.97) a *= 0.3;
    g.fillStyle = `rgba(225,205,160,${Math.min(1, a)})`;
    g.fillRect(x, 0, 1, 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/* NASA ka cylindrical map: 2:1 canvas ke beech mein, upar-neeche ki kinaare phaila kar */
const jupMap = (src: string) =>
  new Promise<THREE.Texture>((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = 2048;
      c.height = 1024;
      const g = c.getContext("2d")!;
      const sh = Math.min(1024, (2048 * img.height) / img.width);
      const y0 = (1024 - sh) / 2;
      g.drawImage(img, 0, y0, 2048, sh);
      if (y0 > 1) {
        g.drawImage(img, 0, 0, img.width, 1, 0, 0, 2048, y0);
        g.drawImage(img, 0, img.height - 1, img.width, 1, 0, y0 + sh, 2048, y0);
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      res(t);
    };
    img.onerror = rej;
    img.src = staticFile(src);
  });

const cache: Record<string, Promise<Assets>> = {};
const loadAssets = (mapSrc?: string): Promise<Assets> => {
  const k = mapSrc ?? "none";
  if (!cache[k]) {
    cache[k] = (async () => {
      const model = await loadVoyager();
      const fallback = () => bandTex(["#d9a066", "#b9763d", "#e9c59a", "#8c4f26", "#f1dcc0"], 3);
      let jup: THREE.Texture;
      try {
        jup = mapSrc ? await jupMap(mapSrc) : fallback();
      } catch (e) {
        jup = fallback();
      }
      const sat = bandTex(["#e8d9a8", "#d9c58c", "#cdb67a", "#efe2b7", "#c9ad6f"], 7);
      return {model, jup, sat, ring: ringTex()};
    })();
  }
  return cache[k];
};

const useAssets = (mapSrc?: string): Assets | null => {
  const [handle] = useState(() => delayRender("planet assets", {timeoutInMilliseconds: 600000}));
  const [a, setA] = useState<Assets | null>(null);
  useEffect(() => {
    loadAssets(mapSrc)
      .then((x) => {
        setA(x);
        continueRender(handle);
      })
      .catch((e) => cancelRender(e));
  }, [handle, mapSrc]);
  return a;
};

const glowMat = (color: string) =>
  new THREE.ShaderMaterial({
    uniforms: {uColor: {value: new THREE.Color(color)}},
    vertexShader: "varying vec3 vN; void main(){vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
    fragmentShader: "uniform vec3 uColor; varying vec3 vN; void main(){float i=pow(max(0.0,0.7-dot(vN,vec3(0.0,0.0,1.0))),3.0); gl_FragColor=vec4(uColor*i*2.0,i);}",
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
  });

const ringGeo = (inner: number, outer: number) => {
  const g = new THREE.RingGeometry(inner, outer, 128, 1);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    uv.setXY(i, (v.length() - inner) / (outer - inner), 0.5);
  }
  return g;
};

const Stars: React.FC<{dx: number}> = ({dx}) => {
  const geo = useMemo(() => {
    const n = 900;
    const p = new Float32Array(n * 3);
    let s = 4242;
    const r = () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
    for (let i = 0; i < n; i++) {
      p[i * 3] = (r() - 0.5) * 160;
      p[i * 3 + 1] = (r() - 0.5) * 90;
      p[i * 3 + 2] = -40 - r() * 60;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return g;
  }, []);
  return (
    <points geometry={geo} position={[dx, 0, 0]} frustumCulled={false}>
      <pointsMaterial color="#cfe0ff" size={0.35} sizeAttenuation transparent opacity={0.85} depthWrite={false} />
    </points>
  );
};

export const PlanetScene: React.FC<{beat: Beat}> = ({beat}) => {
  const t = useSec();
  const {width, height} = useVideoConfig();
  const d = beat.diagram ?? {};
  const mapSrc = (beat.layers ?? []).find((l) => l.id === "map")?.src;
  const A = useAssets(mapSrc);
  const voy = useMemo(() => (A ? A.model.clone(true) : null), [A]);
  const jg = useMemo(() => glowMat("#ffb36b"), []);
  const sg = useMemo(() => glowMat("#ffe2a0"), []);
  const rg = useMemo(() => ringGeo(5.6, 9.6), []);

  const D = beat.end - beat.start;
  const tj = d.jup?.t ?? 2;
  const ts = Math.max(tj + 2, d.sat?.t ?? 6.5);
  const vx = interpolate(t, [0, tj, ts, Math.max(ts + 1, D)], [0, JUP_X, SAT_X, SAT_X + 16], clamp);
  const near = (px: number) => Math.exp(-(((vx - px) / 7) ** 2));
  const nr = Math.max(near(JUP_X), near(SAT_X));
  const zV = 2.5 + 3.5 * nr;
  const yV = 0.3 + 0.5 * Math.sin(t * 0.9) - 0.8 * nr;
  const worldX = -vx - 2;

  const tagJ = interpolate(t, [tj - 1.5, tj - 0.5, ts - 1.5, ts - 0.5], [0, 1, 1, 0], clamp);
  const tagS = interpolate(t, [ts - 1.5, ts - 0.5, Math.max(ts + 1, D - 0.5), Math.max(ts + 1.5, D)], [0, 1, 1, 0], clamp);

  return (
    <AbsoluteFill style={{background: "radial-gradient(ellipse at 50% 45%, #0b1020 0%, #02030a 80%)"}}>
      {A && voy && (
        <ThreeCanvas
          width={width}
          height={height}
          camera={{position: [0, 1.2, 16], fov: 40, near: 0.1, far: 300}}
          style={{position: "absolute", left: 0, top: 0}}
        >
          <ambientLight intensity={0.35} />
          <directionalLight position={[-30, 15, 25]} intensity={3.0} />
          <directionalLight position={[20, -8, 10]} intensity={0.6} color="#8fb4ff" />
          <Stars dx={-vx * 0.03} />
          <group position={[worldX, 0, 0]}>
            <group position={[JUP_X, 0, 0]} rotation={[0.05, t * 0.06, 0]}>
              <mesh>
                <sphereGeometry args={[5.2, 96, 96]} />
                <meshStandardMaterial map={A.jup} roughness={1} />
              </mesh>
              <mesh scale={1.1}>
                <sphereGeometry args={[5.2, 48, 48]} />
                <primitive object={jg} attach="material" />
              </mesh>
            </group>
            <group position={[SAT_X, 0, -2]} rotation={[0.1, 0, 0.45]}>
              <group rotation={[0, t * 0.05, 0]}>
                <mesh>
                  <sphereGeometry args={[4.2, 96, 96]} />
                  <meshStandardMaterial map={A.sat} roughness={1} />
                </mesh>
              </group>
              <mesh scale={1.1}>
                <sphereGeometry args={[4.2, 48, 48]} />
                <primitive object={sg} attach="material" />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} geometry={rg}>
                <meshBasicMaterial map={A.ring} transparent side={THREE.DoubleSide} depthWrite={false} />
              </mesh>
            </group>
            <group position={[vx, yV, zV]} rotation={[0.25, rad(-65) + t * 0.2, 0]}>
              <group scale={0.18}>
                <group position={[0, -3.49, -4.25]}>
                  <primitive object={voy} />
                </group>
              </group>
            </group>
          </group>
        </ThreeCanvas>
      )}
      {(beat.layers ?? []).filter((l) => l.id !== "map").map((l) => (
        <LayerView key={l.id} layer={l} />
      ))}
      {[{o: tagJ, text: "Jupiter | March 1979"}, {o: tagS, text: "Saturn | November 1980"}].map((x, i) => (
        <div key={i} style={{
          position: "absolute", right: 130, top: 120, opacity: x.o, display: "flex", alignItems: "center", gap: 14,
        }}>
          <div style={{fontFamily: FONT, fontWeight: 600, fontSize: 28, letterSpacing: 6, color: "#fff",
            textShadow: "0 2px 12px #000"}}>{x.text.toUpperCase()}</div>
          <div style={{width: 4, height: 34, background: "#ffd400"}} />
        </div>
      ))}
      <Grade />
    </AbsoluteFill>
  );
};
