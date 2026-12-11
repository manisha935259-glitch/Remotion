/**
 * Composition layer — ek shot me photo ko *design* karke rakhta hai.
 *
 * Pehle har shot ek hi cheez tha: photo + voice + niche caption chip. Isi liye
 * "slideshow" lagta tha. Ab har shot ek composition hai (seed se chuni hui):
 *
 *   full    — full-bleed photo, halka push (jab photo khud hi graphic ho)
 *   plate   — blurred plate + sharp photo card (photo-behind-photo)
 *   diptych — do photo side by side, ulti directions me drift
 *   inset   — full-bleed + corner me magnified detail (callout)
 *   stack   — teen cards ek stack me, parallax depth
 *
 * Sab deterministic hai (shot id ka hash), isliye seed repeatable rehta hai.
 */

import React from "react";
import {AbsoluteFill, Img, OffthreadVideo, interpolate, staticFile} from "remotion";
import {clamp, ease} from "./engine";
import {usePal} from "./stylepack";
import type {Shot} from "./types";

export type Comp = "full" | "plate" | "diptych" | "inset" | "stack";

const ORDER: Comp[] = ["full", "plate", "diptych", "inset", "stack"];

export const pickComp = (seed: number, hasAlt: boolean): Comp => {
  const v = ORDER[Math.abs(seed) % ORDER.length];
  if (!hasAlt && (v === "diptych" || v === "stack")) return "plate";
  return v;
};

const p01 = (lt: number, a: number, b: number) =>
  interpolate(lt, [a, b], [0, 1], {...clamp, easing: ease});

const Edge: React.FC = () => (
  <div
    style={{
      position: "absolute",
      inset: 0,
      border: "1px solid rgba(255,255,255,.14)",
      borderRadius: 2,
      pointerEvents: "none",
    }}
  />
);

const Plate: React.FC<{src?: string; kind?: string; zoom?: number; p: number; bright?: number}> = ({
  src,
  kind,
  zoom = 1.18,
  p,
  bright = 1,
}) => {
  if (!src) return <AbsoluteFill style={{background: "#05070d"}} />;
  const s = staticFile(src);
  const sc = zoom * (1 + p * 0.06);
  return (
    <AbsoluteFill style={{overflow: "hidden"}}>
      <AbsoluteFill style={{transform: `scale(${sc}) translateY(${(p - 0.5) * -14}px)`}}>
        {kind === "video" ? (
          <OffthreadVideo src={s} muted style={{width: "100%", height: "100%", objectFit: "cover", filter: `brightness(${bright})`}} />
        ) : (
          <Img src={s} style={{width: "100%", height: "100%", objectFit: "cover", filter: `brightness(${bright})`}} />
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------------- variants ---------------- */

const Full: React.FC<{shot: Shot; lt: number; dur: number}> = ({shot, lt}) => {
  const p = p01(lt, 0, 5);
  return <Plate src={shot.src} kind={shot.kind} zoom={1.02} p={p} />;
};

const PhotoPlate: React.FC<{shot: Shot; alt?: Shot; lt: number; dur: number; side: number}> = ({shot, alt, lt, side}) => {
  const pal = usePal();
  const p = p01(lt, 0, Math.min(5, Math.max(1.4, 3.4)));
  const drift = (p - 0.5) * 10;
  const W = 1180;
  const H = 720;
  return (
    <AbsoluteFill style={{overflow: "hidden", background: "#04060c"}}>
      {/* peeche ka plate: wahi photo, blur + dark */}
      <AbsoluteFill style={{filter: "blur(26px) saturate(.75) brightness(.42)", transform: "scale(1.35)"}}>
        <Plate src={alt?.src ?? shot.src} kind={alt?.kind ?? shot.kind} p={p} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: "linear-gradient(115deg, rgba(2,3,8,.55), rgba(2,3,8,.15) 55%, rgba(2,3,8,.7))"}} />
      {/* cards ke peeche accent line */}
      <div style={{
        position: "absolute", top: 470, left: side > 0 ? 300 : undefined, right: side > 0 ? undefined : 300,
        width: 300 * p, height: 3, background: pal.accent, opacity: 0.85,
      }} />
      {/* sharp photo card */}
      <div style={{
        position: "absolute", width: W, height: H, left: side > 0 ? 300 : 1920 - W - 300,
        top: 250 + drift,
        transform: `rotate(${side * 0.6}deg)`,
        boxShadow: "0 40px 90px rgba(0,0,0,.85)",
      }}>
        <Plate src={shot.src} kind={shot.kind} p={p} zoom={1.06} />
        <Edge />
      </div>
    </AbsoluteFill>
  );
};

const Diptych: React.FC<{shot: Shot; alt?: Shot; lt: number; dur: number}> = ({shot, alt, lt}) => {
  const pal = usePal();
  const p = p01(lt, 0, Math.min(5, Math.max(1.1, 2.6)));
  const cards: Shot[] = [shot, alt ?? shot];
  return (
    <AbsoluteFill style={{overflow: "hidden", background: "#04060c"}}>
      <AbsoluteFill style={{filter: "blur(30px) brightness(.35)", transform: "scale(1.4)"}}>
        <Plate src={shot.src} kind={shot.kind} p={p} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: "rgba(2,3,8,.42)"}} />
      {cards.map((c, i) => {
        const dir = i === 0 ? -1 : 1;
        const slide = (1 - p) * dir * 60;
        return (
          <div
            key={i}
            style={{
              position: "absolute", width: 860, height: 620,
              left: 100 + i * 940, top: 230 + dir * 26,
              transform: `translateX(${slide}px) rotate(${dir * 0.5}deg)`,
              boxShadow: "0 34px 80px rgba(0,0,0,.8)",
            }}
          >
            <Plate src={c.src} kind={c.kind} p={p} zoom={1.05} />
            <Edge />
          </div>
        );
      })}
      <div style={{position: "absolute", left: 960, top: 190, width: 2, height: 700, background: pal.accent, opacity: 0.5 * p}} />
    </AbsoluteFill>
  );
};

