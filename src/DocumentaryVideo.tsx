import React from "react";
import {
  AbsoluteFill, Sequence, Easing, Img, OffthreadVideo, Audio,
  interpolate, spring, staticFile, useCurrentFrame, useVideoConfig,
} from "remotion";
import {noise2D} from "@remotion/noise";
import rough from "roughjs";
import {Camera, Overlay, Sfx, Bgm, PhotoMode, Cam, Action} from "./Overlay";

type Word = {w: string; t: number};
export type Beat = {
  mode: "STOCK_VIDEO" | "CUTOUT_25D" | "DIAGRAM" | "NEWSPAPER" | "PHOTO";
  start: number; end: number; text: string;
  words?: Word[]; src?: string; fg?: string;
  headline?: string; highlight?: string[];
  audio?: string; cam?: Cam[]; actions?: Action[];
};
export type Props = {beats: Beat[]; bgm?: string};

const ease = Easing.bezier(0.4, 0, 0.2, 1);
const gen = rough.generator();

const Draw: React.FC<{shape: any; p: number; color?: string; w?: number}> = ({
  shape, p, color = "#ffd400", w = 6,
}) => (
  <>
    {gen.toPaths(shape).map((pp, i) => (
      <path key={i} d={pp.d} stroke={color} strokeWidth={w} fill="none"
        strokeLinecap="round" pathLength={1} strokeDasharray={1}
        strokeDashoffset={1 - p} />
    ))}
  </>
);

const Grade: React.FC = () => (
  <>
    <AbsoluteFill style={{background: "rgba(255,140,40,0.08)", mixBlendMode: "overlay"}} />
    <AbsoluteFill style={{background: "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.65) 100%)"}} />
  </>
);

const Captions: React.FC<{beat: Beat}> = ({beat}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const words = beat.words ?? beat.text.split(" ").map((w, i, a) => ({
    w, t: (i / a.length) * (beat.end - beat.start),
  }));
  return (
    <div style={{position: "absolute", bottom: 90, width: "100%", textAlign: "center",
      fontFamily: "Arial Black, sans-serif", fontSize: 54, color: "#fff",
      textShadow: "0 4px 12px #000", padding: "0 160px", boxSizing: "border-box"}}>
      {words.map((wd, i) => {
        const f = Math.round(wd.t * fps);
        const next = words[i + 1] ? Math.round(words[i + 1].t * fps) : 1e9;
        const active = frame >= f && frame < next;
        const pop = spring({frame: frame - f, fps, config: {damping: 12}});
        return (
          <span key={i} style={{
            display: "inline-block", margin: "0 8px",
            color: active ? "#ffd400" : "#fff",
            opacity: frame >= f ? 1 : 0.25,
            transform: `scale(${active ? 1 + 0.15 * pop : 1})`,
          }}>{wd.w}</span>
        );
      })}
    </div>
  );
};

const StockMode: React.FC<{beat: Beat; dur: number}> = ({beat, dur}) => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, dur], [1.05, 1.2], {easing: ease});
  const sx = noise2D("x", frame / 40, 0) * 8;
  const sy = noise2D("y", 0, frame / 40) * 8;
  return (
    <AbsoluteFill style={{overflow: "hidden", background: "linear-gradient(135deg,#1b2a49,#3d1e44)"}}>
      <AbsoluteFill style={{transform: `translate(${sx}px,${sy}px) scale(${scale})`}}>
        {beat.src && <OffthreadVideo src={staticFile(beat.src)} muted
          style={{width: "100%", height: "100%", objectFit: "cover"}} />}
      </AbsoluteFill>
      <Grade />
    </AbsoluteFill>
  );
};

const CutoutMode: React.FC<{beat: Beat; dur: number}> = ({beat, dur}) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, dur], [0, 1], {easing: ease});
  return (
    <AbsoluteFill style={{background: "#10131c", perspective: 1200, overflow: "hidden"}}>
      <AbsoluteFill style={{
        transform: `translateX(${-60 * p}px) scale(1.25)`, filter: "blur(14px) brightness(0.6)",
        background: "linear-gradient(120deg,#35507a,#7a3a5c)",
      }}>
        {beat.src && <Img src={staticFile(beat.src)} style={{width: "100%", height: "100%", objectFit: "cover"}} />}
      </AbsoluteFill>
      <AbsoluteFill style={{
        alignItems: "center", justifyContent: "center",
        transform: `translateZ(${60 + 80 * p}px) translateX(${80 * p - 40}px) rotateY(${-4 + 8 * p}deg)`,
      }}>
        {beat.fg ? (
          <Img src={staticFile(beat.fg)} style={{height: 850, filter: "drop-shadow(0 30px 40px rgba(0,0,0,.7))"}} />
        ) : (
          <div style={{width: 420, height: 700, borderRadius: 210, background: "#e8e8e8",
            boxShadow: "0 30px 60px rgba(0,0,0,.7)"}} />
        )}
      </AbsoluteFill>
      <Grade />
    </AbsoluteFill>
  );
};

