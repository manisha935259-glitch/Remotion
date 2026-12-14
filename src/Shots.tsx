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
    case "still": sc0 = 1; sc1 = 1; break;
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
  const sc = shot.nativeWidth ? 1 : sc0 + (sc1 - sc0) * k;
  const mx = x0 + (x1 - x0) * k + noise2D("sx", lt * 0.6, 0) * 5;
  const my = y0 + (y1 - y0) * k + noise2D("sy", 0, lt * 0.6) * 4;
  const ry = r0 + (r1 - r0) * k;

  let tx = 0;
  let blur = 0;
  let op = 1;
  let mult = 1;
  let clip = "none";
  let rot = 0;
  let hue = 0;
  let mask: string | undefined;
  switch (shot.trans ?? "fade") {
    case "slide": tx = (1 - e) * 1000; blur = (1 - e) * 10; op = Math.min(1, e * 3); break;
    case "whip": tx = (1 - e) * 1900; blur = (1 - e) * 28; break;
    case "zoom": mult = 1 + (1 - e) * 0.7; op = e; blur = (1 - e) * 8; break;
    case "iris": clip = `circle(${e * 78}% at 50% 50%)`; break;
    case "wipe": clip = `inset(0 ${(1 - e) * 100}% 0 0)`; break;
    case "rack": blur = (1 - e) * 30; op = Math.min(1, e * 2); break;
    case "flip": rot = (1 - e) * -75; op = Math.min(1, e * 2.5); break;
    case "blinds": {
      const bw = (e * 150).toFixed(1);
      mask = `repeating-linear-gradient(90deg, #000 0px, #000 ${bw}px, transparent ${bw}px, transparent 150px)`;
      break;
    }
    case "glitch":
      tx = Math.sin(lt * 130) * (1 - e) * 70;
      hue = (1 - e) * 140;
      op = Math.min(1, e * 3 + 0.3);
      break;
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
    if (shot.nativeWidth) {
      return <Img src={src} style={{position: "absolute", left: "50%", top: "50%", transform: "translate(-50%, -50%)", width: shot.nativeWidth, maxHeight: "90%", objectFit: "contain", outline: "2px solid #999"}} />;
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
        opacity: op, clipPath: clip, WebkitClipPath: clip,
        maskImage: mask, WebkitMaskImage: mask,
        filter: `blur(${blur}px) hue-rotate(${hue}deg)`,
        transform: `perspective(1800px) translateX(${tx}px) rotateY(${rot}deg) scale(${shot.nativeWidth ? 1 : mult})`,
      }}>
        <AbsoluteFill style={{
          overflow: "hidden", background: "#04060c",
          transform: `translate(${shot.nativeWidth ? 0 : mx}px, ${shot.nativeWidth ? 0 : my}px) perspective(1600px) rotateY(${ry}deg) scale(${sc})`,
        }}>
          {media()}
        </AbsoluteFill>
      </AbsoluteFill>
      {shot.leak && lt < 1.1 && (
        <AbsoluteFill style={{
          mixBlendMode: "screen", opacity: Math.max(0, 1 - lt) * 0.85,
          background: `radial-gradient(ellipse 55% 95% at ${10 + lt * 70}% 45%, rgba(255,175,90,.95), rgba(255,90,30,0) 70%)`,
        }} />
      )}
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

/* magnifier lens: photo ka ek hissa gol shishe mein zoom, reticle aur leader line ke saath */
const LensView: React.FC<{lens: any; shots: Shot[]}> = ({lens, shots}) => {
  const t = useSec();
  const shot = shots.find((s) => s.id === lens.shot);
  if (!shot || !shot.src || (shot.kind ?? "image") === "video") return null;
  const st = lens.t ?? 0;
  const dur = lens.dur ?? 4;
  const o = interpolate(t, [st, st + 0.5, st + dur - 0.5, st + dur], [0, 1, 1, 0], clamp);
  if (o <= 0.001) return null;
  const p = interpolate(t, [st, st + 0.8], [0, 1], {...clamp, easing: ease});
  const [rx, ry, rw, rh] = lens.region as number[];
  const cx = (rx + rw / 2) * W;
  const cy = (ry + rh / 2) * H;
  const bw = rw * W;
  const bh = rh * H;
  const R = 215;
  const right = lens.side ? lens.side === "right" : cx < W / 2;
  const lx = Math.min(W - R - 60, Math.max(R + 60, cx + (right ? 1 : -1) * (bw / 2 + R + 110)));
  const ly = Math.min(H - R - 130, Math.max(R + 130, cy));
  const zs = Math.min(7, Math.max(1.6, (R * 1.5) / Math.max(bw, bh)));
  const g = 1.5 - 0.5 * p;
  const x0 = cx - (bw / 2) * g;
  const x1 = cx + (bw / 2) * g;
  const y0 = cy - (bh / 2) * g;
  const y1 = cy + (bh / 2) * g;
  const L = 34;
  const sx = cx + (right ? 1 : -1) * (bw / 2) * g;
  const ex = lx + (right ? -1 : 1) * R;
  const lineX = sx + (ex - sx) * p;
  const lineY = cy + (ly - cy) * p;
  return (
    <>
      <svg width={W} height={H} style={{position: "absolute", left: 0, top: 0, opacity: o}}>
        {[[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]].map((c, i) => (
          <path key={i} d={`M ${c[0]} ${c[1] + c[3] * L} V ${c[1]} H ${c[0] + c[2] * L}`}
            fill="none" stroke="#ffd400" strokeWidth={4} strokeLinecap="square" />
        ))}
        <line x1={sx} y1={cy} x2={lineX} y2={lineY} stroke="#ffd400" strokeWidth={2.5} />
      </svg>
      <div style={{
        position: "absolute", left: lx - R, top: ly - R, width: 2 * R, height: 2 * R, borderRadius: "50%",
        overflow: "hidden", background: "#04060c", opacity: o, transform: `scale(${p})`,
        boxShadow: "0 0 0 4px #ffd400, 0 24px 60px rgba(0,0,0,.75)",
      }}>
        <div style={{
          position: "absolute", left: 0, top: 0, width: W, height: H, transformOrigin: "0 0",
          transform: `translate(${R - cx * zs}px, ${R - cy * zs}px) scale(${zs})`,
        }}>
          <Img src={staticFile(shot.src)} style={{width: "100%", height: "100%", objectFit: "contain"}} />
        </div>
      </div>
      {lens.label && (
        <div style={{
          position: "absolute", left: lx, top: ly + R + 44, transform: "translate(-50%,-50%)", opacity: o * p,
          fontFamily: FONT, fontWeight: 600, fontSize: 28, letterSpacing: 6, color: "#fff",
          textShadow: "0 2px 12px #000", whiteSpace: "nowrap",
        }}>
          {String(lens.label).toUpperCase()}
        </div>
      )}
    </>
  );
};

export const ShotsScene: React.FC<{beat: Beat}> = ({beat}) => {
  const {fps} = useVideoConfig();
  const total = beat.end - beat.start;
  const shots = [...(beat.shots ?? [])].sort((a, b) => (a.t ?? 0) - (b.t ?? 0));
  const lenses: any[] = beat.diagram?.lens ?? [];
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
      {lenses.map((l, i) => (
        <LensView key={i} lens={l} shots={shots} />
      ))}
      <Spotlight spots={beat.spots} />
      <Hud items={beat.hud} />
      <Grade />
    </AbsoluteFill>
  );
};
