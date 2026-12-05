import React from "react";
import {AbsoluteFill, interpolate} from "remotion";
import {Backdrop, clamp, ease, Grade, Hud, LayerView, useSec} from "./engine";
import type {Beat} from "./types";

const FONT = "Helvetica Neue, Helvetica, Arial, sans-serif";
const W = 1920;
const H = 1080;

const p01 = (t: number, a: number, b: number) =>
  interpolate(t, [a, b > a ? b : a + 0.01], [0, 1], {...clamp, easing: ease});

const Tag: React.FC<{
  x: number; y: number; text: string; o?: number; size?: number; color?: string;
  align?: "left" | "center" | "right";
}> = ({x, y, text, o = 1, size = 30, color = "#fff", align = "left"}) => (
  <div style={{
    position: "absolute", left: x, top: y, opacity: o,
    transform: `translate(${align === "center" ? "-50%" : align === "right" ? "-100%" : "0"}, -50%)`,
    fontFamily: FONT, fontWeight: 600, fontSize: size, letterSpacing: 5, color,
    textShadow: "0 2px 12px #000", whiteSpace: "nowrap",
  }}>
    {text.toUpperCase()}
  </div>
);

/* ---------------- 1. LIGHT-DAY ---------------- */
const LightDay: React.FC<{d: any; t: number}> = ({d, t}) => {
  const ps = d.pulse?.t ?? 1.5;
  const dur = d.dur ?? 6;
  const nm = d.name?.t ?? ps + dur;
  const ex = 330;
  const vx = 1590;
  const y = 500;
  const a = p01(t, 0, 0.9);
  const u = interpolate(t, [ps, ps + dur], [0, 1], clamp);
  const px = vx + (ex - vx) * u;
  const secs = Math.round(86400 * u);
  const hh = String(Math.floor(secs / 3600)).padStart(2, "0");
  const mm = String(Math.floor((secs % 3600) / 60)).padStart(2, "0");
  const ss = String(secs % 60).padStart(2, "0");
  const by = y - 150;
  const br = p01(t, ps + 0.3, ps + 1.6);
  return (
    <>
      <svg width={W} height={H} style={{position: "absolute", left: 0, top: 0}}>
        <defs>
          <radialGradient id="gE">
            <stop offset="0%" stopColor="#8fd0ff" />
            <stop offset="60%" stopColor="#2a6bd1" />
            <stop offset="100%" stopColor="#0b2a6b" />
          </radialGradient>
          <radialGradient id="gP">
            <stop offset="0%" stopColor="#fff6c8" stopOpacity="1" />
            <stop offset="100%" stopColor="#ffb830" stopOpacity="0" />
          </radialGradient>
        </defs>
        <line x1={ex} y1={y} x2={vx} y2={y} stroke="rgba(255,255,255,.22)" strokeWidth={2}
          strokeDasharray="4 12" opacity={a} />
        {u > 0 && <line x1={vx} y1={y} x2={px} y2={y} stroke="#ffd400" strokeWidth={4} />}
        <circle cx={ex} cy={y} r={72 * a} fill="rgba(80,160,255,.18)" />
        <circle cx={ex} cy={y} r={44 * a} fill="url(#gE)" />
        <circle cx={vx} cy={y} r={14 * a} fill="#fff" />
        <circle cx={vx} cy={y} r={30 * a} fill="none" stroke="#ffd400" strokeWidth={2} opacity={0.7} />
        {u > 0 && u < 1 && <circle cx={px} cy={y} r={46} fill="url(#gP)" />}
        <path d={`M ${ex} ${by + 18} V ${by} H ${vx} V ${by + 18}`} fill="none" stroke="#fff"
          strokeOpacity={0.6} strokeWidth={2} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - br} />
      </svg>
      <Tag x={ex} y={y + 110} text="Dharti" align="center" o={a} />
      <Tag x={vx} y={y + 110} text="Voyager 1" align="center" o={p01(t, nm, nm + 0.5)} />
      <Tag x={960} y={by - 44} text="1 light-day" align="center" o={br} size={36} color="#ffd400" />
      <Tag x={960} y={by + 40} text="lagbhag 26 arab km" align="center" o={br} size={26} />
      <div style={{
        position: "absolute", left: 960, top: 770, transform: "translate(-50%,-50%)",
        opacity: p01(t, ps - 0.3, ps + 0.3), fontFamily: "Menlo, Consolas, monospace", fontWeight: 700,
        fontSize: 140, color: "#fff", textShadow: "0 4px 24px #000", letterSpacing: 6,
      }}>
        {hh}:{mm}:{ss}
      </div>
    </>
  );
};

/* ---------------- 2. TITAN FLYBY (3D tilt) ---------------- */
type P3 = [number, number, number];

