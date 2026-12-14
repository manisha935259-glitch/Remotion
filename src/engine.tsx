import React from "react";
import {
  AbsoluteFill, Audio, Easing, Img, OffthreadVideo, interpolate,
  spring, staticFile, useCurrentFrame, useVideoConfig,
} from "remotion";
import type {Beat, Cam, HudItem, Key, Layer, Spot, Word} from "./types";

export const LEAD = 0.35;
export const OVERLAP = 0.4;
export const ease = Easing.bezier(0.45, 0, 0.15, 1);
export const clamp = {extrapolateLeft: "clamp", extrapolateRight: "clamp"} as const;
const FONT = "Helvetica Neue, Helvetica, Arial, sans-serif";

/* ---------- keyframe track ---------- */
const track = (keys: Key[], name: keyof Key, def: number, t: number): number => {
  const pts = keys
    .filter((k) => typeof k[name] === "number")
    .map((k) => ({t: k.t ?? 0, v: k[name] as number}))
    .sort((a, b) => a.t - b.t);
  if (!pts.length) return def;
  const xs: number[] = [];
  const ys: number[] = [];
  pts.forEach((p) => {
    let tt = p.t;
    if (xs.length && tt <= xs[xs.length - 1]) tt = xs[xs.length - 1] + 0.001;
    xs.push(tt);
    ys.push(p.v);
  });
  if (xs.length === 1) return ys[0];
  return interpolate(t, xs, ys, {...clamp, easing: ease});
};

export const useSec = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  return f / fps;
};

/* ---------- look ---------- */
export const Grade: React.FC = () => (
  <>
    <AbsoluteFill style={{background: "rgba(255,150,60,0.05)", mixBlendMode: "overlay"}} />
    <AbsoluteFill style={{background: "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.6) 100%)"}} />
  </>
);

export const Letterbox: React.FC = () => (
  <>
    <div style={{position: "absolute", top: 0, left: 0, width: "100%", height: 69, background: "#000"}} />
    <div style={{position: "absolute", bottom: 0, left: 0, width: "100%", height: 69, background: "#000"}} />
  </>
);

export const Backdrop: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: "radial-gradient(ellipse at 50% 45%, #101a30 0%, #04060c 75%)"}}>
      <AbsoluteFill style={{
        backgroundImage: "linear-gradient(rgba(120,160,255,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(120,160,255,.06) 1px,transparent 1px)",
        backgroundSize: "90px 90px", backgroundPosition: `0px ${f * 0.12}px`,
      }} />
    </AbsoluteFill>
  );
};

export const BgPlate: React.FC<{src?: string}> = ({src}) => {
  const f = useCurrentFrame();
  const drift = interpolate(f, [0, 300], [1.25, 1.35], clamp);
  return (
    <AbsoluteFill style={{background: "#04060c", overflow: "hidden"}}>
      {src && (
        <Img src={staticFile(src)} style={{
          position: "absolute", width: "100%", height: "100%", objectFit: "cover",
          filter: "blur(50px) brightness(.3) saturate(1.2)", transform: `scale(${drift})`,
        }} />
      )}
    </AbsoluteFill>
  );
};

/* ---------- one animated layer ---------- */
const revealClip = (type: string, p: number): string => {
  const r = (1 - p) * 100;
  if (type === "left") return `inset(0 ${r}% 0 0)`;
  if (type === "right") return `inset(0 0 0 ${r}%)`;
  if (type === "top") return `inset(0 0 ${r}% 0)`;
  if (type === "bottom") return `inset(${r}% 0 0 0)`;
  return `circle(${p * 76}% at 50% 50%)`;
};

