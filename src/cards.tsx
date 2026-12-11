import React from "react";
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from "remotion";
import {clamp, ease} from "./engine";
import {FONT, INK, LETTERBOX, MONO, SAFE_L, SAFE_T, TRACK} from "./theme";
import {usePal} from "./stylepack";
import type {Beat} from "./types";

/* ---------------- light sweep (transition accent) ---------------- */
export const LightSweep: React.FC<{from: number; dur?: number; strength?: number}> = ({from, dur = 16, strength = 0.5}) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [from, from + dur], [0, 1], clamp);
  if (p <= 0 || p >= 1) return null;
  const x = -30 + 160 * p;
  return (
    <AbsoluteFill style={{
      mixBlendMode: "screen",
      opacity: Math.sin(Math.PI * p) * strength,
      background: `linear-gradient(105deg, transparent ${x - 18}%, rgba(255,238,190,.85) ${x}%, rgba(255,255,255,.35) ${x + 4}%, transparent ${x + 22}%)`,
    }} />
  );
};

/* ---------------- opening title ---------------- */
export const TitleCard: React.FC<{title: string; sub?: string; kicker?: string; dur: number}> = ({title, sub, kicker, dur}) => {
  const pal = usePal();
  const f = useCurrentFrame();
  const inP = interpolate(f, [4, 26], [0, 1], {...clamp, easing: ease});
  const out = interpolate(f, [dur - 18, dur], [1, 0], clamp);
  const o = Math.min(inP, out);
  if (o <= 0.001) return null;
  const track = interpolate(f, [6, 40], [30, 11], {...clamp, easing: ease});
  const rule = interpolate(f, [14, 44], [0, 1], {...clamp, easing: ease});
  const subIn = interpolate(f, [26, 46], [0, 1], {...clamp, easing: ease});

  return (
    <AbsoluteFill style={{opacity: o}}>
      <AbsoluteFill style={{background: "rgba(2,3,8,.82)"}} />
      <AbsoluteFill style={{justifyContent: "center", alignItems: "center"}}>
        <div style={{textAlign: "center"}}>
          {kicker && (
            <div style={{fontFamily: FONT, fontWeight: 600, fontSize: 22, letterSpacing: 9, color: pal.accent,
              marginBottom: 26, opacity: subIn}}>{kicker.toUpperCase()}</div>
          )}
          <div style={{
            fontFamily: FONT, fontWeight: 700, fontSize: 132, letterSpacing: track, color: pal.paper,
            textShadow: "0 10px 60px rgba(0,0,0,.9)", lineHeight: 1.05,
          }}>{title.toUpperCase()}</div>
          <div style={{height: 3, width: 640 * rule, background: pal.accent, margin: "30px auto 0"}} />
          {sub && (
            <div style={{fontFamily: FONT, fontWeight: 500, fontSize: 34, letterSpacing: 6, color: pal.muted,
              marginTop: 28, opacity: subIn}}>{sub.toUpperCase()}</div>
          )}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------------- chapter card (beat ke shuru me) ---------------- */
export const ChapterCard: React.FC<{n?: string; title: string; sub?: string; dur: number}> = ({n, title, sub, dur}) => {
  const pal = usePal();
  const f = useCurrentFrame();
  const o = Math.min(
    interpolate(f, [0, 12], [0, 1], {...clamp, easing: ease}),
    interpolate(f, [dur - 14, dur], [1, 0], clamp)
  );
  if (o <= 0.001) return null;
  const wipe = interpolate(f, [4, 26], [0, 1], {...clamp, easing: ease});
  const rise = interpolate(f, [8, 30], [40, 0], {...clamp, easing: ease});

  return (
    <AbsoluteFill style={{opacity: o}}>
      <AbsoluteFill style={{background: "rgba(2,3,8,.62)"}} />
      <AbsoluteFill style={{
        background: "linear-gradient(90deg, rgba(2,3,8,.92) 0%, rgba(2,3,8,.78) 42%, rgba(2,3,8,0) 82%)",
      }} />
      {n && (
        <div style={{
          position: "absolute", left: SAFE_L - 8, top: 250, fontFamily: MONO, fontWeight: 700,
          fontSize: 190, color: pal.accent, opacity: 0.22, letterSpacing: -4, lineHeight: 1,
        }}>{n}</div>
      )}
      <div style={{position: "absolute", left: SAFE_L, top: 430, maxWidth: 1100}}>
        <div style={{height: 3, width: 96 * wipe, background: pal.accent, marginBottom: 22}} />
        <div style={{
          fontFamily: FONT, fontWeight: 700, fontSize: 92, letterSpacing: 4, color: pal.paper,
          lineHeight: 1.08, transform: `translateY(${rise}px)`, textShadow: "0 8px 40px rgba(0,0,0,.9)",
        }}>{title.toUpperCase()}</div>
        {sub && (
          <div style={{
            fontFamily: FONT, fontWeight: 500, fontSize: 32, letterSpacing: 7, color: pal.muted,
            marginTop: 20, opacity: wipe, transform: `translateY(${rise * 0.5}px)`,
          }}>{sub.toUpperCase()}</div>
        )}
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- end card ---------------- */
export const EndCard: React.FC<{title: string; lines: string[]; dur: number}> = ({title, lines, dur}) => {
  const pal = usePal();
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 20], [0, 1], {...clamp, easing: ease});
  if (o <= 0.001) return null;
  const chars = lines.length;
  return (
    <AbsoluteFill style={{background: "rgba(2,3,8,.92)", opacity: o, justifyContent: "center", alignItems: "center"}}>
      <div style={{textAlign: "center"}}>
        <div style={{fontFamily: FONT, fontWeight: 700, letterSpacing: title.length > 11 ? 8 : 14,
          fontSize: title.length > 11 ? 68 : 96, color: pal.paper}}>
          {title.toUpperCase()}
        </div>
        <div style={{height: 2, width: 520, background: pal.accent, opacity: 0.65, margin: "26px auto"}} />
        <div style={{display: "flex", flexWrap: "wrap", gap: 26, maxWidth: 1420,
          justifyContent: "center", alignItems: "center", rowGap: 14}}>
          {lines.map((l, i) => {
            const p = interpolate(f, [12 + i * 6, 34 + i * 6], [0, 1], {...clamp, easing: ease});
            return (
              <React.Fragment key={i}>
                {i > 0 && <div style={{width: 6, height: 6, borderRadius: 3, background: pal.accent, opacity: p}} />}
                <div style={{fontFamily: FONT, fontWeight: 600, fontSize: 24, letterSpacing: 4,
                  color: i === chars - 1 ? pal.accent : pal.muted, opacity: p}}>{l.toUpperCase()}</div>
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- progress / chapter indicator ---------------- */
export const ChapterProgress: React.FC<{beats: Beat[]; total: number}> = ({beats, total}) => {
  const pal = usePal();
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = f / fps;
  const p = Math.max(0, Math.min(1, t / Math.max(0.01, total)));
  const chapters = beats.map((b, i) => ({b, i})).filter((x) => x.b.chapter);
  const active = [...chapters].reverse().find((x) => t >= x.b.start);
  if (!chapters.length) return null;
  const n = active ? chapters.findIndex((c) => c.i === active.i) + 1 : 0;
  const label = active?.b.chapter?.title ?? active?.b.tag ?? "";

  return (
    <div style={{position: "absolute", left: 0, right: 0, bottom: LETTERBOX - 26, height: 26, opacity: 0.92}}>
      <div style={{position: "absolute", left: SAFE_L, bottom: 0, display: "flex", alignItems: "center", gap: 14}}>
        <div style={{fontFamily: MONO, fontSize: 17, letterSpacing: 2, color: pal.accent}}>
          {String(n).padStart(2, "0")} / {String(chapters.length).padStart(2, "0")}
        </div>
        <div style={{fontFamily: FONT, fontWeight: 600, fontSize: 17, letterSpacing: 4, color: "rgba(255,255,255,.72)"}}>
          {label.toUpperCase()}
        </div>
      </div>
      <div style={{position: "absolute", left: SAFE_L, right: SAFE_L, bottom: -10, height: 2, background: "rgba(255,255,255,.14)"}}>
        <div style={{width: `${p * 100}%`, height: 2, background: `linear-gradient(90deg, ${pal.accent}, ${pal.accent}8c)`}} />
      </div>
    </div>
  );
};

/* ---------------- scene ke shuru me chhota flash ----------------
 * (chapter card ke saath aata hai, transition ko "edited" feel deta hai) */
export const SceneFlash: React.FC<{dur?: number; color?: string}> = ({dur = 6, color = "255,244,214"}) => {
  const pal = usePal();
  const f = useCurrentFrame();
  const o = interpolate(f, [0, dur], [0.55, 0], clamp);
  if (o <= 0.001) return null;
  return <AbsoluteFill style={{background: `rgba(${color},${o})`, mixBlendMode: "screen"}} />;
};

/* background in cards ke liye (INK se thoda upar) */
export const cardBg = `linear-gradient(180deg, rgba(2,3,8,.94), ${INK})`;
export const cardType = {trackTag: TRACK.tag, safeTop: SAFE_T};