const DiagramMode: React.FC<{beat: Beat; dur: number}> = ({dur}) => {
  const frame = useCurrentFrame();
  const t = (a: number, b: number) =>
    interpolate(frame, [a, b], [0, 1], {extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease});
  const circle = gen.circle(560, 480, 260, {seed: 3, roughness: 2});
  const line = gen.line(820, 480, 1400, 480, {seed: 5, roughness: 1.6});
  const head1 = gen.line(1400, 480, 1340, 440, {seed: 6});
  const head2 = gen.line(1400, 480, 1340, 520, {seed: 7});
  const bars = [0, 1, 2].map((i) =>
    gen.rectangle(1480 + i * 120, 700 - (i + 1) * 130, 90, (i + 1) * 130, {seed: 10 + i}));
  return (
    <AbsoluteFill style={{
      background: "#0d1117",
      backgroundImage: "linear-gradient(rgba(255,255,255,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.06) 1px,transparent 1px)",
      backgroundSize: "60px 60px",
    }}>
      <svg width={1920} height={1080}>
        <Draw shape={circle} p={t(5, 35)} />
        <Draw shape={line} p={t(30, 55)} color="#ff4d4d" />
        <Draw shape={head1} p={t(52, 62)} color="#ff4d4d" />
        <Draw shape={head2} p={t(52, 62)} color="#ff4d4d" />
        {bars.map((b, i) => <Draw key={i} shape={b} p={t(55 + i * 12, 80 + i * 12)} color="#4dd2ff" />)}
      </svg>
    </AbsoluteFill>
  );
};

const NewspaperMode: React.FC<{beat: Beat; dur: number}> = ({beat, dur}) => {
  const frame = useCurrentFrame();
  const zoom = interpolate(frame, [0, dur], [1, 1.35], {easing: ease});
  const hl = interpolate(frame, [20, 50], [0, 100], {extrapolateLeft: "clamp", extrapolateRight: "clamp"});
  const lines = ["Officials confirmed the figures late on Tuesday,", ...(beat.highlight ?? ["the numbers had changed sharply"]),
    "according to documents reviewed by reporters."];
  return (
    <AbsoluteFill style={{background: "#1a1a1a", alignItems: "center", justifyContent: "center", overflow: "hidden"}}>
      <div style={{
        width: 1100, padding: 70, background: "#f1ead8", color: "#222", fontFamily: "Georgia, serif",
        transform: `rotate(-4deg) scale(${zoom})`, transformOrigin: "50% 65%",
        boxShadow: "0 40px 80px rgba(0,0,0,.7)",
      }}>
        <div style={{fontSize: 68, fontWeight: 900, lineHeight: 1.1, marginBottom: 30}}>
          {beat.headline ?? "BREAKING: The Story Behind The Numbers"}
        </div>
        {lines.map((l, i) => {
          const isHl = i === 1;
          return (
            <div key={i} style={{fontSize: 40, lineHeight: 1.6, position: "relative"}}>
              {isHl && <div style={{position: "absolute", left: 0, top: 8, height: "80%",
                width: `${hl}%`, background: "rgba(255,221,0,.75)", zIndex: 0}} />}
              <span style={{position: "relative", zIndex: 1}}>{l}</span>
            </div>
          );
        })}
      </div>
      <Grade />
    </AbsoluteFill>
  );
};

const BeatView: React.FC<{beat: Beat; dur: number}> = ({beat, dur}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const opacity = interpolate(frame, [0, 8], [0, 1], {extrapolateRight: "clamp"});
  const M: any = {STOCK_VIDEO: StockMode, CUTOUT_25D: CutoutMode, DIAGRAM: DiagramMode,
    NEWSPAPER: NewspaperMode, PHOTO: PhotoMode}[beat.mode];
  return (
    <AbsoluteFill style={{opacity}}>
      <Camera cams={beat.cam}>
        <M beat={beat} dur={dur} />
        <Overlay actions={beat.actions} />
      </Camera>
      <Sfx actions={beat.actions} />
      <Sequence durationInFrames={fps * 2}>
        <Audio src={staticFile("sfx/whoosh.mp3")} volume={0.5} />
      </Sequence>
      {beat.audio && <Audio src={staticFile(beat.audio)} />}
      <Captions beat={beat} />
    </AbsoluteFill>
  );
};

export const DocumentaryVideo: React.FC<Props> = ({beats, bgm}) => {
  const {fps} = useVideoConfig();
  return (
    <AbsoluteFill style={{background: "#000"}}>
      {bgm && <Bgm src={bgm} beats={beats} />}
      {beats.map((b, i) => {
        const from = Math.round(b.start * fps);
        const dur = Math.round((b.end - b.start) * fps);
        return (
          <Sequence key={i} from={from} durationInFrames={dur}>
            <BeatView beat={b} dur={dur} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
