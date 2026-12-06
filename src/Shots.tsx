import React from "react";
import {AbsoluteFill, Img, OffthreadVideo, Sequence, interpolate, staticFile, useVideoConfig} from "remotion";
import {noise2D} from "@remotion/noise";
import {Grade, Hud, Spotlight, clamp, ease, useSec} from "./engine";
import type {Beat, Shot} from "./types";

const FONT = "Helvetica Neue, Helvetica, Arial, sans-serif";
const W = 1920;
const H = 1080;
const OV = 0.7;

const ShotView: React.FC<{shot: Shot; dur: number}> = ({shot, dur}) => {
  const lt = useSec();
  const e = interpolate(lt, [0, OV], [0, 1], {...clamp, easing: ease});
  const show = Math.max(0.5, dur - OV);
  const k = interpolate(lt, [0, show], [0, 1], clamp);

  let sc0 = 1.04;
  let sc1 = 1.16;
  let x0 = 0;
  let x1 = 0;
  let y0 = 0;
  let y1 = 0;
  let r0 = 0;
  let r1 = 0;
  switch (shot.move ?? "push") {
    case "pull": sc0 = 1.18; sc1 = 1.04; break;
    case "panL": sc0 = 1.14; sc1 = 1.14; x0 = 70; x1 = -70; break;
    case "panR": sc0 = 1.14; sc1 = 1.14; x0 = -70; x1 = 70; break;
    case "panU": sc0 = 1.14; sc1 = 1.14; y0 = 60; y1 = -60; break;
    case "panD": sc0 = 1.14; sc1 = 1.14; y0 = -60; y1 = 60; break;
    case "tilt": sc0 = 1.06; sc1 = 1.1; r0 = -9; r1 = 9; break;
    default: break;
  }
  if (shot.focus) {
    const [fa, fb, fc, fd] = shot.focus;
    const sf = Math.min(3.4, Math.max(1.3, 0.8 / Math.max(fc, fd)));
    sc0 = 1.04;
    sc1 = sf;
    x1 = (0.5 - (fa + fc / 2)) * W * sf;
    y1 = (0.5 - (fb + fd / 2)) * H * sf;
  }
  const sc = sc0 + (sc1 - sc0) * k;
  const mx = x0 + (x1 - x0) * k + noise2D("sx", lt * 0.6, 0) * 5;
  const my = y0 + (y1 - y0) * k + noise2D("sy", 0, lt * 0.6) * 4;
  const ry = r0 + (r1 - r0) * k;

  let tx = 0;
  let blur = 0;
  let op = 1;
  let mult = 1;
  let clip = "none";
  let rot = 0;
  switch (shot.trans ?? "fade") {
    case "slide": tx = (1 - e) * 1000; blur = (1 - e) * 10; op = Math.min(1, e * 3); break;
    case "whip": tx = (1 - e) * 1900; blur = (1 - e) * 28; break;
    case "zoom": mult = 1 + (1 - e) * 0.7; op = e; blur = (1 - e) * 8; break;
    case "iris": clip = `circle(${e * 78}% at 50% 50%)`; break;
    case "wipe": clip = `inset(0 ${(1 - e) * 100}% 0 0)`; break;
    case "rack": blur = (1 - e) * 30; op = Math.min(1, e * 2); break;
    case "flip": rot = (1 - e) * -75; op = Math.min(1, e * 2.5); break;
    default: op = e; break;
  }

  const kind = shot.kind ?? "image";
  const fit = shot.fit ?? "contain";
  const media = () => {
    if (!shot.src) return null;
    const src = staticFile(shot.src);
    if (kind === "video") {
      return <OffthreadVideo src={src} muted style={{width: "100%", height: "100%", objectFit: "cover"}} />;
    }
    if (fit === "cover") {
      return <Img src={src} style={{width: "100%", height: "100%", objectFit: "cover"}} />;
    }
    return (
      <>
        <Img src={src} style={{position: "absolute", width: "100%", height: "100%", objectFit: "cover",
          filter: "blur(40px) brightness(.35)", transform: "scale(1.25)"}} />
        <Img src={src} style={{position: "absolute", width: "100%", height: "100%", objectFit: "contain",
          filter: "drop-shadow(0 30px 60px rgba(0,0,0,.8))"}} />
      </>
    );
  };

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{
        opacity: op, clipPath: clip, WebkitClipPath: clip, filter: `blur(${blur}px)`,
        transform: `perspective(1800px) translateX(${tx}px) rotateY(${rot}deg) scale(${mult})`,
      }}>
        <AbsoluteFill style={{
          overflow: "hidden", background: "#04060c",
          transform: `translate(${mx}px, ${my}px) perspective(1600px) rotateY(${ry}deg) scale(${sc})`,
        }}>
          {media()}
        </AbsoluteFill>
      </AbsoluteFill>
      {shot.label && (
        <div style={{
          position: "absolute", right: 130, top: 120, display: "flex", alignItems: "center", gap: 14,
          opacity: interpolate(lt, [0.6, 1.1], [0, 1], clamp),
        }}>
          <div style={{fontFamily: FONT, fontWeight: 600, fontSize: 28, letterSpacing: 6, color: "#fff",
            textShadow: "0 2px 12px #000"}}>{shot.label.toUpperCase()}</div>
          <div style={{width: 4, height: 34, background: "#ffd400"}} />
        </div>
      )}
    </AbsoluteFill>
  );
};

export const ShotsScene: React.FC<{beat: Beat}> = ({beat}) => {
  const {fps} = useVideoConfig();
  const total = beat.end - beat.start;
  const shots = [...(beat.shots ?? [])].sort((a, b) => (a.t ?? 0) - (b.t ?? 0));
  return (
    <AbsoluteFill style={{background: "#04060c"}}>
      {shots.map((s, i) => {
        const st = Math.min(s.t ?? 0, Math.max(0, total - 0.5));
        const nx = shots[i + 1] ? Math.min(shots[i + 1].t ?? total, total) : total + 1;
        const end = Math.max(st + 1, nx + OV);
        return (
          <Sequence key={s.id} from={Math.round(st * fps)}
            durationInFrames={Math.max(2, Math.round((end - st) * fps))} layout="none">
            <ShotView shot={s} dur={end - st} />
          </Sequence>
        );
      })}
      <Spotlight spots={beat.spots} />
      <Hud items={beat.hud} />
      <Grade />
    </AbsoluteFill>
  );
};