export const LayerView: React.FC<{layer: Layer}> = ({layer}) => {
  const t = useSec();
  const k = layer.keys;
  const x = track(k, "x", 960, t);
  const y = track(k, "y", 540, t);
  const s = track(k, "s", 1, t);
  const r = track(k, "r", 0, t);
  const o = track(k, "o", 1, t);
  const blur = track(k, "blur", 0, t);
  const dim = track(k, "dim", 0, t);
  const rx = track(k, "rx", 0, t);
  const w = layer.w ?? 900;
  const h = layer.h ?? 560;

  let clip = "none";
  if (layer.reveal) {
    const rt = layer.reveal.t ?? 0;
    const rd = layer.reveal.dur ?? 0.9;
    const p = interpolate(t, [rt, rt + rd], [0, 1], {...clamp, easing: ease});
    clip = p >= 1 ? "none" : revealClip(layer.reveal.from, p);
  }

  const fit = layer.fit ?? "cover";
  const fx = layer.focus;
  const media = (): React.ReactNode => {
    if (layer.kind === "text") {
      return (
        <div style={{width: w, fontFamily: FONT, fontWeight: 700, fontSize: layer.h ?? 90,
          color: "#fff", letterSpacing: 4, textAlign: "center", textShadow: "0 4px 20px #000"}}>
          {(layer.text ?? "").toUpperCase()}
        </div>
      );
    }
    if (!layer.src) return null;
    if (layer.kind === "video") {
      return <OffthreadVideo src={staticFile(layer.src)} muted style={{width: "100%", height: "100%", objectFit: fit}} />;
    }
    if (layer.nativeWidth) {
      return <Img src={staticFile(layer.src)} style={{position: "absolute", left: "50%", top: "50%", transform: "translate(-50%, -50%)", width: layer.nativeWidth, maxWidth: "100%", maxHeight: "100%", objectFit: "contain", outline: "2px solid #999"}} />;
    }
    if (fx) {
      const [a, b, c, d] = fx;
      return (
        <div style={{position: "relative", width: "100%", height: "100%", overflow: "hidden"}}>
          <Img src={staticFile(layer.src)} style={{
            position: "absolute", width: w / c, height: h / d,
            left: (-a * w) / c, top: (-b * h) / d, objectFit: "cover",
          }} />
        </div>
      );
    }
    return <Img src={staticFile(layer.src)} style={{width: "100%", height: "100%", objectFit: fit}} />;
  };

  const isText = layer.kind === "text";
  return (
    <div style={{
      position: "absolute", left: x - w / 2, top: y - (isText ? 0 : h / 2), width: w,
      height: isText ? "auto" : h, opacity: o,
      transform: `perspective(1600px) rotateY(${rx}deg) rotate(${r}deg) scale(${layer.nativeWidth ? Math.min(1, s) : s})`,
      filter: `blur(${blur}px) brightness(${1 - 0.72 * dim})${layer.shadow ? " drop-shadow(0 28px 50px rgba(0,0,0,.85))" : ""}`,
    }}>
      <div style={{width: "100%", height: "100%", clipPath: clip, WebkitClipPath: clip,
        background: isText ? "transparent" : "#000",
        outline: layer.border ? "1px solid rgba(255,255,255,.3)" : "none"}}>
        {media()}
      </div>
      {layer.label && (
        <div style={{position: "absolute", left: 0, top: h + 18, fontFamily: FONT, fontWeight: 600,
          fontSize: 26, letterSpacing: 5, color: "#fff", textShadow: "0 2px 10px #000",
          opacity: clip === "none" ? 1 : 0, whiteSpace: "nowrap"}}>
          {layer.label.toUpperCase()}
        </div>
      )}
    </div>
  );
};

/* ---------- spotlight mask ---------- */
export const Spotlight: React.FC<{spots?: Spot[]}> = ({spots = []}) => {
  const t = useSec();
  const W = 1920;
  const H = 1080;
  return (
    <>
      {spots.map((s, i) => {
        const st = s.t ?? 0;
        const p = interpolate(t, [st, st + 1.0], [0, 1], {...clamp, easing: ease});
        const o = p * interpolate(t, [st + s.dur - 0.6, st + s.dur], [1, 0], clamp);
        if (o <= 0.001) return null;
        const [a, b, c, d] = s.region;
        const cx = (a + c / 2) * W;
        const cy = (b + d / 2) * H;
        const rx = interpolate(p, [0, 1], [1700, c * W * 0.62]);
        const ry = interpolate(p, [0, 1], [1100, d * H * 0.62]);
        const mask = `radial-gradient(ellipse ${rx}px ${ry}px at ${cx}px ${cy}px, transparent 72%, #000 100%)`;
        const lx = cx + rx * 0.78;
        return (
          <React.Fragment key={i}>
            <AbsoluteFill style={{opacity: o, background: "rgba(0,0,0,.62)",
              backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)",
              WebkitMaskImage: mask, maskImage: mask}} />
            <svg width={W} height={H} style={{position: "absolute", left: 0, top: 0, opacity: o}}>
              <ellipse cx={cx} cy={cy} rx={rx * 0.78} ry={ry * 0.78} fill="none"
                stroke="rgba(255,255,255,.5)" strokeWidth={1.5} />
              {s.label && <line x1={lx} y1={cy} x2={lx + 200 * p} y2={cy} stroke="#ffd400" strokeWidth={2.5} />}
              {s.label && <circle cx={lx} cy={cy} r={5} fill="#ffd400" />}
            </svg>
            {s.label && (
              <div style={{position: "absolute", left: lx + 220, top: cy - 20, opacity: o * p,
                fontFamily: FONT, fontWeight: 600, fontSize: 30, letterSpacing: 5, color: "#fff",
                textShadow: "0 2px 12px #000", whiteSpace: "nowrap"}}>
                {s.label.toUpperCase()}
              </div>
            )}
          </React.Fragment>
        );
      })}
    </>
  );
};

