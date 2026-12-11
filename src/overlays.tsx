import React from "react";
import {interpolate} from "remotion";
import {camAt, toScreen} from "./shotMath";
import {FONT} from "./theme";
import {usePal} from "./stylepack";
import type {Overlay, Shot} from "./types";

const clampOpts = {extrapolateLeft: "clamp", extrapolateRight: "clamp"} as const;
const easeOut = (p: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, p)), 3);

const Box: React.FC<{x: number; y: number; w: number; h: number; o: number; grow: number}> = ({x, y, w, h, o, grow}) => {
  const pal = usePal();
  const L = 26;
  const corners: [number, number, number, number][] = [
    [x, y, 1, 1],
    [x + w, y, -1, 1],
    [x, y + h, 1, -1],
    [x + w, y + h, -1, -1],
  ];
  return (
    <>
      {corners.map((c, i) => (
        <path key={i} d={`M ${c[0]} ${c[1] + c[3] * L} V ${c[1]} H ${c[0] + c[2] * L}`}
          fill="none" stroke={pal.accent} strokeWidth={3.5} strokeLinecap="square" opacity={o * grow} />
      ))}
    </>
  );
};

/** photo ke kisi hisse par professional annotation (circle / bracket / arrow / scan / grid / ruler) */
export const ShotOverlays: React.FC<{overlays: Overlay[]; shot: Shot; st: number; dur: number; lt: number}> = ({overlays, shot, st, dur, lt}) => {
  const pal = usePal();
  if (!overlays.length) return null;
  const cam = camAt(shot, lt, dur);
  return (
    <svg width={1920} height={1080} style={{position: "absolute", left: 0, top: 0}}>
      {overlays.map((ov, i) => {
        const t0 = (ov.t ?? 0) - st; // beat-relative → shot-relative
        const t1 = t0 + ov.dur;
        if (lt < t0 - 0.01 || lt > t1 + 0.01) return null;
        const o = interpolate(lt, [t0, t0 + 0.35, t1 - 0.4, t1], [0, 1, 1, 0], clampOpts);
        if (o <= 0.001) return null;
        const grow = easeOut(interpolate(lt, [t0, t0 + 0.55], [0, 1], clampOpts));

        const [rx, ry, rw, rh] = ov.region;
        const a = toScreen(rx, ry, cam);
        const b = toScreen(rx + rw, ry + rh, cam);
        const x = Math.min(a.x, b.x);
        const y = Math.min(a.y, b.y);
        const w = Math.abs(b.x - a.x);
        const h = Math.abs(b.y - a.y);
        const cx = x + w / 2;
        const cy = y + h / 2;

        if (ov.kind === "circle") {
          const R = Math.max(w, h) * 0.72 * grow;
          return (
            <g key={i} opacity={o}>
              <ellipse cx={cx} cy={cy} rx={R} ry={R * (h / Math.max(w, h) || 1) * 0.9}
                fill="none" stroke={pal.accent} strokeWidth={3} strokeDasharray="10 8" />
              <circle cx={cx} cy={cy} r={5} fill={pal.accent} />
              <line x1={cx - R - 26} y1={cy} x2={cx - R + 10} y2={cy} stroke={pal.accent} strokeWidth={2.5} />
              <line x1={cx + R - 10} y1={cy} x2={cx + R + 26} y2={cy} stroke={pal.accent} strokeWidth={2.5} />
              <line x1={cx} y1={cy - R - 26} x2={cx} y2={cy - R + 10} stroke={pal.accent} strokeWidth={2.5} />
              <line x1={cx} y1={cy + R - 10} x2={cx} y2={cy + R + 26} stroke={pal.accent} strokeWidth={2.5} />
            </g>
          );
        }

        if (ov.kind === "grid") {
          return (
            <g key={i} opacity={o} stroke={pal.accent} strokeWidth={1.5} strokeOpacity={0.55}>
              <rect x={x} y={y} width={w} height={h} fill="none" strokeWidth={2} />
              <line x1={x + w / 3} y1={y} x2={x + w / 3} y2={y + h} />
              <line x1={x + (2 * w) / 3} y1={y} x2={x + (2 * w) / 3} y2={y + h} />
              <line x1={x} y1={y + h / 3} x2={x + w} y2={y + h / 3} />
              <line x1={x} y1={y + (2 * h) / 3} x2={x + w} y2={y + (2 * h) / 3} />
              <circle cx={cx} cy={cy} r={14} fill="none" strokeWidth={2} />
              <line x1={cx - 26} y1={cy} x2={cx + 26} y2={cy} />
              <line x1={cx} y1={cy - 26} x2={cx} y2={cy + 26} />
            </g>
          );
        }

        if (ov.kind === "scan") {
          const sweep = (lt - t0) / Math.max(0.01, ov.dur);
          const sx = x + w * Math.min(1, Math.max(0, sweep * 1.15));
          return (
            <g key={i} opacity={o}>
              <rect x={x} y={y} width={w} height={h} fill="none" stroke={pal.accent} strokeOpacity={0.35} strokeWidth={1.5} />
              <rect x={sx - 26} y={y} width={52} height={h} fill="url(#scanGrad)" opacity={0.55} />
              <line x1={sx} y1={y} x2={sx} y2={y + h} stroke={pal.accent} strokeWidth={2.5} />
              <text x={x} y={y - 16} fill={pal.accent} fontFamily="Menlo, Consolas, monospace"
                fontSize={22} letterSpacing={3}>
                SCAN {String(Math.round(Math.min(100, sweep * 115))).padStart(3, "0")}%
              </text>
              <defs>
                <linearGradient id="scanGrad" x1="0" x2="1">
                  <stop offset="0%" stopColor="rgba(255,212,0,0)" />
                  <stop offset="50%" stopColor="rgba(255,212,0,.45)" />
                  <stop offset="100%" stopColor="rgba(255,212,0,0)" />
                </linearGradient>
              </defs>
            </g>
          );
        }

        if (ov.kind === "ruler") {
          const ticks = 10;
          return (
            <g key={i} opacity={o}>
              <line x1={x} y1={y + h} x2={x + w * grow} y2={y + h} stroke={pal.accent} strokeWidth={3} />
              {Array.from({length: ticks + 1}, (_, k) => {
                const tx = x + (w * k) / ticks;
                if (tx > x + w * grow) return null;
                return <line key={k} x1={tx} y1={y + h} x2={tx} y2={y + h + (k % 5 === 0 ? 22 : 12)}
                  stroke={pal.accent} strokeWidth={k % 5 === 0 ? 3 : 1.6} />;
              })}
            </g>
          );
        }

        if (ov.kind === "arrow") {
          const left = ov.side === "left" || cx > 960;
          const ex = left ? x - 30 : x + w + 30;
          const px = left ? x - 170 : x + w + 170;
          const ax = px + (ex - px) * grow;
          return (
            <g key={i} opacity={o}>
              <line x1={px} y1={cy} x2={ax} y2={cy} stroke={pal.accent} strokeWidth={3} />
              <path d={`M ${ex} ${cy} l ${left ? -16 : 16} -9 l 0 18 z`} fill={pal.accent} opacity={grow} />
            </g>
          );
        }

        // bracket (default)
        return <g key={i}><Box x={x} y={y} w={w} h={h} o={o} grow={grow} /></g>;
      })}
    </svg>
  );
};