const Inset: React.FC<{shot: Shot; alt?: Shot; lt: number; dur: number}> = ({shot, lt}) => {
  const pal = usePal();
  const p = p01(lt, 0.15, 1.15);
  const pop = p01(lt, 0.15, 0.85);
  return (
    <AbsoluteFill style={{overflow: "hidden", background: "#04060c"}}>
      <Plate src={shot.src} kind={shot.kind} p={p} zoom={1.06} />
      <AbsoluteFill style={{background: "linear-gradient(200deg, rgba(2,3,8,0) 40%, rgba(2,3,8,.55) 100%)"}} />
      {/* magnified detail card */}
      <div style={{
        position: "absolute", right: 170, bottom: 210, width: 520, height: 400,
        transform: `scale(${0.9 + pop * 0.1})`, opacity: pop,
        boxShadow: "0 30px 70px rgba(0,0,0,.85)",
      }}>
        <AbsoluteFill style={{overflow: "hidden"}}>
          {shot.src ? (
            <Img
              src={staticFile(shot.src)}
              style={{width: "100%", height: "100%", objectFit: "cover", transform: "scale(2.1)"}}
            />
          ) : null}
        </AbsoluteFill>
        <Edge />
        <div style={{position: "absolute", left: 0, top: 0, width: 54 * pop, height: 3, background: pal.accent}} />
      </div>
    </AbsoluteFill>
  );
};

const StackCards: React.FC<{shot: Shot; alt?: Shot; lt: number; dur: number}> = ({shot, alt, lt}) => {
  const p = p01(lt, 0, Math.min(5, Math.max(1.3, 3)));
  const layers = [
    {src: alt?.src ?? shot.src, kind: alt?.kind ?? shot.kind, rot: -5.5, x: 380, y: 300, w: 980, h: 600, o: 0.55, d: 26},
    {src: shot.src, kind: shot.kind, rot: 1.4, x: 470, y: 240, w: 1020, h: 640, o: 1, d: 12},
  ];
  return (
    <AbsoluteFill style={{overflow: "hidden", background: "#04060c"}}>
      <AbsoluteFill style={{filter: "blur(34px) brightness(.3)", transform: "scale(1.45)"}}>
        <Plate src={shot.src} kind={shot.kind} p={p} />
      </AbsoluteFill>
      {layers.map((l, i) => (
        <div
          key={i}
          style={{
            position: "absolute", left: l.x, top: l.y + (p - 0.5) * -l.d, width: l.w, height: l.h,
            opacity: l.o, transform: `rotate(${l.rot}deg) scale(${1 + (p - 0.5) * 0.03})`,
            boxShadow: "0 40px 90px rgba(0,0,0,.9)",
          }}
        >
          <Plate src={l.src} kind={l.kind} p={p} zoom={1.04} />
          <Edge />
        </div>
      ))}
    </AbsoluteFill>
  );
};