const Flyby: React.FC<{d: any; t: number}> = ({d, t}) => {
  const st = d.start?.t ?? 0.5;
  const bd = Math.max(st + 1, d.bend?.t ?? st + 6);
  const en = Math.max(bd + 1, d.end?.t ?? bd + 6);
  const th = -0.45 + t * 0.035;
  const el = 0.28 + 0.34 * p01(t, 0, 7);
  const a = p01(t, 0, 1);

  const proj = (p: P3) => {
    const c = Math.cos(th);
    const s = Math.sin(th);
    const x1 = p[0] * c - p[2] * s;
    const z1 = p[0] * s + p[2] * c;
    const ce = Math.cos(el);
    const se = Math.sin(el);
    const y2 = p[1] * ce - z1 * se;
    const z2 = p[1] * se + z1 * ce;
    const k = 1500 / (28 - z2);
    return {x: 960 + x1 * k, y: 560 - y2 * k, k};
  };

  const T: P3 = [2.5, 0, 3.0];
  const A: P3 = [-10, 0, 6];
  const S0 = 0.55;
  const P = (s: number): P3 => {
    if (s <= S0) {
      const q = s / S0;
      return [A[0] + (T[0] - A[0]) * q, 0, A[2] + (T[2] - A[2]) * q];
    }
    const u = (s - S0) / (1 - S0);
    return [T[0] + 10 * u, 7 * u * u, T[2] - 2.4 * u];
  };
  const s = interpolate(t, [st, bd, en], [0, S0, 1], clamp);

  const path = (pts: P3[]) =>
    pts.map((p, i) => {
      const q = proj(p);
      return `${i ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
    }).join("");

  const grid: string[] = [];
  for (let g = -10; g <= 10; g += 2) {
    const a1: P3[] = [];
    const a2: P3[] = [];
    for (let i = -10; i <= 10; i += 1) {
      a1.push([i, 0, g]);
      a2.push([g, 0, i]);
    }
    grid.push(path(a1), path(a2));
  }
  const circle = (r: number, n = 90) => {
    const pts: P3[] = [];
    for (let i = 0; i <= n; i++) {
      const an = (i / n) * Math.PI * 2;
      pts.push([r * Math.cos(an), 0, r * Math.sin(an)]);
    }
    return path(pts);
  };
  const rTitan = Math.hypot(T[0], T[2]);

  const pre: P3[] = [];
  const post: P3[] = [];
  for (let q = 0; q <= s + 1e-6; q += 0.01) {
    (q <= S0 ? pre : post).push(P(q));
  }
  if (s > S0 && pre.length) post.unshift(P(S0));

  const head = P(s);
  const hp = proj(head);
  const ground = proj([head[0], 0, head[2]]);
  const sat = proj([0, 0, 0]);
  const tit = proj(T);
  const corner = proj([-9, 0, -7]);

  return (
    <>
      <svg width={W} height={H} style={{position: "absolute", left: 0, top: 0, opacity: a}}>
        <defs>
          <radialGradient id="gS">
            <stop offset="0%" stopColor="#f3e2b8" />
            <stop offset="100%" stopColor="#b88f4a" />
          </radialGradient>
        </defs>
        {grid.map((dd, i) => (
          <path key={i} d={dd} fill="none" stroke="#6bb6ff" strokeOpacity={0.22} strokeWidth={1.5} />
        ))}
        <path d={circle(rTitan)} fill="none" stroke="#ffffff" strokeOpacity={0.3} strokeWidth={2} strokeDasharray="6 10" />
        <path d={circle(1.7)} fill="none" stroke="#e8d6a8" strokeOpacity={0.6} strokeWidth={3} />
        <path d={circle(2.2)} fill="none" stroke="#e8d6a8" strokeOpacity={0.4} strokeWidth={3} />
        <circle cx={sat.x} cy={sat.y} r={sat.k * 1.0} fill="url(#gS)" />
        <circle cx={tit.x} cy={tit.y} r={Math.max(6, tit.k * 0.28)} fill="#d9944a" stroke="#fff" strokeWidth={1.5} />
        {pre.length > 1 && (
          <path d={path(pre)} fill="none" stroke="#ffffff" strokeWidth={4} strokeLinecap="round" />
        )}
        {post.length > 1 && (
          <path d={path(post)} fill="none" stroke="#ffd400" strokeWidth={5} strokeLinecap="round" />
        )}
        {s > S0 && head[1] > 0.2 && (
          <line x1={hp.x} y1={hp.y} x2={ground.x} y2={ground.y} stroke="#ffd400" strokeOpacity={0.7}
            strokeWidth={2} strokeDasharray="5 7" />
        )}
        {s > 0.001 && <circle cx={hp.x} cy={hp.y} r={9} fill="#fff" stroke="#ffd400" strokeWidth={3} />}
      </svg>
      <Tag x={sat.x} y={sat.y - sat.k * 1.0 - 36} text="Saturn" align="center" o={a} />
      <Tag x={tit.x + 24} y={tit.y + 4} text="Titan" o={p01(t, st, st + 0.8)} />
      <Tag x={hp.x + 26} y={hp.y - 34} text="Voyager 1" color="#ffd400" o={p01(t, st, st + 0.8)} />
      <Tag x={corner.x} y={corner.y} text="Grahon ka plane" o={p01(t, bd - 0.5, bd + 0.6)} size={26} />
    </>
  );
};

/* ---------------- 3. HELIOPAUSE ---------------- */
const Bubble: React.FC<{d: any; t: number}> = ({d, t}) => {
  const st = d.start?.t ?? 0.4;
  const cr = Math.max(st + 1, d.cross?.t ?? st + 3);
  const S = [640, 520];
  const E = [1760, 300];
  const cx = 780;
  const cy = 540;
  const rx = 560;
  const ry = 340;
  let uc = 0.5;
  for (let i = 0; i <= 400; i++) {
    const u0 = i / 400;
    const x0 = S[0] + (E[0] - S[0]) * u0;
    const y0 = S[1] + (E[1] - S[1]) * u0;
    if (((x0 - cx) / rx) ** 2 + ((y0 - cy) / ry) ** 2 >= 1) {
      uc = u0;
      break;
    }
  }
  const u = interpolate(t, [st, cr, cr + 4], [0, uc, 1], clamp);
  const x = S[0] + (E[0] - S[0]) * u;
  const y = S[1] + (E[1] - S[1]) * u;
  const crossX = S[0] + (E[0] - S[0]) * uc;
  const crossY = S[1] + (E[1] - S[1]) * uc;
  const a = p01(t, 0, 0.9);
  const after = t - cr;
  const flash = after >= 0 ? p01(t, cr, cr + 1.2) : 0;
  const pulse = 1 + 0.015 * Math.sin(t * 4);
  return (
    <>
      <svg width={W} height={H} style={{position: "absolute", left: 0, top: 0}}>
        <defs>
          <radialGradient id="gSun">
            <stop offset="0%" stopColor="#fffbe0" />
            <stop offset="45%" stopColor="#ffd54a" />
            <stop offset="100%" stopColor="#ff9a1f" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="gBub">
            <stop offset="0%" stopColor="#4a8cff" stopOpacity="0.20" />
            <stop offset="100%" stopColor="#4a8cff" stopOpacity="0.04" />
          </radialGradient>
        </defs>
        <ellipse cx={cx} cy={cy} rx={rx * pulse * a} ry={ry * pulse * a} fill="url(#gBub)"
          stroke="#ffb347" strokeWidth={3 + 3 * (1 - flash)} strokeDasharray="14 10" />
        {[60, 110, 165, 225].map((r, i) => (
          <circle key={i} cx={560} cy={540} r={r * a} fill="none" stroke="#fff" strokeOpacity={0.14} strokeWidth={1.5} />
        ))}
        <circle cx={560} cy={540} r={130 * a} fill="url(#gSun)" />
        <circle cx={560} cy={540} r={34 * a} fill="#fffbe0" />
        {u > 0 && <line x1={S[0]} y1={S[1]} x2={x} y2={y} stroke="#ffd400" strokeWidth={4} strokeLinecap="round" />}
        {u > 0 && <circle cx={x} cy={y} r={9} fill="#fff" stroke="#ffd400" strokeWidth={3} />}
        {after >= 0 && after < 1.4 && (
          <circle cx={crossX} cy={crossY} r={10 + 90 * flash} fill="none" stroke="#fff"
            strokeWidth={4} opacity={1 - flash} />
        )}
      </svg>
      <Tag x={560} y={540 + 110} text="Suraj" align="center" o={a} />
      <Tag x={x + 26} y={y - 34} text="Voyager 1" color="#ffd400" o={p01(t, st, st + 0.8)} />
      <Tag x={crossX - 30} y={crossY + 90} text="Heliopause" align="center" o={p01(t, cr - 0.2, cr + 0.6)} size={34} color="#ffb347" />
      <Tag x={1560} y={520} text="Interstellar space" align="center" o={p01(t, cr + 1, cr + 2)} />
      <div style={{
        position: "absolute", left: 1620, top: 830, transform: "translate(-50%,-50%)",
        opacity: p01(t, cr, cr + 0.6), fontFamily: "Menlo, Consolas, monospace", fontWeight: 700,
        fontSize: 110, color: "#fff", textShadow: "0 4px 24px #000", letterSpacing: 6,
      }}>
        {d.year ?? ""}
      </div>
    </>
  );
};

export const DiagramScene: React.FC<{beat: Beat}> = ({beat}) => {
  const t = useSec();
  const d = beat.diagram ?? {};
  return (
    <AbsoluteFill>
      <Backdrop />
      {d.kind === "lightday" && <LightDay d={d} t={t} />}
      {d.kind === "flyby" && <Flyby d={d} t={t} />}
      {d.kind === "bubble" && <Bubble d={d} t={t} />}
      {(beat.layers ?? []).map((l) => (
        <LayerView key={l.id} layer={l} />
      ))}
      <Hud items={beat.hud} />
      <Grade />
    </AbsoluteFill>
  );
};