/** overlay ke labels (SVG text ke bajaye HTML, kyunki rendering sharp rehta hai) */
export const OverlayLabels: React.FC<{overlays: Overlay[]; shot: Shot; st: number; dur: number; lt: number}> = ({overlays, shot, st, dur, lt}) => {
  const pal = usePal();
  if (!overlays.length) return null;
  const cam = camAt(shot, lt, dur);
  return (
    <>
      {overlays.map((ov, i) => {
        if (!ov.label) return null;
        const t0 = (ov.t ?? 0) - st;
        const t1 = t0 + ov.dur;
        if (lt < t0 || lt > t1) return null;
        const o = interpolate(lt, [t0, t0 + 0.4, t1 - 0.4, t1], [0, 1, 1, 0], clampOpts);
        if (o <= 0.001) return null;
        const [rx, ry, rw, rh] = ov.region;
        const a = toScreen(rx, ry, cam);
        const b = toScreen(rx + rw, ry + rh, cam);
        const x = Math.min(a.x, b.x);
        const y = Math.min(a.y, b.y);
        const w = Math.abs(b.x - a.x);
        const cx = x + w / 2;
        const below = ov.kind === "ruler" || y < 220;
        return (
          <div key={i} style={{
            position: "absolute",
            left: Math.min(1540, Math.max(180, cx)),
            top: below ? Math.max(a.y, b.y) + (ov.kind === "ruler" ? 62 : 40) : y - 60,
            transform: "translate(-50%, 0)",
            opacity: o,
            display: "flex", alignItems: "center", gap: 12,
            padding: "10px 18px", borderRadius: 5,
            background: "rgba(4,6,12,.82)", border: "1px solid rgba(255,255,255,.14)",
            boxShadow: "0 12px 30px rgba(0,0,0,.55)",
            fontFamily: FONT, fontWeight: 700, fontSize: 24, letterSpacing: 3, color: pal.paper,
            whiteSpace: "nowrap",
          }}>
            <span style={{display: "inline-block", width: 4, height: 20, background: pal.accent}} />
            {ov.label.toUpperCase()}
          </div>
        );
      })}
    </>
  );
};
