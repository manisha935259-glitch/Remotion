import React from "react";
import {
  AbsoluteFill, Sequence, Easing, Img, OffthreadVideo, Audio,
  interpolate, spring, staticFile, useCurrentFrame, useVideoConfig,
} from "remotion";
import {noise2D} from "@remotion/noise";
import {Camera, Overlay, Sfx, Bgm, Cam, Action} from "./Overlay";
import {StarMode, SpacetimeMode, HorizonMode, SpaghettiMode} from "./Diagrams";

type Word = {w: string; t: number};
export type Beat = {
  mode: "STOCK_VIDEO" | "PHOTO" | "STAR" | "SPACETIME" | "HORIZON" | "SPAGHETTI";
  start: number; end: number; text: string;
  words?: Word[]; src?: string; tag?: string;
  audio?: string; cam?: Cam[]; actions?: Action[];
};
export type Props = {beats: Beat[]; bgm?: string};

const ease = Easing.bezier(0.4, 0, 0.2, 1);

const Grade: React.FC = () => (
  <>
    <AbsoluteFill style={{background: "rgba(255,140,40,0.08)", mixBlendMode: "overlay"}} />
    <AbsoluteFill style={{background: "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.65) 100%)"}} />
  </>
);

const Grain: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{opacity: 0.09, mixBlendMode: "overlay"}}>
      <svg width={960} height={540} style={{transform: "scale(2)", transformOrigin: "0 0"}}>
        <filter id="n">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={f % 7} />
        </filter>
        <rect width="960" height="540" filter="url(#n)" />
      </svg>
    </AbsoluteFill>
  );
};

const Letterbox: React.FC = () => (
  <>
    <div style={{position: "absolute", top: 0, left: 0, width: "100%", height: 69, background: "#000"}} />
    <div style={{position: "absolute", bottom: 0, left: 0, width: "100%", height: 69, background: "#000"}} />
  </>
);

const Kicker: React.FC<{text?: string}> = ({text}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  if (!text) return null;
  const s = spring({frame: f - 14, fps, config: {damping: 16}});
  return (
    <div style={{
      position: "absolute", left: 90, top: 110, opacity: s,
      transform: `translateX(${(1 - s) * -500}px)`,
      display: "flex", alignItems: "center", gap: 18,
      background: "rgba(0,0,0,.55)", padding: "12px 28px 12px 0", borderRadius: 6,
    }}>
      <div style={{width: 10, alignSelf: "stretch", background: "#ffd400"}} />
      <div style={{fontFamily: "Arial Black, sans-serif", fontSize: 34, color: "#fff", letterSpacing: 3}}>{text}</div>
    </div>
  );
};

const Captions: React.FC<{beat: Beat}> = ({beat}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const words = beat.words ?? beat.text.split(" ").map((w, i, a) => ({
    w, t: (i / a.length) * (beat.end - beat.start),
  }));
  let idx = 0;
  words.forEach((wd, i) => { if (frame >= Math.round(wd.t * fps)) idx = i; });
  const CH = 6;
  const start = Math.floor(idx / CH) * CH;
  return (
    <div style={{position: "absolute", bottom: 110, width: "100%", textAlign: "center",
      fontFamily: "Arial Black, sans-serif", fontSize: 58, textShadow: "0 4px 14px #000",
      padding: "0 120px", boxSizing: "border-box"}}>
      {words.slice(start, start + CH).map((wd, k) => {
        const i = start + k;
        const f0 = Math.round(wd.t * fps);
        const active = i === idx;
        const pop = spring({frame: frame - f0, fps, config: {damping: 12}});
        return (
          <span key={i} style={{
            display: "inline-block", margin: "0 10px",
            color: active ? "#ffd400" : "#fff", opacity: frame >= f0 ? 1 : 0.3,
            transform: `scale(${active ? 1 + 0.12 * pop : 1})`,
          }}>{wd.w}</span>
        );
      })}
    </div>
  );
};

const StockMode: React.FC<{beat: Beat; dur: number}> = ({beat, dur}) => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, dur], [1.05, 1.18], {easing: ease});
  const sx = noise2D("x", frame / 40, 0) * 8;
  const sy = noise2D("y", 0, frame / 40) * 8;
  return (
    <AbsoluteFill style={{overflow: "hidden", background: "linear-gradient(135deg,#0b1020,#2a1840)"}}>
      <AbsoluteFill style={{transform: `translate(${sx}px,${sy}px) scale(${scale})`}}>
        {beat.src && <OffthreadVideo src={staticFile(beat.src)} muted
          style={{width: "100%", height: "100%", objectFit: "cover"}} />}
      </AbsoluteFill>
      <Grade />
    </AbsoluteFill>
  );
};

const PhotoMode: React.FC<{beat: Beat; dur: number}> = ({beat}) => (
  <AbsoluteFill style={{background: "#000", overflow: "hidden"}}>
    {beat.src && (
      <>
        <Img src={staticFile(beat.src)} style={{position: "absolute", width: "100%", height: "100%",
          objectFit: "cover", filter: "blur(40px) brightness(.45)", transform: "scale(1.2)"}} />
        <Img src={staticFile(beat.src)} style={{position: "absolute", width: "100%", height: "100%",
          objectFit: "contain", filter: "drop-shadow(0 30px 60px rgba(0,0,0,.8))"}} />
      </>
    )}
    <Grade />
  </AbsoluteFill>
);

const BeatView: React.FC<{beat: Beat; dur: number}> = ({beat, dur}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const inP = interpolate(frame, [0, 12], [0, 1], {extrapolateRight: "clamp", easing: ease});
  const out = interpolate(frame, [dur - 8, dur], [1, 0], {extrapolateLeft: "clamp"});
  const M: any = {STOCK_VIDEO: StockMode, PHOTO: PhotoMode, STAR: StarMode,
    SPACETIME: SpacetimeMode, HORIZON: HorizonMode, SPAGHETTI: SpaghettiMode}[beat.mode];
  return (
    <AbsoluteFill style={{
      opacity: inP * out,
      transform: `translateX(${(1 - inP) * 90}px)`,
      filter: `blur(${(1 - inP) * 16}px)`,
    }}>
      <Camera cams={beat.cam}>
        <M beat={beat} dur={dur} />
        <Overlay actions={beat.actions} />
      </Camera>
      <Sfx actions={beat.actions} />
      <Sequence durationInFrames={fps * 2}>
        <Audio src={staticFile("sfx/whoosh.mp3")} volume={0.5} />
      </Sequence>
      {beat.audio && <Audio src={staticFile(beat.audio)} />}
      <Kicker text={beat.tag} />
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
      <Grain />
      <Letterbox />
    </AbsoluteFill>
  );
};
