/**
 * Captions — 5 styles, style pack se chuna jata hai.
 *
 * Sab styles word-level timing (`beat.words`, edge-tts se) use karte hain, isliye
 * voice aur text kabhi drift nahi karte. Ek baar me 3-4 shabd = screen par padhna aasan.
 */

import React from "react";
import {interpolate, spring, useCurrentFrame, useVideoConfig} from "remotion";
import {FONT, LETTERBOX, SAFE_L, TYPE} from "./theme";
import type {Beat, Word} from "./types";
import type {CaptionStyle, Palette} from "./stylepack";

const MAX_WORDS = 4;

type Chunk = {from: number; to: number};

const chunkWords = (words: Word[]): Chunk[] => {
  const out: Chunk[] = [];
  let start = 0;
  for (let i = 1; i <= words.length; i++) {
    const gap = i < words.length ? words[i].t - words[i - 1].t : 0;
    const size = i - start;
    const punct = /[.,!?…]$/.test(words[i - 1].w);
    if (i === words.length || size >= MAX_WORDS || gap > 0.55 || (punct && size >= 2)) {
      out.push({from: start, to: i - 1});
      start = i;
    }
  }
  return out.length ? out : [{from: 0, to: Math.max(0, words.length - 1)}];
};

const useWords = (beat: Beat): Word[] => {
  const words = beat.words ?? [];
  if (words.length) return words;
  const ws = (beat.text || "").split(" ").filter(Boolean);
  const dur = Math.max(0.5, beat.end - beat.start);
  return ws.map((w, i) => ({w, t: (i / Math.max(1, ws.length)) * dur}));
};

/** common: ab kaunsa chunk aur kaunsa word bol raha hai */
const useActive = (beat: Beat) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const words = useWords(beat);
  let idx = 0;
  words.forEach((wd, i) => {
    if (frame >= Math.round(wd.t * fps)) idx = i;
  });
  const chunks = chunkWords(words);
  const cur = chunks.find((c) => idx >= c.from && idx <= c.to) ?? chunks[chunks.length - 1];
  return {words, idx, cur, shown: words.slice(cur.from, cur.to + 1), frame, fps};
};

const Backdrop: React.FC<{wide?: boolean}> = ({wide}) => (
  <div
    style={{
      position: "absolute",
      bottom: LETTERBOX,
      left: 0,
      width: "100%",
      height: wide ? 300 : 250,
      background: "linear-gradient(transparent, rgba(0,0,0,.62))",
    }}
  />
);

/* ---------------- 1. karaoke ---------------- */
const Karaoke: React.FC<{beat: Beat; pal: Palette}> = ({beat, pal}) => {
  const {shown, cur, idx, frame, fps} = useActive(beat);
  return (
    <>
      <Backdrop />
      <div style={centerStyle()}>
        <div style={lineStyle()}>
          {shown.map((wd, k) => {
            const i = cur.from + k;
            const active = i === idx;
            const spoken = i <= idx;
            const pop = spring({frame: frame - Math.round(wd.t * fps), fps, config: {damping: 16, mass: 0.6}});
            return (
              <span
                key={i}
                style={{
                  display: "inline-block",
                  margin: "0 11px",
                  color: active ? pal.accent : pal.paper,
                  opacity: spoken ? 1 : 0.5,
                  transform: `translateY(${(1 - pop) * 8}px)`,
                  textShadow: "0 4px 18px rgba(0,0,0,.95)",
                }}
              >
                {wd.w}
              </span>
            );
          })}
        </div>
      </div>
    </>
  );
};

/* ---------------- 2. pop (active word uda ke aata hai) ---------------- */
const Pop: React.FC<{beat: Beat; pal: Palette}> = ({beat, pal}) => {
  const {shown, cur, idx, frame, fps} = useActive(beat);
  return (
    <>
      <Backdrop />
      <div style={centerStyle()}>
        <div style={{...lineStyle(), fontWeight: 800}}>
          {shown.map((wd, k) => {
            const i = cur.from + k;
            const active = i === idx;
            const s = spring({frame: frame - Math.round(wd.t * fps), fps, config: {damping: 13, mass: 0.45}});
            return (
              <span
                key={i}
                style={{
                  display: "inline-block",
                  margin: "0 10px",
                  color: active ? pal.ink : pal.paper,
                  background: active ? pal.accent : "rgba(6,8,14,.55)",
                  padding: "6px 16px 10px",
                  borderRadius: 6,
                  transform: `scale(${active ? 1 + 0.06 * s : 1}) translateY(${(1 - s) * 10}px)`,
                  opacity: i <= idx ? 1 : 0.45,
                  boxShadow: active ? `0 10px 34px ${pal.accent}44` : "none",
                }}
              >
                {wd.w}
              </span>
            );
          })}
        </div>
      </div>
    </>
  );
};