/* ---------- virtual camera ---------- */
export const CameraRig: React.FC<{cam?: Cam[]; children: React.ReactNode}> = ({cam, children}) => {
  const t = useSec();
  if (!cam || !cam.length) return <>{children}</>;
  const ks = [...cam].sort((a, b) => a.t - b.t);
  const get = (n: "x" | "y" | "z" | "ry", def: number) => {
    const xs: number[] = [];
    const ys: number[] = [];
    ks.forEach((c) => {
      let tt = c.t;
      if (xs.length && tt <= xs[xs.length - 1]) tt = xs[xs.length - 1] + 0.001;
      xs.push(tt);
      ys.push((c[n] as number | undefined) ?? def);
    });
    if (xs.length === 1) return ys[0];
    return interpolate(t, xs, ys, {...clamp, easing: ease});
  };
  const x = get("x", 0.5);
  const y = get("y", 0.5);
  const z = get("z", 1);
  const ry = get("ry", 0);
  return (
    <AbsoluteFill style={{perspective: 1800}}>
      <AbsoluteFill style={{transform: `rotateY(${ry}deg)`}}>
        <AbsoluteFill style={{
          transformOrigin: "0 0",
          transform: `translate(${960 - x * 1920 * z}px, ${540 - y * 1080 * z}px) scale(${z})`,
        }}>
          {children}
        </AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- counter and timeline ---------- */
export const Hud: React.FC<{items?: HudItem[]}> = ({items = []}) => {
  const t = useSec();
  return (
    <>
      {items.map((h, i) => {
        const st = h.t ?? 0;
        const hold = h.hold ?? 2.5;
        const p = interpolate(t, [st, st + h.dur], [0, 1], {...clamp, easing: ease});
        const o = interpolate(t, [st, st + 0.4, st + h.dur + hold, st + h.dur + hold + 0.5], [0, 1, 1, 0], clamp);
        if (o <= 0.001) return null;
        if (h.kind === "counter") {
          const v = Math.round(h.from + (h.to - h.from) * p);
          return (
            <div key={i} style={{position: "absolute", left: 130, top: 690, opacity: o}}>
              <div style={{fontFamily: FONT, fontWeight: 600, fontSize: 26, letterSpacing: 6,
                color: "#ffd400", marginBottom: 6}}>{h.label.toUpperCase()}</div>
              <div style={{fontFamily: "Menlo, Consolas, monospace", fontWeight: 700, fontSize: 84,
                color: "#fff", textShadow: "0 4px 20px #000"}}>
                {v.toLocaleString("en-US")}
                <span style={{fontSize: 34, marginLeft: 14, color: "#cfd8ea"}}>{h.unit ?? ""}</span>
              </div>
            </div>
          );
        }
        const W = 1400;
        const L = 260;
        const yr = h.from + (h.to - h.from) * p;
        return (
          <div key={i} style={{position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: o}}>
            <div style={{position: "absolute", left: L, top: 270, width: W * p, height: 3, background: "#ffd400"}} />
            <div style={{position: "absolute", left: L + W * p - 6, top: 264, width: 14, height: 14,
              borderRadius: 7, background: "#fff"}} />
            <div style={{position: "absolute", left: L, top: 210, fontFamily: "Menlo, Consolas, monospace",
              fontSize: 40, fontWeight: 700, color: "#fff"}}>{Math.round(yr)}</div>
            {h.marks.map((m, j) => {
              const f = (m.y - h.from) / (h.to - h.from);
              if (p < f) return null;
              return (
                <div key={j} style={{position: "absolute", left: L + W * f - 4, top: j % 2 ? 290 : 232}}>
                  <div style={{width: 8, height: 8, borderRadius: 4, background: "#ffd400"}} />
                  <div style={{marginTop: j % 2 ? 8 : -64, marginLeft: -30, fontFamily: FONT, fontWeight: 600,
                    fontSize: 22, letterSpacing: 2, color: "#fff", whiteSpace: "nowrap",
                    textShadow: "0 2px 10px #000"}}>
                    {m.y}<br />{m.label}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
    </>
  );
};

/* ---------- scene: layers ---------- */
export const LayersScene: React.FC<{beat: Beat}> = ({beat}) => (
  <AbsoluteFill>
    {beat.bg ? <BgPlate src={beat.bg} /> : <Backdrop />}
    <CameraRig cam={beat.cam}>
      {(beat.layers ?? []).map((l) => (
        <LayerView key={l.id} layer={l} />
      ))}
      <Grade />
      <Spotlight spots={beat.spots} />
    </CameraRig>
    <Hud items={beat.hud} />
  </AbsoluteFill>
);

/* ---------- lower third + captions ---------- */
export const LowerThird: React.FC<{text?: string}> = ({text}) => {
  const f = useCurrentFrame();
  if (!text) return null;
  const line = interpolate(f, [8, 32], [0, 1], {...clamp, easing: ease});
  const rev = interpolate(f, [18, 44], [100, 0], {...clamp, easing: ease});
  return (
    <div style={{position: "absolute", left: 130, top: 120}}>
      <div style={{height: 3, width: 440 * line, background: "#ffd400", marginBottom: 14}} />
      <div style={{clipPath: `inset(0 ${rev}% 0 0)`, fontFamily: FONT, fontWeight: 600,
        fontSize: 30, letterSpacing: 7, color: "#fff", textShadow: "0 2px 12px #000"}}>
        {text.toUpperCase()}
      </div>
    </div>
  );
};

export const Captions: React.FC<{beat: Beat}> = ({beat}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const words: Word[] = beat.words ?? beat.text.split(" ").map((w, i, a) => ({w, t: (i / a.length) * (beat.end - beat.start)}));
  let idx = 0;
  words.forEach((wd, i) => {
    if (frame >= Math.round(wd.t * fps)) idx = i;
  });
  const CH = 6;
  const start = Math.floor(idx / CH) * CH;
  return (
    <>
      <div style={{position: "absolute", bottom: 69, left: 0, width: "100%", height: 250,
        background: "linear-gradient(transparent, rgba(0,0,0,.7))"}} />
      <div style={{position: "absolute", bottom: 105, width: "100%", textAlign: "center",
        fontFamily: FONT, fontWeight: 700, fontSize: 52, padding: "0 140px",
        boxSizing: "border-box", textShadow: "0 3px 12px #000"}}>
        {words.slice(start, start + CH).map((wd, k) => {
          const i = start + k;
          const active = i === idx;
          const pop = spring({frame: frame - Math.round(wd.t * fps), fps, config: {damping: 14}});
          return (
            <span key={i} style={{display: "inline-block", margin: "0 11px", color: "#fff",
              opacity: i <= idx ? 1 : 0.35, transform: `translateY(${(1 - pop) * 8}px)`,
              borderBottom: `5px solid ${active ? "#ffd400" : "transparent"}`}}>
              {wd.w}
            </span>
          );
        })}
      </div>
    </>
  );
};

/* ---------- scene transition shell ---------- */
export const SceneShell: React.FC<{dur: number; children: React.ReactNode}> = ({dur, children}) => {
  const f = useCurrentFrame();
  const inP = interpolate(f, [0, 14], [0, 1], {...clamp, easing: ease});
  const out = interpolate(f, [dur - 9, dur], [1, 0], clamp);
  return (
    <AbsoluteFill style={{
      opacity: inP * out,
      transform: `translateX(${(1 - inP) * 110}px) scale(${1 + (1 - inP) * 0.05})`,
      filter: `blur(${(1 - inP) * 18}px)`,
    }}>
      {children}
    </AbsoluteFill>
  );
};

/* ---------- music, ducked under voice ---------- */
export const Music: React.FC<{src: string; beats: Beat[]}> = ({src, beats}) => {
  const {fps, durationInFrames} = useVideoConfig();
  const spans = beats.map((b) => {
    const w = b.words ?? [];
    const s = b.start + (w[0]?.t ?? 0);
    const e = w.length ? b.start + w[w.length - 1].t + 0.7 : b.end;
    return [s * fps, e * fps];
  });
  return (
    <Audio src={staticFile(src)} loop volume={(f) => {
      let d = Infinity;
      spans.forEach(([s, e]) => {
        const dd = f < s ? s - f : f > e ? f - e : 0;
        if (dd < d) d = dd;
      });
      const duck = interpolate(d, [0, 24], [0.2, 0.5], clamp);
      const fadeIn = interpolate(f, [0, 60], [0, 1], clamp);
      const fadeOut = interpolate(f, [durationInFrames - 75, durationInFrames], [1, 0], clamp);
      return duck * fadeIn * fadeOut;
    }} />
  );
};
