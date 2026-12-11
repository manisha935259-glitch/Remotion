/**
 * Motion library — professional transitions (Vox / Dhruv style).
 *
 * Har shot `OV` (overlap) second ke andar andar aata hai. `transitionStyle()` ek hi jagah
 * se transform / blur / clip / shadow / flash deta hai, isliye naya transition add karna
 * ek chhoti entry ka kaam hai.
 *
 * Principles:
 *  - kabhi plain fade nahi — hamesha direction + blur + settle
 *  - 2 frame "lead" me blur maximum, 6 frame me settle
 *  - motion ek hi direction me (viewer ka dimaag track kar sake)
 */

import {interpolate} from "remotion";

export const EASE = (t: number) => 1 - Math.pow(1 - t, 3);

export type TransName =
  | "blurslide"
  | "stackpush"
  | "splitdiag"
  | "maskbar"
  | "punch"
  | "paperflip"
  | "rackfocus"
  | "softfade";

export type TransStyle = {
  transform: string;
  filter: string;
  clipPath: string;
  opacity: number;
  /** neeche wali photo par shadow (card stacking ke liye) */
  boxShadow: string;
  /** transition ke waqt chhota flash */
  flash: number;
  zIndex: number;
};

export const LIB: TransName[] = [
  "blurslide",
  "stackpush",
  "splitdiag",
  "maskbar",
  "punch",
  "paperflip",
  "rackfocus",
];

const SOFT: TransName[] = ["softfade", "rackfocus", "blurslide"];

/** purane script ke naam -> naya library naam (backward compatible) */
const ALIAS: Record<string, TransName> = {
  fade: "softfade",
  slide: "blurslide",
  whip: "blurslide",
  zoom: "punch",
  iris: "maskbar",
  wipe: "splitdiag",
  rack: "rackfocus",
  flip: "paperflip",
  blinds: "maskbar",
  glitch: "punch",
  blurslide: "blurslide",
  stackpush: "stackpush",
  splitdiag: "splitdiag",
  maskbar: "maskbar",
  punch: "punch",
  paperflip: "paperflip",
  rackfocus: "rackfocus",
  softfade: "softfade",
};

export const resolveTrans = (name: string | undefined, first = false): TransName => {
  const mapped = name ? ALIAS[name] : undefined;
  if (first) return mapped && SOFT.includes(mapped) ? mapped : "softfade";
  return mapped ?? "blurslide";
};

/**
 * @param e 0..1 transition progress (0 = abhi shuru, 1 = settle)
 * @param lt shot ka local time (glitch/jitter ke liye)
 */
export const transitionStyle = (name: TransName, e: number, lt: number): TransStyle => {
  const p = Math.max(0, Math.min(1, e));
  const q = EASE(p);
  const base: TransStyle = {
    transform: "none",
    filter: "none",
    clipPath: "none",
    opacity: 1,
    boxShadow: "none",
    flash: 0,
    zIndex: 1,
  };
  switch (name) {
    case "blurslide":
      return {
        ...base,
        transform: `translate3d(${(1 - q) * -1150}px, 0, 0) scale(${1.02 + (1 - q) * 0.05})`,
        filter: `blur(${(1 - q) * 24}px) brightness(${1 + (1 - q) * 0.1})`,
        opacity: Math.min(1, p * 2.4),
        boxShadow: `${(1 - q) * 40}px 0 90px rgba(0,0,0,.85)`,
      };
    case "stackpush":
      // photo card ki tarah upar se aata hai — "ek ke peeche se dusri"
      return {
        ...base,
        transform: `translate3d(${(1 - q) * 1450}px, ${(1 - q) * -8}px, 0) rotate(${(1 - q) * -2.4}deg) scale(${1.03})`,
        filter: `blur(${(1 - q) * 7}px)`,
        opacity: 1,
        boxShadow: `${(1 - q) * 120 + 20}px 24px 110px rgba(0,0,0,.8)`,
      };
    case "splitdiag": {
      const edge = q * 135;
      return {
        ...base,
        clipPath: `polygon(0% 0%, ${edge}% 0%, ${edge - 38}% 100%, 0% 100%)`,
        filter: `blur(${(1 - q) * 6}px)`,
      };
    }
    case "maskbar": {
      const edge = q * 118;
      return {
        ...base,
        clipPath: `inset(0 ${100 - edge}% 0 0)`,
        transform: `scale(${1.04 - q * 0.04})`,
        filter: `blur(${(1 - q) * 8}px)`,
      };
    }
    case "punch":
      return {
        ...base,
        transform: `scale(${1 + (1 - q) * 0.42})`,
        filter: `blur(${(1 - q) * 26}px) saturate(${1 + (1 - q) * 0.5})`,
        opacity: Math.min(1, p * 3),
        flash: (1 - q) * 0.5,
      };
    case "paperflip":
      return {
        ...base,
        transform: `perspective(2000px) rotateY(${(1 - q) * 62}deg) rotateZ(${(1 - q) * -2}deg) scale(${1.02})`,
        filter: `brightness(${0.65 + q * 0.35}) blur(${(1 - q) * 4}px)`,
        boxShadow: `${(1 - q) * 90}px 0 120px rgba(0,0,0,.85)`,
      };
    case "rackfocus":
      return {
        ...base,
        transform: `scale(${1.08 - q * 0.04})`,
        filter: `blur(${(1 - q) * 30}px)`,
        opacity: Math.min(1, p * 1.8),
      };
    case "softfade":
    default:
      return {
        ...base,
        transform: `scale(${1.05 - q * 0.03})`,
        filter: `blur(${(1 - q) * 9}px)`,
        opacity: Math.min(1, p * 1.6),
      };
  }
};

/** transition ke waqt halki light streak — motion ko "mehsoos" karne ke liye */
export const transitionSweep = (e: number, strength = 0.35) => {
  const p = interpolate(e, [0, 0.45, 1], [0, 1, 0]);
  return {opacity: p * strength, x: -40 + 180 * e};
};

export const jitter = (lt: number, e: number, amp = 60) =>
  Math.sin(lt * 120) * (1 - e) * amp;
