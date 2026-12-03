import React, {useMemo} from "react";
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from "remotion";
import * as THREE from "three";
import {clamp, ease, Grade} from "../engine";
import {BlackHoleObject, cueAt, makeGlow, makeShell, rng, Stage, Stars} from "./common3d";
import type {Beat} from "../types";

const makeStar = () =>
  new THREE.ShaderMaterial({
    uniforms: {uTime: {value: 0}, uHeat: {value: 0}, uCool: {value: 0}},
    vertexShader: `
      varying vec3 vP; varying vec3 vN;
      void main(){
        vP = position;
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uHeat; uniform float uCool;
      varying vec3 vP; varying vec3 vN;
      void main(){
        vec3 p = normalize(vP) * 3.0;
        float n = sin(p.x*3.0+uTime*1.1) + sin(p.y*4.0-uTime*1.4) + sin(p.z*5.0+uTime*0.9)
                + 0.5*sin((p.x+p.y)*6.0+uTime*2.0);
        n = n / 3.5 * 0.5 + 0.5;
        vec3 yellow = mix(vec3(1.0,0.80,0.25), vec3(1.0,0.95,0.70), n);
        vec3 red = mix(vec3(0.90,0.12,0.03), vec3(1.0,0.45,0.10), n);
        vec3 c = mix(yellow, red, uHeat);
        c = mix(c, mix(vec3(0.55,0.75,1.0), vec3(1.0), n), uCool);
        float fr = pow(1.0 - max(0.0, dot(normalize(vN), vec3(0.0,0.0,1.0))), 2.0);
        c += fr * 0.6;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });

const NP = 520;

export const Star3D: React.FC<{beat: Beat; dur: number}> = ({beat, dur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = f / fps;
  const D = dur / fps;
  const swell = cueAt(beat, "swell", 0.18, D);
  const boom = Math.max(swell + 0.5, cueAt(beat, "boom", 0.5, D));
  const tb = Math.max(0, t - boom);

  const star = useMemo(makeStar, []);
  const glow = useMemo(() => makeGlow("#ffb347", 2.2), []);
  const shell = useMemo(() => makeShell("#ffe6bd", 2.4), []);
  const shell2 = useMemo(() => makeShell("#9fc4ff", 3), []);
  const dirs = useMemo(() => {
    const rnd = rng(11);
    const d = new Float32Array(NP * 4);
    for (let i = 0; i < NP; i++) {
      const u = rnd() * 2 - 1;
      const a = rnd() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      d[i * 4] = s * Math.cos(a);
      d[i * 4 + 1] = u;
      d[i * 4 + 2] = s * Math.sin(a);
      d[i * 4 + 3] = 3 + rnd() * 10;
    }
    return d;
  }, []);
  const pgeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
    return g;
  }, []);

  const heat = t < boom ? interpolate(t, [swell, boom], [0, 1], clamp) : 1;
  const cool = interpolate(tb, [0, 0.8], [0, 1], clamp);
  star.uniforms.uTime.value = t;
  star.uniforms.uHeat.value = heat;
  star.uniforms.uCool.value = cool;
  const gc = new THREE.Color("#ffb347").lerp(new THREE.Color("#ff3b1f"), heat).lerp(new THREE.Color("#9fc4ff"), cool);
  glow.uniforms.uColor.value.copy(gc);

  const appear = interpolate(t, [0, 1], [0.3, 1], {...clamp, easing: ease});
  const pre = interpolate(t, [0, swell, boom], [0.9, 1.3, 3.6], {...clamp, easing: ease});
  const pulse = 1 + 0.035 * Math.sin(t * 9) * interpolate(t, [swell, boom], [0.3, 1], clamp);
  const shrink = interpolate(tb, [0.3, 2.8], [0, 1], {...clamp, easing: ease});
  const R = t < boom ? pre * appear * pulse : interpolate(shrink, [0, 1], [3.6, 0.8]);
  const bhA = interpolate(shrink, [0.75, 1], [0, 1], clamp);

  const sR = 3.6 + tb * 8;
  shell.uniforms.uOpacity.value = interpolate(tb, [0.15, 2.2], [1, 0], clamp) * (tb > 0 ? 1 : 0);
  const sR2 = 3.6 + Math.max(0, tb - 0.3) * 6;
  shell2.uniforms.uOpacity.value = interpolate(tb, [0.4, 2.6], [0.8, 0], clamp) * (tb > 0.3 ? 1 : 0);

  const pa = pgeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < NP; i++) {
    const d = 3.2 + dirs[i * 4 + 3] * tb;
    pa.setXYZ(i, dirs[i * 4] * d, dirs[i * 4 + 1] * d, dirs[i * 4 + 2] * d);
  }
  pa.needsUpdate = true;
  const pOp = tb > 0 ? interpolate(tb, [0.3, 3.5], [1, 0], clamp) : 0;

  const decay = tb > 0 ? Math.exp(-tb * 4) : 0;
  const shx = Math.sin(t * 53) * 0.3 * decay;
  const shy = Math.cos(t * 47) * 0.22 * decay;
  const dolly = interpolate(t, [0, boom, D], [-2, 0, 3], {...clamp, easing: ease});
  const flash = interpolate(t, [boom, boom + 0.06, boom + 0.55], [0, 0.95, 0], clamp);

  return (
    <AbsoluteFill>
      <Stage camera={{position: [0, 0, 16], fov: 40}}>
        <Stars t={t} />
        <group position={[shx, shy, dolly]}>
          <mesh scale={R} visible={shrink < 1}>
            <sphereGeometry args={[1, 64, 64]} />
            <primitive object={star} attach="material" />
          </mesh>
          <mesh scale={R * 1.4} visible={shrink < 1}>
            <sphereGeometry args={[1, 48, 48]} />
            <primitive object={glow} attach="material" />
          </mesh>
          <mesh scale={sR} visible={tb > 0}>
            <sphereGeometry args={[1, 64, 48]} />
            <primitive object={shell} attach="material" />
          </mesh>
          <mesh scale={sR2} visible={tb > 0.3}>
            <sphereGeometry args={[1, 64, 48]} />
            <primitive object={shell2} attach="material" />
          </mesh>
          <points geometry={pgeo} visible={tb > 0} frustumCulled={false}>
            <pointsMaterial color="#ffd9a0" size={0.24} sizeAttenuation transparent opacity={pOp}
              blending={THREE.AdditiveBlending} depthWrite={false} />
          </points>
          <BlackHoleObject t={t} fade={bhA} radius={0.8} tilt={0.25} />
        </group>
      </Stage>
      <AbsoluteFill style={{background: "#fff", opacity: flash}} />
      <Grade />
    </AbsoluteFill>
  );
};