/* ---------------- 3. tape (Vox archival label) ---------------- */
const Tape: React.FC<{beat: Beat; pal: Palette}> = ({beat, pal}) => {
  const {shown, cur, idx, frame, fps} = useActive(beat);
  return (
    <>
      <Backdrop wide />
      <div style={{...centerStyle(), bottom: 104}}>
        <div style={{...lineStyle(), fontSize: TYPE.caption * 0.92, letterSpacing: 1}}>
          {shown.map((wd, k) => {
            const i = cur.from + k;
            const active = i === idx;
            const s = spring({frame: frame - Math.round(wd.t * fps), fps, config: {damping: 18, mass: 0.5}});
            return (
              <span
                key={i}
                style={{
                  display: "inline-block",
                  margin: "0 5px",
                  padding: "8px 14px 10px",
                  background: active ? pal.accent : "rgba(8,10,16,.82)",
                  color: active ? pal.ink : pal.paper,
                  transform: `rotate(${(1 - s) * (i % 2 ? 2.4 : -2.4)}deg) translateY(${(1 - s) * 12}px)`,
                  opacity: i <= idx ? 1 : 0.4,
                }}
              >
                {wd.w}
              </span>
            );
          })}
        </div>
      </div>
    </>
  );
};

/* ---------------- 4. sweep (marker highlight line ke peeche) ---------------- */
const Sweep: React.FC<{beat: Beat; pal: Palette}> = ({beat, pal}) => {
  const {shown, cur, idx, frame, fps} = useActive(beat);
  const first = shown[0];
  const start = Math.round((first?.t ?? 0) * fps);
  const end = Math.round(((shown[shown.length - 1]?.t ?? 0) + 0.45) * fps);
  const p = interpolate(frame, [start, Math.max(start + 4, end)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <>
      <Backdrop />
      <div style={centerStyle()}>
        <div style={{...lineStyle(), position: "relative", padding: "0 6px 6px"}}>
          <div
            style={{
              position: "absolute",
              left: 0,
              bottom: 4,
              height: "52%",
              width: `${p * 100}%`,
              background: `${pal.accent}33`,
              borderLeft: `4px solid ${pal.accent}`,
              transformOrigin: "left center",
            }}
          />
          {shown.map((wd, k) => {
            const i = cur.from + k;
            const spoken = i <= idx;
            return (
              <span
                key={i}
                style={{
                  position: "relative",
                  display: "inline-block",
                  margin: "0 10px",
                  color: spoken ? pal.paper : "rgba(255,255,255,.62)",
                  fontWeight: i === idx ? 800 : 700,
                  textShadow: "0 3px 14px rgba(0,0,0,.85)",
                }}
              >
                {wd.w}
              </span>
            );
          })}
        </div>
      </div>
    </>
  );
};

/* ---------------- 5. stack (left rail, do line) ---------------- */
const Stack: React.FC<{beat: Beat; pal: Palette}> = ({beat, pal}) => {
  const {shown, cur, idx, frame, fps} = useActive(beat);
  return (
    <>
      <div
        style={{
          position: "absolute",
          bottom: LETTERBOX,
          left: 0,
          width: "62%",
          height: 300,
          background: "linear-gradient(90deg, rgba(0,0,0,.72), transparent)",
        }}
      />
      <div style={{position: "absolute", bottom: 104, left: SAFE_L, maxWidth: 1180}}>
        <div style={{width: 74, height: 5, background: pal.accent, marginBottom: 18}} />
        <div style={{display: "flex", flexWrap: "wrap", gap: "6px 12px", fontFamily: FONT}}>
          {shown.map((wd, k) => {
            const i = cur.from + k;
            const active = i === idx;
            const s = spring({frame: frame - Math.round(wd.t * fps), fps, config: {damping: 20, mass: 0.5}});
            return (
              <span
                key={i}
                style={{
                  fontSize: TYPE.caption,
                  fontWeight: 700,
                  color: active ? pal.accent : pal.paper,
                  opacity: i <= idx ? 1 : 0.42,
                  transform: `translateX(${(1 - s) * -26}px)`,
                  display: "inline-block",
                  textShadow: "0 3px 16px rgba(0,0,0,.9)",
                }}
              >
                {wd.w}
              </span>
            );
          })}
        </div>
      </div>
    </>
  );
};

const centerStyle = (): React.CSSProperties => ({
  position: "absolute",
  bottom: 96,
  left: 0,
  width: "100%",
  display: "flex",
  justifyContent: "center",
  padding: `0 ${SAFE_L}px`,
  boxSizing: "border-box",
});

const lineStyle = (): React.CSSProperties => ({
  maxWidth: 1620,
  textAlign: "center",
  fontFamily: FONT,
  fontWeight: 700,
  fontSize: TYPE.caption,
  lineHeight: 1.28,
  letterSpacing: 0,
});

export const Captions: React.FC<{beat: Beat; style: CaptionStyle; pal: Palette}> = ({beat, style, pal}) => {
  switch (style) {
    case "pop":
      return <Pop beat={beat} pal={pal} />;
    case "tape":
      return <Tape beat={beat} pal={pal} />;
    case "sweep":
      return <Sweep beat={beat} pal={pal} />;
    case "stack":
      return <Stack beat={beat} pal={pal} />;
    case "karaoke":
    default:
      return <Karaoke beat={beat} pal={pal} />;
  }
};
