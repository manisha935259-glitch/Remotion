import React from "react";
import {AbsoluteFill, Audio, Easing, Sequence, interpolate, interpolateColors,
  spring, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import rough from "roughjs";

const ease = Easing.bezier(0.4, 0, 0.2, 1);
const gen = rough.generator();

type B = {words?: {w: string; t: number}[]};
type P = {beat: B; dur: number};

const pr = (f: number, a: number, b: number) =>
  interpolate(f, [a, b > a ? b : a + 1], [0, 1],
    {extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease});

const useCue = (beat: B, key: string, fb: number, dur: number) => {
  const {fps} = useVideoConfig();
  const w = beat.words?.find((x) => x.w.toLowerCase().includes(key));
  return w ? Math.round(w.t * fps) : Math.round(fb * dur);
};

const Snd: React.FC<{at: number; name: string; vol?: number}> = ({at, name, vol = 0.7}) => {
  const {fps} = useVideoConfig();
  return (
    <Sequence from={Math.max(0, at)} durationInFrames={fps * 3} layout="none">
      <Audio src={staticFile(`sfx/${name}.mp3`)} volume={vol} />
    </Sequence>
  );
};

const Backdrop: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: "radial-gradient(ellipse at 50% 45%, #121a2e 0%, #05070d 75%)"}}>
      <AbsoluteFill style={{
        backgroundImage: "linear-gradient(rgba(120,160,255,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(120,160,255,.07) 1px,transparent 1px)",
        backgroundSize: "80px 80px", backgroundPosition: `0px ${f * 0.15}px`,
      }} />
      <AbsoluteFill style={{background: "radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,.7) 100%)"}} />
    </AbsoluteFill>
  );
};

const Drift: React.FC<{dur: number; children: React.ReactNode}> = ({dur, children}) => {
  const f = useCurrentFrame();
  const s = interpolate(f, [0, dur], [1, 1.06], {extrapolateRight: "clamp"});
  return <AbsoluteFill style={{transform: `scale(${s})`}}>{children}</AbsoluteFill>;
};

const Tag: React.FC<{at: number; x: number; y: number; text: string}> = ({at, x, y, text}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  if (f < at) return null;
  const s = spring({frame: f - at, fps, config: {damping: 13}});
  return (
    <>
      <Snd at={at} name="pop" vol={0.6} />
      <div style={{
        position: "absolute", left: x, top: y,
        transform: `translate(-50%,-50%) scale(${s}) rotate(-2deg)`,
        background: "#ffd400", color: "#111", padding: "10px 26px", borderRadius: 8,
        fontFamily: "Arial Black, sans-serif", fontSize: 42, whiteSpace: "nowrap",
        boxShadow: "0 10px 30px rgba(0,0,0,.6)",
      }}>{text}</div>
    </>
  );
};

const Pen: React.FC<{shape: any; p: number; color?: string; w?: number}> = ({shape, p, color = "#ffd400", w = 7}) => (
  <>
    {p > 0 && gen.toPaths(shape).map((pp, i) => (
      <path key={i} d={pp.d} stroke={color} strokeWidth={w} fill="none" strokeLinecap="round"
        pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
    ))}
  </>
);

const Svg: React.FC<{children: React.ReactNode}> = ({children}) => (
  <svg width={1920} height={1080} style={{position: "absolute", left: 0, top: 0}}>{children}</svg>
);

const arrow = (sx: number, sy: number, ex: number, ey: number, seed: number) => {
  const ang = Math.atan2(ey - sy, ex - sx);
  const h = (d: number) => gen.line(ex, ey, ex - 50 * Math.cos(ang + d), ey - 50 * Math.sin(ang + d), {seed: seed + 5});
  return [gen.line(sx, sy, ex, ey, {seed, roughness: 1.4}), h(0.45), h(-0.45)];
};

