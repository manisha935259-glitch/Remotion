import React from "react";
import {
  AbsoluteFill, Audio, Easing, Img, OffthreadVideo, interpolate,
  spring, staticFile, useCurrentFrame, useVideoConfig,
} from "remotion";
import type {Beat, Cam, HudItem, Key, Layer, Shot, Spot, Word} from "./types";
import {camForShot, toScreen} from "./shotMath";
import {FONT, LETTERBOX, MONO, SAFE_L, SAFE_T, TRACK, TYPE} from "./theme";
import {usePal} from "./stylepack";
import {allowLabel} from "./textpolicy";

export const LEAD = 0.35;
export const OVERLAP = 0.4;
export const ease = Easing.bezier(0.45, 0, 0.15, 1);
export const clamp = {extrapolateLeft: "clamp", extrapolateRight: "clamp"} as const;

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
    {/* teal shadows + warm highlights = cinematic split-tone */}
    <AbsoluteFill style={{background: "linear-gradient(200deg, rgba(30,86,132,.16), rgba(255,150,60,.07))", mixBlendMode: "overlay"}} />
    <AbsoluteFill style={{background: "rgba(22,64,102,.05)", mixBlendMode: "multiply"}} />
    {/* vignette */}
    <AbsoluteFill style={{background: "radial-gradient(ellipse at center, transparent 52%, rgba(0,0,0,0.62) 100%)"}} />
    {/* neeche halka saya, taaki captions parhe jayein */}
    <AbsoluteFill style={{background: "linear-gradient(to bottom, transparent 60%, rgba(0,0,0,0.28) 100%)"}} />
  </>
);

