import React from "react";
import {AbsoluteFill, Audio, Img, Sequence, Easing, interpolate, spring,
  staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import rough from "roughjs";

const ease = Easing.bezier(0.4, 0, 0.2, 1);
const gen = rough.generator();

export type Cam = {at: number; x: number; y: number; z: number; ry?: number};
export type Action = {
  at: number;
  type: "circle" | "box" | "arrow" | "underline" | "label" | "sfx";
  region?: [number, number, number, number];
  text?: string; sfx?: string; dur?: number; color?: string;
};

export const PhotoMode: React.FC<{beat: any; dur?: number}> = ({beat}) => (
  <AbsoluteFill style={{background: "#111"}}>
    {beat.src && <Img src={staticFile(beat.src)}
      style={{width: "100%", height: "100%", objectFit: "cover"}} />}
  </AbsoluteFill>
);

export const Camera: React.FC<{cams?: Cam[]; children: React.ReactNode}> = ({cams, children}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  if (!cams?.length) return <>{children}</>;
  const c = cams.length === 1 ? [cams[0], {...cams[0], at: cams[0].at + 1}] : cams;
  const t = frame / fps;
  const ts = c.map((k) => k.at);
  const v = (k: "x" | "y" | "z" | "ry") =>
    interpolate(t, ts, c.map((p) => (p as any)[k] ?? 0),
      {easing: ease, extrapolateLeft: "clamp", extrapolateRight: "clamp"});
  const x = v("x"), y = v("y"), z = v("z"), ry = v("ry");
  return (
    <AbsoluteFill style={{perspective: 1800}}>
      <AbsoluteFill style={{transform: `rotateY(${ry}deg)`}}>
        <AbsoluteFill style={{
          transformOrigin: "0 0",
          transform: `translate(${width / 2 - x * width * z}px, ${height / 2 - y * height * z}px) scale(${z})`,
        }}>{children}</AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Stroke: React.FC<{shape: any; p: number; color: string}> = ({shape, p, color}) => (
  <>
    {gen.toPaths(shape).map((pp, i) => (
      <path key={i} d={pp.d} stroke={color} strokeWidth={7} fill="none" strokeLinecap="round"
        pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
    ))}
  </>
);

export const Overlay: React.FC<{actions?: Action[]}> = ({actions = []}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill>
      <svg width={width} height={height} style={{position: "absolute"}}>
        {actions.map((a, i) => {
          if (!a.region || a.type === "sfx" || a.type === "label") return null;
          const [rx, ry, rw, rh] = a.region;
          const cx = (rx + rw / 2) * width, cy = (ry + rh / 2) * height;
          const w = rw * width, h = rh * height;
          const p = interpolate(t, [a.at, a.at + (a.dur ?? 0.6)], [0, 1],
            {extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease});
          if (p <= 0) return null;
          const col = a.color ?? "#ffd400", seed = i + 1;
          if (a.type === "circle")
            return <Stroke key={i} p={p} color={col}
              shape={gen.ellipse(cx, cy, w * 1.25, h * 1.25, {seed, roughness: 1.8})} />;
          if (a.type === "box")
            return <Stroke key={i} p={p} color={col}
              shape={gen.rectangle(cx - w / 2, cy - h / 2, w, h, {seed, roughness: 1.5})} />;
          if (a.type === "underline")
            return <Stroke key={i} p={p} color={col}
              shape={gen.line(cx - w / 2, cy + h / 2 + 12, cx + w / 2, cy + h / 2 + 12, {seed})} />;
          const left = cx < width / 2;
          const sx = left ? cx + w / 2 + 380 : cx - w / 2 - 380;
          const sy = Math.max(80, cy - 260);
          const ex = left ? cx + w / 2 + 25 : cx - w / 2 - 25, ey = cy;
          const ang = Math.atan2(ey - sy, ex - sx);
          const head = (d: number) => gen.line(ex, ey,
            ex - 55 * Math.cos(ang + d), ey - 55 * Math.sin(ang + d), {seed: seed + 9});
          return (
            <g key={i}>
              <Stroke p={p} color={col} shape={gen.line(sx, sy, ex, ey, {seed, roughness: 1.6})} />
              <Stroke p={p} color={col} shape={head(0.45)} />
              <Stroke p={p} color={col} shape={head(-0.45)} />
            </g>
          );
        })}
      </svg>
      {actions.map((a, i) => {
        if (a.type !== "label" || !a.region) return null;
        const [rx, ry, rw] = a.region;
        const s = spring({frame: frame - Math.round(a.at * fps), fps, config: {damping: 12}});
        return (
          <div key={i} style={{
            position: "absolute", left: (rx + rw / 2) * width, top: ry * height - 90,
            transform: `translateX(-50%) rotate(-2deg) scale(${s})`,
            background: "#ffd400", color: "#111", padding: "10px 26px", borderRadius: 8,
            fontFamily: "Arial Black, sans-serif", fontSize: 44, boxShadow: "0 10px 30px rgba(0,0,0,.5)",
          }}>{a.text}</div>
        );
      })}
    </AbsoluteFill>
  );
};

const DEF: Record<string, string> = {circle: "marker_draw", box: "marker_draw",
  underline: "marker_draw", arrow: "marker_draw", label: "pop"};
export const Sfx: React.FC<{actions?: Action[]}> = ({actions = []}) => {
  const {fps} = useVideoConfig();
  return (
    <>
      {actions.map((a, i) => {
        const s = a.sfx ?? DEF[a.type];
        if (!s) return null;
        return (
          <Sequence key={i} from={Math.round(a.at * fps)} durationInFrames={fps * 3}>
            <Audio src={staticFile(`sfx/${s}.mp3`)} volume={0.7} />
          </Sequence>
        );
      })}
    </>
  );
};

export const Bgm: React.FC<{src: string; beats: {start: number; end: number; words?: {t: number}[]}[]}> = ({src, beats}) => {
  const {fps} = useVideoConfig();
  const spans = beats.map((b) => {
    const w = b.words ?? [];
    const s = b.start + (w[0]?.t ?? 0);
    const e = w.length ? b.start + w[w.length - 1].t + 0.6 : b.end;
    return [s * fps, e * fps];
  });
  return (
    <Audio src={staticFile(src)} loop volume={(f) => {
      const d = Math.min(...spans.map(([s, e]) => (f < s ? s - f : f > e ? f - e : 0)));
      return interpolate(d, [0, 20], [0.08, 0.4], {extrapolateRight: "clamp"});
    }} />
  );
};
