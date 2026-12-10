/**
 * Shot ka camera math — ShotView, LensView aur Spotlight teeno yahi use karte hain.
 *
 * Bug jo fix hua: pehle lens/mask ka circle photo ke *original* coordinate par banta tha,
 * jabki photo par Ken Burns zoom/pan chal raha hota tha — isliye circle photo ke part se
 * hat jata tha. Ab dono ek hi transform se guzarte hain.
 */
import {interpolate} from "remotion";
import {noise2D} from "@remotion/noise";
import type {Shot} from "./types";

export const OV = 0.7; // shots ke beech overlap (transition ke liye)
export const W = 1920;
export const H = 1080;

const clampOpts = {extrapolateLeft: "clamp", extrapolateRight: "clamp"} as const;

export type Cam = {sc: number; mx: number; my: number; ry: number};

const IDENTITY: Cam = {sc: 1, mx: 0, my: 0, ry: 0};

/** Us waqt photo par kaunsa transform laga hua hai (zoom / pan / focus). */
export const camAt = (shot: Shot, lt: number, dur: number): Cam => {
  const show = Math.max(0.5, dur - OV);
  const k = interpolate(lt, [0, show], [0, 1], clampOpts);

  let sc0 = 1.04;
  let sc1 = 1.16;
  let x0 = 0;
  let x1 = 0;
  let y0 = 0;
  let y1 = 0;
  let r0 = 0;
  let r1 = 0;
  switch (shot.move ?? "push") {
    case "pull": sc0 = 1.18; sc1 = 1.04; break;
    case "panL": sc0 = 1.14; sc1 = 1.14; x0 = 70; x1 = -70; break;
    case "panR": sc0 = 1.14; sc1 = 1.14; x0 = -70; x1 = 70; break;
    case "panU": sc0 = 1.14; sc1 = 1.14; y0 = 60; y1 = -60; break;
    case "panD": sc0 = 1.14; sc1 = 1.14; y0 = -60; y1 = 60; break;
    case "tilt": sc0 = 1.06; sc1 = 1.1; r0 = -9; r1 = 9; break;
    case "still": sc0 = 1; sc1 = 1; break;
    default: break;
  }
  if (shot.focus) {
    const [fa, fb, fc, fd] = shot.focus;
    const sf = Math.min(3.4, Math.max(1.3, 0.8 / Math.max(fc, fd)));
    sc0 = 1.04;
    sc1 = sf;
    x1 = (0.5 - (fa + fc / 2)) * W * sf;
    y1 = (0.5 - (fb + fd / 2)) * H * sf;
  }
  return {
    sc: sc0 + (sc1 - sc0) * k,
    mx: x0 + (x1 - x0) * k + noise2D("sx", lt * 0.6, 0) * 5,
    my: y0 + (y1 - y0) * k + noise2D("sy", 0, lt * 0.6) * 4,
    ry: r0 + (r1 - r0) * k,
  };
};

/** Normalized (0..1, poori frame ke hisaab se) point → screen pixel, camera lagane ke baad. */
export const toScreen = (nx: number, ny: number, cam: Cam) => ({
  x: W / 2 + (nx * W - W / 2) * cam.sc + cam.mx,
  y: H / 2 + (ny * H - H / 2) * cam.sc + cam.my,
});

/**
 * Beat ke andar kisi shot ki local timeline nikalta hai:
 * shot kab shuru hota hai (st) aur kitna chalta hai (dur).
 */
export const shotSpan = (shots: Shot[], id: string, total: number) => {
  const order = [...shots].sort((a, b) => (a.t ?? 0) - (b.t ?? 0));
  const i = order.findIndex((s) => s.id === id);
  if (i < 0) return null;
  const st = Math.min(order[i].t ?? 0, Math.max(0, total - 0.5));
  const nx = order[i + 1] ? Math.min(order[i + 1].t ?? total, total) : total + 1;
  const end = Math.max(st + 1, nx + OV);
  return {shot: order[i], st, dur: end - st};
};

/** Kisi bhi waqt jo shot screen par hai uska cam (spotlight ko usi par lock karne ke liye). */
export const camForShot = (shots: Shot[], id: string | undefined, t: number, total: number): {cam: Cam; span: {st: number; dur: number}} | null => {
  const ids = id ? [id] : [...shots].sort((a, b) => (a.t ?? 0) - (b.t ?? 0)).map((s) => s.id);
  for (const sid of ids) {
    const span = shotSpan(shots, sid, total);
    if (!span) continue;
    if (t >= span.st && t <= span.st + span.dur + 0.05) {
      return {cam: camAt(span.shot, Math.max(0, t - span.st), span.dur), span};
    }
  }
  return null;
};

export const identityCam = (): Cam => ({...IDENTITY});
