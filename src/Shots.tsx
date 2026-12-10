import React from "react";
import {AbsoluteFill, Img, OffthreadVideo, Sequence, interpolate, staticFile, useVideoConfig} from "remotion";
import {noise2D} from "@remotion/noise";
import {Grade, Hud, Spotlight, clamp, ease, useSec} from "./engine";
import {FONT, GOLD, PAPER, SAFE_R, SAFE_T, TRACK, TYPE} from "./theme";
import {OverlayLabels, ShotOverlays} from "./overlays";
import {LightSweep} from "./cards";
import {H, OV, W, camAt, shotSpan, toScreen} from "./shotMath";
import type {Beat, Shot} from "./types";

const seedOf = (s: string) => s.split("").reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 100000, 7);

/**
 * Jab koi media download na ho paye to kaali screen ki jagah procedural starfield.
 * Deterministic hai, isliye har render me same dikhta hai.
 */
const SpaceFallback: React.FC<{seed: number; t: number}> = ({seed, t}) => {
  const stars = React.useMemo(() => {
    let s = seed * 7919 + 13;
    const r = () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
    return Array.from({length: 260}, () => ({
      x: r() * 100,
      y: r() * 100,
      d: 1.2 + r() * 3.2,
      o: 0.35 + r() * 0.65,
    }));
  }, [seed]);
  return (
    <AbsoluteFill style={{background: "radial-gradient(ellipse at 58% 42%, #0c1734 0%, #04060c 72%)"}}>
      <AbsoluteFill style={{
        background: "radial-gradient(ellipse 46% 36% at 28% 66%, rgba(72,112,220,.18), transparent 70%)",
        filter: "blur(28px)",
      }} />
      <AbsoluteFill style={{
        background: "radial-gradient(ellipse 40% 30% at 74% 28%, rgba(196,126,62,.13), transparent 70%)",
        filter: "blur(38px)",
      }} />
      <AbsoluteFill style={{transform: `scale(${1 + t * 0.005})`}}>
        {stars.map((st, i) => (
          <div key={i} style={{
            position: "absolute",
            left: `${st.x}%`,
            top: `${st.y}%`,
            width: st.d * 2,
            height: st.d * 2,
            borderRadius: "50%",
            background: "#dbe7ff",
            opacity: st.o,
            boxShadow: "0 0 7px rgba(200,220,255,.55)",
          }} />
        ))}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------------- 2.5D depth ---------------- */
/** photo ke peeche halka bada plane + aage floating dust — isse flat photo me depth aata hai */
const DepthPlanes: React.FC<{src: string; par: number; lt: number; seed: number}> = ({src, par, lt, seed}) => {
  const drift = Math.max(-1, Math.min(1, lt / 7 - 0.35));
  const motes = React.useMemo(() => {
    let s = seed * 3313 + 5;
    const r = () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
    return Array.from({length: 14}, () => ({x: r() * 100, y: r() * 100, d: 2 + r() * 5, o: 0.05 + r() * 0.12}));
  }, [seed]);

  return (
    <>
      {/* back plane: thoda bada, blur, camera ke ulta chalta hai */}
      <Img src={src} style={{
        position: "absolute", width: "100%", height: "100%", objectFit: "cover",
        filter: "blur(46px) brightness(.42) saturate(1.15)",
        transform: `scale(${1.3 + 0.06 * par}) translate(${-18 * par * drift}px, ${-9 * par * drift}px)`,
      }} />
      {/* front plane: floating dust motes */}
      <AbsoluteFill style={{transform: `translate(${16 * par * drift}px, ${6 * par * drift}px)`, opacity: 0.9}}>
        {motes.map((m, i) => (
          <div key={i} style={{
            position: "absolute", left: `${m.x}%`, top: `${m.y}%`,
            width: m.d, height: m.d, borderRadius: "50%",
            background: "#fff", opacity: m.o, filter: "blur(1.4px)",
          }} />
        ))}
      </AbsoluteFill>
    </>
  );
};

const ShotView: React.FC<{shot: Shot; dur: number; st: number}> = ({shot, dur, st}) => {
  const lt = useSec();
  const e = interpolate(lt, [0, OV], [0, 1], {...clamp, easing: ease});
  const cam = camAt(shot, lt, dur);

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
  const par = shot.parallax ?? 0.75;

  const media = () => {
    if (!shot.src) return <SpaceFallback seed={seedOf(shot.id)} t={lt} />;
    const src = staticFile(shot.src);
    if (kind === "video") {
      return <OffthreadVideo src={src} muted style={{width: "100%", height: "100%", objectFit: "cover"}} />;
    }
    if (fit === "cover") {
      return <Img src={src} style={{width: "100%", height: "100%", objectFit: "cover"}} />;
    }
    return (
      <>
        <DepthPlanes src={src} par={par} lt={lt} seed={seedOf(shot.id)} />
        <Img src={src} style={{
          position: "absolute", width: "100%", height: "100%", objectFit: "contain",
          filter: "drop-shadow(0 30px 60px rgba(0,0,0,.85))",
        }} />
      </>
    );
  };

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{
        opacity: op, clipPath: clip, WebkitClipPath: clip,
        maskImage: mask, WebkitMaskImage: mask,
        filter: `blur(${blur}px) hue-rotate(${hue}deg)`,
        transform: `perspective(1800px) translateX(${tx}px) rotateY(${rot}deg) scale(${mult})`,
      }}>
        <AbsoluteFill style={{
          overflow: "hidden", background: "#04060c",
          transform: `translate(${cam.mx}px, ${cam.my}px) perspective(1600px) rotateY(${cam.ry}deg) scale(${cam.sc})`,
        }}>
          {media()}
        </AbsoluteFill>
      </AbsoluteFill>
      {shot.overlays && shot.overlays.length > 0 && (
        <>
          <ShotOverlays overlays={shot.overlays} shot={shot} st={st} dur={dur} lt={lt} />
          <OverlayLabels overlays={shot.overlays} shot={shot} st={st} dur={dur} lt={lt} />
        </>
      )}
      {(shot.trans === "whip" || shot.trans === "slide" || shot.trans === "zoom") && (
        <LightSweep from={0} dur={16} strength={0.4} />
      )}
      {shot.leak && lt < 1.1 && (
        <AbsoluteFill style={{
          mixBlendMode: "screen", opacity: Math.max(0, 1 - lt) * 0.85,
          background: `radial-gradient(ellipse 55% 95% at ${10 + lt * 70}% 45%, rgba(255,175,90,.95), rgba(255,90,30,0) 70%)`,
        }} />
      )}
      {shot.label && (
        <div style={{
          position: "absolute", right: SAFE_R, top: SAFE_T, display: "flex", alignItems: "center", gap: 14,
          opacity: interpolate(lt, [0.6, 1.1], [0, 1], clamp),
        }}>
          <div style={{fontFamily: FONT, fontWeight: 700, fontSize: TYPE.label, letterSpacing: TRACK.label,
            color: PAPER, textShadow: "0 2px 12px #000"}}>{shot.label.toUpperCase()}</div>
          <div style={{width: 5, height: 34, background: GOLD}} />
        </div>
      )}
    </AbsoluteFill>
  );
};