export const Letterbox: React.FC = () => (
  <>
    <div style={{position: "absolute", top: 0, left: 0, width: "100%", height: LETTERBOX, background: "#000"}} />
    <div style={{position: "absolute", bottom: 0, left: 0, width: "100%", height: LETTERBOX, background: "#000"}} />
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
      transform: `perspective(1600px) rotateY(${rx}deg) rotate(${r}deg) scale(${s})`,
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
/**
 * `space: "image"` + `shot` dene par mask photo ke us hisse par lock hota hai —
 * photo par zoom/pan chal raha ho to bhi circle usi part par rehta hai (yehi pehle bug tha).
 */
export const Spotlight: React.FC<{spots?: Spot[]; shots?: Shot[]; total?: number}> = ({spots = [], shots, total = 0}) => {
  const pal = usePal();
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
        let cx = (a + c / 2) * W;
        let cy = (b + d / 2) * H;
        let rxT = Math.max(190, c * W * 0.62);
        let ryT = Math.max(150, d * H * 0.62);
        if (shots && (s.space === "image" || s.shot)) {
          const hit = camForShot(shots, s.shot, t, total);
          if (hit) {
            const q = toScreen(a + c / 2, b + d / 2, hit.cam);
            cx = q.x;
            cy = q.y;
            rxT = Math.max(190, c * W * 0.62 * hit.cam.sc);
            ryT = Math.max(150, d * H * 0.62 * hit.cam.sc);
          }
        }
        const rx = interpolate(p, [0, 1], [1700, rxT]);
        const ry = interpolate(p, [0, 1], [1100, ryT]);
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
              {s.label && allowLabel(s.label) && <line x1={lx} y1={cy} x2={lx + 200 * p} y2={cy} stroke={pal.accent} strokeWidth={2.5} />}
              {s.label && allowLabel(s.label) && <circle cx={lx} cy={cy} r={5} fill={pal.accent} />}
            </svg>
            {s.label && allowLabel(s.label) && (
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
  const pal = usePal();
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
            <div key={i} style={{position: "absolute", left: SAFE_L, top: 596, opacity: o,
              transform: `translateY(${(1 - o) * 10}px)`}}>
              <div style={{width: 54, height: 3, background: pal.accent, marginBottom: 14}} />
              <div style={{fontFamily: FONT, fontWeight: 600, fontSize: TYPE.kicker, letterSpacing: TRACK.kicker,
                color: pal.accent, marginBottom: 4}}>{h.label.toUpperCase()}</div>
              <div style={{fontFamily: MONO, fontWeight: 700, fontSize: TYPE.number, color: pal.paper,
                textShadow: "0 4px 20px #000", fontVariantNumeric: "tabular-nums", lineHeight: 1.05}}>
                {v.toLocaleString("en-US")}
                <span style={{fontFamily: FONT, fontWeight: 600, fontSize: TYPE.unit, marginLeft: 14,
                  letterSpacing: 4, color: pal.muted}}>{h.unit ?? ""}</span>
              </div>
            </div>
          );
        }
        const W = 1400;
        const L = 260;
        const yr = h.from + (h.to - h.from) * p;
        return (
          <div key={i} style={{position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: o}}>
            <div style={{position: "absolute", left: L, top: 270, width: W * p, height: 3, background: pal.accent}} />
            <div style={{position: "absolute", left: L + W * p - 6, top: 264, width: 14, height: 14,
              borderRadius: 7, background: "#fff"}} />
            <div style={{position: "absolute", left: L, top: 206, fontFamily: MONO,
              fontSize: 40, fontWeight: 700, color: pal.paper, fontVariantNumeric: "tabular-nums",
              textShadow: "0 3px 14px #000"}}>{Math.round(yr)}</div>
            {h.marks.map((m, j) => {
              const f = (m.y - h.from) / (h.to - h.from);
              if (p < f) return null;
              return (
                <div key={j} style={{position: "absolute", left: L + W * f - 4, top: 273}}>
                  <div style={{width: 8, height: 8, borderRadius: 4, background: pal.accent}} />
                  <div style={{marginTop: j % 2 ? 12 : -56, marginLeft: -24, fontFamily: FONT, fontWeight: 600,
                    fontSize: 22, letterSpacing: 3, color: pal.paper, whiteSpace: "nowrap",
                    textShadow: "0 2px 10px #000"}}>
                    <span style={{color: pal.accent}}>{m.y}</span>
                    <br />{m.label}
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
  const pal = usePal();
  const f = useCurrentFrame();
  if (!text) return null;
  const line = interpolate(f, [8, 34], [0, 1], {...clamp, easing: ease});
  const rev = interpolate(f, [18, 46], [100, 0], {...clamp, easing: ease});
  return (
    <div style={{position: "absolute", left: SAFE_L, top: SAFE_T}}>
      <div style={{display: "flex", alignItems: "center", gap: 14, marginBottom: 13}}>
        <div style={{width: 7, height: 7, borderRadius: 4, background: pal.accent, opacity: line}} />
        <div style={{height: 2, width: 360 * line, background: "rgba(255,212,0,.85)"}} />
      </div>
      <div style={{clipPath: `inset(0 ${rev}% 0 0)`, fontFamily: FONT, fontWeight: 700,
        fontSize: TYPE.tag, letterSpacing: TRACK.tag, color: pal.paper, textShadow: "0 2px 14px #000"}}>
        {text.toUpperCase()}
      </div>
    </div>
  );
};

/**
 * Captions ko sentence ke hisaab se chhote chunks me todta hai (max 4 words).
 * Isse text kabhi teen line me nahi tootta aur padhne me aasaani hoti hai.
 */
const CHUNK_MAX = 4;

const chunkWords = (words: Word[]): {from: number; to: number}[] => {
  const out: {from: number; to: number}[] = [];
  let start = 0;
  for (let i = 0; i < words.length; i++) {
    const count = i - start + 1;
    const sentenceEnd = /[.?!…]$/.test(words[i].w);
    if (sentenceEnd || count >= CHUNK_MAX || i === words.length - 1) {
      out.push({from: start, to: i});
      start = i + 1;
    }
  }
  return out.length ? out : [{from: 0, to: words.length - 1}];
};

export const Captions: React.FC<{beat: Beat}> = ({beat}) => {
  const pal = usePal();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const words: Word[] = beat.words ?? beat.text.split(" ").map((w, i, a) => ({w, t: (i / a.length) * (beat.end - beat.start)}));
  if (!words.length) return null;
  let idx = 0;
  words.forEach((wd, i) => {
    if (frame >= Math.round(wd.t * fps)) idx = i;
  });
  const chunks = chunkWords(words);
  const cur = chunks.find((c) => idx >= c.from && idx <= c.to) ?? chunks[chunks.length - 1];
  const shown = words.slice(cur.from, cur.to + 1);
  return (
    <>
      <div style={{position: "absolute", bottom: LETTERBOX, left: 0, width: "100%", height: 260,
        background: "linear-gradient(transparent, rgba(0,0,0,.58))"}} />
      <div style={{position: "absolute", bottom: 96, left: 0, width: "100%", display: "flex",
        justifyContent: "center", padding: `0 ${SAFE_L}px`, boxSizing: "border-box"}}>
        <div style={{maxWidth: 1620, textAlign: "center", fontFamily: FONT, fontWeight: 700,
          fontSize: TYPE.caption, lineHeight: 1.3, letterSpacing: TRACK.caption,
          textShadow: "0 3px 16px rgba(0,0,0,.95)"}}>
          {shown.map((wd, k) => {
            const i = cur.from + k;
            const active = i === idx;
            const spoken = i <= idx;
            const pop = spring({frame: frame - Math.round(wd.t * fps), fps, config: {damping: 16, mass: 0.6}});
            return (
              <span key={i} style={{display: "inline-block", margin: "0 10px",
                color: active ? pal.accent : pal.paper,
                opacity: spoken ? 1 : 0.55,
                transform: `translateY(${(1 - pop) * 6}px)`}}>
                {wd.w}
              </span>
            );
          })}
        </div>
      </div>
    </>
  );
};

/* ---------- scene transition shell ---------- */
/**
 * Scene ka dissolve: slide/blur ki jagah sirf opacity + halka zoom,
 * jo documentary me sanyam rakhta hai (social-media jaisa jump nahi karta).
 */
export const SceneShell: React.FC<{dur: number; children: React.ReactNode}> = ({dur, children}) => {
  const f = useCurrentFrame();
  const inP = interpolate(f, [0, 16], [0, 1], {...clamp, easing: ease});
  const out = interpolate(f, [dur - 12, dur], [1, 0], clamp);
  return (
    <AbsoluteFill style={{
      opacity: inP * out,
      transform: `scale(${1.014 - 0.014 * inP})`,
      filter: "contrast(1.05) saturate(1.07)",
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
    const e = w.length ? b.start + w[w.length - 1].t + 0.6 : b.end;
    return [s * fps, e * fps];
  });
  return (
    <Audio src={staticFile(src)} loop volume={(f) => {
      // voice ke sabse qareeb kitne frames door hain
      let d = Infinity;
      spans.forEach(([s, e]) => {
        const dd = f < s ? s - f : f > e ? f - e : 0;
        if (dd < d) d = dd;
      });
      // attack 12 frame, release 36 frame — music chupchaap neeche, dheere wapas
      const duck = interpolate(d, [0, 12, 36], [0.2, 0.3, 0.55], clamp);
      const fadeIn = interpolate(f, [0, 45], [0, 1], clamp);
      const fadeOut = interpolate(f, [durationInFrames - 90, durationInFrames], [1, 0], clamp);
      return duck * fadeIn * fadeOut;
    }} />
  );
};