export const Composition: React.FC<{shot: Shot; alt?: Shot; lt: number; dur: number; comp: Comp; side: number}> = ({
  shot,
  alt,
  lt,
  dur,
  comp,
  side,
}) => {
  if (comp === "plate") return <PhotoPlate shot={shot} alt={alt} lt={lt} dur={dur} side={side} />;
  if (comp === "diptych") return <Diptych shot={shot} alt={alt} lt={lt} dur={dur} />;
  if (comp === "inset") return <Inset shot={shot} alt={alt} lt={lt} dur={dur} />;
  if (comp === "stack") return <StackCards shot={shot} alt={alt} lt={lt} dur={dur} />;
  return <Full shot={shot} lt={lt} dur={dur} />;
};

/* ---------------- film grade (poore video par ek baar) ---------------- */

const NOISE =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'>" +
  "<filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/>" +
  "</filter><rect width='140' height='140' filter='url(%23n)' opacity='0.5'/></svg>\")";

export const FilmGrade: React.FC<{frame: number}> = ({frame}) => (
  <>
    {/* vignette */}
    <AbsoluteFill
      style={{
        background: "radial-gradient(ellipse 78% 70% at 50% 48%, rgba(0,0,0,0) 42%, rgba(0,0,0,.55) 100%)",
        pointerEvents: "none",
      }}
    />
    {/* halation — highlights par halka warm bloom */}
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse 60% 55% at 50% 42%, rgba(255,186,130,.07), rgba(255,140,60,.02) 55%, transparent 75%)",
        mixBlendMode: "screen",
        pointerEvents: "none",
      }}
    />
    {/* film grain, har 2 frame par shift */}
    <AbsoluteFill
      style={{
        backgroundImage: NOISE,
        backgroundSize: "140px 140px",
        backgroundPosition: `${(frame * 7) % 140}px ${(frame * 11) % 140}px`,
        opacity: 0.055,
        mixBlendMode: "overlay",
        pointerEvents: "none",
      }}
    />
  </>
);

/* ---------------- kinetic stat ---------------- */

/**
 * Caption me jo number hai use bada kar ke frame me daal dete hain (editorial
 * "stat" layer). Sirf first ~2.4s, accent color, bahut halka — caption ke
 * saath compete nahi karta, bas frame ko design deta hai.
 */
export const StatOverlay: React.FC<{text?: string; lt: number}> = ({text, lt}) => {
  const pal = usePal();
  const m = String(text ?? "").match(/(\d[\d,.\u0966-\u096f]*)\s*(million|billion|thousand|crore|lakh|km|saal|light-years?|degree)?/i);
  if (!m) return null;
  const n = m[1];
  const unit = m[2] ?? "";
  const a = interpolate(lt, [0.15, 0.75, 2.1, 2.6], [0, 1, 1, 0], clamp);
  if (a <= 0.001) return null;
  return (
    <div
      style={{
        position: "absolute", left: 108, bottom: 250, opacity: a * 0.9,
        transform: `translateY(${(1 - a) * 14}px)`,
        mixBlendMode: "screen",
      }}
    >
      <div
        style={{
          fontFamily: "Inter, system-ui, sans-serif",
          fontWeight: 800,
          fontSize: 190,
          lineHeight: 0.86,
          letterSpacing: -6,
          color: pal.accent,
          opacity: 0.22,
        }}
      >
        {n}
      </div>
      {unit ? (
        <div
          style={{
            fontFamily: "Inter, system-ui, sans-serif",
            fontWeight: 600,
            fontSize: 26,
            letterSpacing: 8,
            textTransform: "uppercase",
            color: pal.paper,
            opacity: 0.4,
            marginTop: 8,
            marginLeft: 6,
          }}
        >
          {unit}
        </div>
      ) : null}
    </div>
  );
};