/* ---------------- magnifier lens (photo ke part ka zoom) ---------------- */
/**
 * Circle ab shot ke camera ke saath chalta hai (zoom/pan ho to bhi photo ke usi hisse par
 * rehta hai), aur andar wahi photo usi transform + magnification ke saath dikhti hai.
 */
const LensView: React.FC<{lens: any; shots: Shot[]; total: number}> = ({lens, shots, total}) => {
  const t = useSec();
  const span = shotSpan(shots, lens.shot, total);
  if (!span || !span.shot.src || (span.shot.kind ?? "image") === "video") return null;

  const st = lens.t ?? 0;
  const dur = lens.dur ?? 4;
  const o = interpolate(t, [st, st + 0.5, st + dur - 0.5, st + dur], [0, 1, 1, 0], clamp);
  if (o <= 0.001) return null;

  const p = interpolate(t, [st, st + 0.8], [0, 1], {...clamp, easing: ease});
  const cam = camAt(span.shot, Math.max(0, Math.min(t, span.st + span.dur) - span.st), span.dur);

  const [rx, ry, rw, rh] = lens.region as number[];
  // photo ke normalized point → screen (camera ke saath)
  const c = toScreen(rx + rw / 2, ry + rh / 2, cam);
  const bwS = rw * W * cam.sc;
  const bhS = rh * H * cam.sc;

  const R = 215;
  const left = c.x < W / 2;
  const lx = Math.min(W - R - 70, Math.max(R + 70, c.x + (left ? 1 : -1) * (bwS / 2 + R + 120)));
  const ly = Math.min(H - R - 140, Math.max(R + 150, c.y));
  const zs = Math.min(8, Math.max(1.8, (R * 1.6) / Math.max(bwS, bhS)));
  const g = 1.35 - 0.35 * p; // box thoda bada hoke settle hota hai

  const x0 = c.x - (bwS / 2) * g;
  const x1 = c.x + (bwS / 2) * g;
  const y0 = c.y - (bhS / 2) * g;
  const y1 = c.y + (bhS / 2) * g;
  const L = 30;
  const sx = c.x + (left ? 1 : -1) * (bwS / 2) * g;
  const ex = lx + (left ? -1 : 1) * R;
  const lineX = sx + (ex - sx) * p;
  const lineY = c.y + (ly - c.y) * p;

  return (
    <>
      <svg width={W} height={H} style={{position: "absolute", left: 0, top: 0, opacity: o}}>
        {[[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]].map((q, i) => (
          <path key={i} d={`M ${q[0]} ${q[1] + q[3] * L} V ${q[1]} H ${q[0] + q[2] * L}`}
            fill="none" stroke={GOLD} strokeWidth={4} strokeLinecap="square" />
        ))}
        <line x1={sx} y1={c.y} x2={lineX} y2={lineY} stroke={GOLD} strokeWidth={2.5} />
      </svg>
      <div style={{
        position: "absolute", left: lx - R, top: ly - R, width: 2 * R, height: 2 * R, borderRadius: "50%",
        overflow: "hidden", background: "#04060c", opacity: o, transform: `scale(${p})`,
        boxShadow: `0 0 0 4px ${GOLD}, 0 24px 60px rgba(0,0,0,.75)`,
      }}>
        {/* circle ke andar: pehle camera transform, phir magnification */}
        <div style={{
          position: "absolute", left: 0, top: 0, width: W, height: H, transformOrigin: "0 0",
          transform: `translate(${R - c.x * zs}px, ${R - c.y * zs}px) scale(${zs})`,
        }}>
          <div style={{
            width: W, height: H, transformOrigin: "50% 50%",
            transform: `translate(${cam.mx}px, ${cam.my}px) scale(${cam.sc})`,
          }}>
            <Img src={staticFile(span.shot.src)} style={{width: "100%", height: "100%", objectFit: "contain"}} />
          </div>
        </div>
      </div>
      {lens.label && (
        <div style={{
          position: "absolute", left: lx, top: ly + R + 46, transform: "translate(-50%,-50%)", opacity: o * p,
          fontFamily: FONT, fontWeight: 700, fontSize: 28, letterSpacing: 6, color: PAPER,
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
  const t = useSec();
  const total = beat.end - beat.start;
  const shots = [...(beat.shots ?? [])].sort((a, b) => (a.t ?? 0) - (b.t ?? 0));
  const lenses: any[] = beat.diagram?.lens ?? [];
  return (
    <AbsoluteFill style={{background: "#04060c"}}>
      {shots.length === 0 && <SpaceFallback seed={seedOf(beat.tag ?? beat.text)} t={t} />}
      {shots.map((s, i) => {
        const st = Math.min(s.t ?? 0, Math.max(0, total - 0.5));
        const nx = shots[i + 1] ? Math.min(shots[i + 1].t ?? total, total) : total + 1;
        const end = Math.max(st + 1, nx + OV);
        return (
          <Sequence key={s.id} from={Math.round(st * fps)}
            durationInFrames={Math.max(2, Math.round((end - st) * fps))} layout="none">
            <ShotView shot={s} dur={end - st} st={st} />
          </Sequence>
        );
      })}
      {lenses.map((l, i) => (
        <LensView key={i} lens={l} shots={shots} total={total} />
      ))}
      <Spotlight spots={beat.spots} shots={shots} total={total} />
      <Hud items={beat.hud} />
      <Grade />
    </AbsoluteFill>
  );
};

