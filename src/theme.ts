/**
 * Ek hi jagah se typography, colour aur framing — poora video consistent lagta hai.
 *
 * Fonts: render Linux (GitHub Actions) par hota hai jahan "Helvetica Neue" nahi hota,
 * isliye stack me Liberation Sans / DejaVu daale gaye hain — dono metric-wise Helvetica
 * aur Arial ke qareeb hain, to text kahin bhi same width leta hai.
 */

export const FONT = '"Helvetica Neue", Helvetica, "Liberation Sans", Arial, sans-serif';
export const MONO = 'Menlo, Consolas, "DejaVu Sans Mono", monospace';

export const GOLD = "#ffd400";
export const GOLD_SOFT = "#ffb347";
export const INK = "#04060c";
export const PAPER = "#ffffff";
export const MUTED = "#cfd8ea";

/** 1920x1080 par 2.35:1 letterbox bar ki height */
export const LETTERBOX = 69;

/** text kabhi in kinaron ko cross nahi karega */
export const SAFE_L = 130;
export const SAFE_R = 130;
export const SAFE_T = 118;
export const SAFE_B = 118;

export const TYPE = {
  /** scene ka chhota uppercase tag (lower third) */
  tag: 30,
  /** captions — 1080p par 46-52 comfortable hai */
  caption: 48,
  /** HUD label */
  kicker: 25,
  /** media ke neeche chhota label */
  label: 26,
  /** HUD counter ka bada number */
  number: 82,
  unit: 30,
};

/** letter spacing: uppercase text ko saans lene do */
export const TRACK = {
  tag: 6,
  caption: 0,
  label: 5,
  kicker: 6,
};