/* ---------- 1. STAR COLLAPSE ---------- */
export const StarMode: React.FC<P> = ({beat, dur}) => {
  const f = useCurrentFrame();
  const swell = useCue(beat, "phool", 0.25, dur);
  const boom = useCue(beat, "dhamak", 0.5, dur);
  const cx = 960, cy = 520;
  const appear = pr(f, 0, 25);
  const sw = pr(f, swell, boom);
  const shrink = pr(f, boom + 10, boom + 100);
  const bh = pr(f, boom + 80, boom + 110);
  const shock = pr(f, boom, boom + 60);
  const pulse = 1 + 0.025 * Math.sin(f / 3) * sw;
  const r = f < boom + 10 ? (60 * appear + 240 * sw) * pulse : interpolate(shrink, [0, 1], [300, 30]);
  const col = f < boom
    ? interpolateColors(sw, [0, 1], ["#ffd54a", "#ff3b1f"])
    : interpolateColors(pr(f, boom, boom + 40), [0, 1], ["#ff3b1f", "#9fc4ff"]);
  const flash = interpolate(f, [boom, boom + 3, boom + 18], [0, 0.9, 0],
    {extrapolateLeft: "clamp", extrapolateRight: "clamp"});
  const rs = 2 * (300 + 1100 * shock);
  return (
    <Drift dur={dur}>
      <Backdrop />
      <Snd at={boom - 60} name="riser" vol={0.5} />
      <Snd at={boom} name="boom" vol={0.9} />
      <div style={{position: "absolute", left: cx - r, top: cy - r, width: 2 * r, height: 2 * r,
        borderRadius: "50%", opacity: 1 - bh,
        background: `radial-gradient(circle, #fffbe0 0%, ${col} 42%, rgba(255,90,20,0) 72%)`}} />
      {f >= boom && (
        <div style={{position: "absolute", left: cx - rs / 2, top: cy - rs / 2, width: rs, height: rs,
          borderRadius: "50%", boxSizing: "border-box",
          border: `${14 * (1 - shock) + 2}px solid rgba(255,230,180,${1 - shock})`}} />
      )}
      {f >= boom && Array.from({length: 36}).map((_, i) => {
        const a = i * 2.399, sp = 420 + ((i * 97) % 520);
        const d = sp * pr(f, boom, boom + 70);
        return <div key={i} style={{position: "absolute", left: cx + Math.cos(a) * d - 5,
          top: cy + Math.sin(a) * d - 5, width: 10, height: 10, borderRadius: "50%",
          background: "#ffd9a0", opacity: 1 - pr(f, boom + 20, boom + 80)}} />;
      })}
      <div style={{position: "absolute", left: cx - 44, top: cy - 44, width: 88, height: 88,
        borderRadius: "50%", background: "#000", opacity: bh,
        boxShadow: "0 0 0 5px rgba(255,210,140,.95), 0 0 90px 36px rgba(255,140,40,.55)"}} />
      <Svg><Pen shape={gen.circle(cx, cy, 250, {seed: 4, roughness: 2})} p={pr(f, boom + 100, boom + 135)} /></Svg>
      <AbsoluteFill style={{background: "#fff", opacity: flash}} />
      <Tag at={20} x={440} y={300} text="BADA TARA" />
      <Tag at={boom + 6} x={1500} y={300} text="SUPERNOVA" />
      <Tag at={boom + 105} x={cx} y={830} text="BLACK HOLE" />
    </Drift>
  );
};

/* ---------- 2. SPACETIME 3D GRID ---------- */
export const SpacetimeMode: React.FC<P> = ({beat, dur}) => {
  const f = useCurrentFrame();
  const bend = useCue(beat, "mod", 0.2, dur);
  const pit = useCue(beat, "gaddh", 0.65, dur);
  const wellP = Math.min(1, 0.55 * pr(f, bend, bend + 70) + 0.45 * pr(f, pit - 10, pit + 60));
  const N = 25, S = 8, SEG = 48;
  const th = 0.3 + f * 0.004, ph = 0.95;
  const depthAt = (x: number, z: number) => (3.8 * wellP) / (1 + (x * x + z * z) * 0.35);
  const proj = (x: number, y: number, z: number): [number, number] => {
    const c = Math.cos(th), s = Math.sin(th);
    const x1 = x * c - z * s, z1 = x * s + z * c;
    const cp = Math.cos(ph), sp = Math.sin(ph);
    const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
    const k = 1300 / (24 + z2);
    return [960 + x1 * k, 470 + y2 * k];
  };
  const lines: {d: string; c: string}[] = [];
  for (let i = 0; i < N; i++) {
    const u = -S + (2 * S * i) / (N - 1);
    let d1 = "", d2 = "";
    for (let j = 0; j <= SEG; j++) {
      const v = -S + (2 * S * j) / SEG;
      const [ax, ay] = proj(v, depthAt(v, u), u);
      const [bx, by] = proj(u, depthAt(u, v), v);
      d1 += (j ? "L" : "M") + ax.toFixed(1) + " " + ay.toFixed(1);
      d2 += (j ? "L" : "M") + bx.toFixed(1) + " " + by.toFixed(1);
    }
    lines.push({d: d1, c: "#4dd2ff"}, {d: d2, c: "#8aa4ff"});
  }
  const draw = pr(f, 0, 40);
  const orbit = pr(f, bend + 30, dur);
  const rr = 6.5 - 4.8 * orbit, a = f * 0.06 * (1 + orbit * 1.5);
  const bx = rr * Math.cos(a), bz = rr * Math.sin(a);
  const [px, py] = proj(bx, depthAt(bx, bz) - 0.25, bz);
  const [hx, hy] = proj(0, depthAt(0, 0), 0);
  const holeA = pr(f, pit, pit + 30);
  return (
    <Drift dur={dur}>
      <Backdrop />
      <Svg>
        {lines.map((l, i) => (
          <path key={i} d={l.d} stroke={l.c} strokeWidth={2.5} fill="none" strokeOpacity={0.85}
            pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
        ))}
        {f > bend + 20 && <circle cx={px} cy={py} r={16} fill="#ffcc33" stroke="#fff" strokeWidth={3} />}
        <circle cx={hx} cy={hy} r={34 * holeA} fill="#000" stroke="#ffb84d" strokeWidth={5} opacity={holeA} />
        {holeA > 0 && arrow(1330, 800, hx + 60, hy + 25, 7).map((s, i) => (
          <Pen key={i} shape={s} p={pr(f, pit + 10, pit + 40)} />
        ))}
      </Svg>
      <Tag at={8} x={360} y={230} text="SPACETIME" />
      <Tag at={bend} x={1500} y={230} text="BHARI CHEEZ = JHUKAV" />
      <Tag at={pit + 30} x={1500} y={830} text="BLACK HOLE" />
    </Drift>
  );
};

/* ---------- 3. EVENT HORIZON CROSS-SECTION ---------- */
export const HorizonMode: React.FC<P> = ({beat, dur}) => {
  const f = useCurrentFrame();
  const hz = useCue(beat, "horizon", 0.15, dur);
  const out = useCue(beat, "bahar", 0.45, dur);
  const inn = useCue(beat, "andar", 0.7, dur);
  const cx = 960, cy = 500;
  const appear = pr(f, 0, 25);
  const capture = pr(f, inn + 40, inn + 50);
  return (
    <Drift dur={dur}>
      <Backdrop />
      <div style={{position: "absolute", left: cx - 150, top: cy - 150, width: 300, height: 300,
        borderRadius: "50%", background: "#000", opacity: appear,
        boxShadow: "0 0 0 8px rgba(255,170,70,.9), 0 0 120px 50px rgba(255,120,30,.45)"}} />
      <Svg>
        <Pen shape={gen.circle(cx, cy, 330, {seed: 2, roughness: 1.6})} p={pr(f, hz, hz + 30)} color="#ff4d4d" />
        <Pen shape={gen.curve([[60, 210], [960, 250], [1860, 640]], {seed: 3})} p={pr(f, out, out + 50)} color="#fff2a8" w={6} />
        <Pen shape={gen.curve([[60, 560], [500, 560], [818, 520]], {seed: 5})} p={pr(f, inn, inn + 40)} color="#fff2a8" w={6} />
        {capture > 0 && <circle cx={818} cy={520} r={10 + 40 * capture} fill="none" stroke="#ff4d4d" strokeWidth={5} opacity={1 - capture} />}
        {arrow(1330, 220, cx + 160, cy - 120, 9).map((s, i) => (
          <Pen key={i} shape={s} p={pr(f, hz + 5, hz + 35)} color="#ff4d4d" />
        ))}
      </Svg>
      <Tag at={hz} x={1500} y={170} text="EVENT HORIZON" />
      <Tag at={out + 30} x={1450} y={330} text="ROSHNI BACH GAYI" />
      <Tag at={inn + 40} x={420} y={760} text="ROSHNI FAS GAYI" />
      <Tag at={inn + 60} x={cx} y={800} text="POINT OF NO RETURN" />
    </Drift>
  );
};

/* ---------- 4. SPAGHETTIFICATION ---------- */
export const SpaghettiMode: React.FC<P> = ({beat, dur}) => {
  const f = useCurrentFrame();
  const feet = useCue(beat, "pairon", 0.25, dur);
  const head = useCue(beat, "sir", 0.4, dur);
  const stretch = useCue(beat, "sevai", 0.65, dur);
  const appear = pr(f, 0, 20);
  const st = pr(f, feet, stretch + 60);
  const sy = 1 + 3.2 * st, sx = 1 - 0.55 * st;
  const cy = 430 + 60 * pr(f, 0, dur);
  const lp = {vectorEffect: "non-scaling-stroke" as const};
  return (
    <Drift dur={dur}>
      <Backdrop />
      <div style={{position: "absolute", left: 960 - 450, top: 1180 - 450, width: 900, height: 900,
        borderRadius: "50%", background: "#000",
        boxShadow: "0 0 0 8px rgba(255,170,70,.9), 0 0 140px 60px rgba(255,120,30,.45)"}} />
      <Svg>
        <g transform={`translate(960 ${cy}) scale(${sx} ${sy})`} stroke="#fff" strokeWidth={7}
          fill="none" strokeLinecap="round" opacity={appear}>
          <circle cx="0" cy="-80" r="28" {...lp} />
          <line x1="0" y1="-52" x2="0" y2="30" {...lp} />
          <line x1="0" y1="-35" x2="-42" y2="-2" {...lp} />
          <line x1="0" y1="-35" x2="42" y2="-2" {...lp} />
          <line x1="0" y1="30" x2="-26" y2="100" {...lp} />
          <line x1="0" y1="30" x2="26" y2="100" {...lp} />
        </g>
        {arrow(1200, 560, 1200, 900, 3).map((s, i) => (
          <Pen key={"a" + i} shape={s} p={pr(f, feet, feet + 30)} color="#ff4d4d" />
        ))}
        {arrow(1200, 250, 1200, 330, 6).map((s, i) => (
          <Pen key={"b" + i} shape={s} p={pr(f, head, head + 25)} color="#4dd2ff" />
        ))}
      </Svg>
      <Tag at={feet} x={1560} y={760} text="PAIRON PAR ZYADA KHICHAV" />
      <Tag at={head} x={1560} y={290} text="SIR PAR KAM" />
      <Tag at={stretch} x={400} y={520} text="SPAGHETTIFICATION" />
    </Drift>
  );
};
