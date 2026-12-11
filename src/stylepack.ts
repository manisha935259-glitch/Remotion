/**
 * Style pack — ek hi jagah se poore video ka "look" decide hota hai.
 *
 * `seed` (topic ka hash) se palette + caption style chunte hain, isliye har naya topic
 * naya look leta hai par ek hi video ke andar sab consistent rehta hai.
 * (Template library aage badhegi: `styles/*.json`.)
 */

export type Palette = {
  name: string;
  accent: string;
  accent2: string;
  paper: string;
  muted: string;
  ink: string;
  /** grade ke do tone split ke liye */
  shadow: string;
  light: string;
};

export const PALETTES: Palette[] = [
  {
    name: "signal",
    accent: "#ffd400",
    accent2: "#ffb347",
    paper: "#ffffff",
    muted: "#cfd8ea",
    ink: "#04060c",
    shadow: "#0a2a3d",
    light: "#ffb85c",
  },
  {
    name: "ice",
    accent: "#7fd4ff",
    accent2: "#4f8dff",
    paper: "#eef8ff",
    muted: "#a9c6dd",
    ink: "#04070f",
    shadow: "#062033",
    light: "#8fd0ff",
  },
  {
    name: "ember",
    accent: "#ff8a3d",
    accent2: "#ffcf6b",
    paper: "#fff6ef",
    muted: "#e3c4b0",
    ink: "#0b0604",
    shadow: "#2a1105",
    light: "#ff9f5a",
  },
  {
    name: "mint",
    accent: "#8ef0c0",
    accent2: "#5ce0ff",
    paper: "#f1fff8",
    muted: "#b6d9cd",
    ink: "#03100c",
    shadow: "#04261d",
    light: "#9ff0cf",
  },
];

export const CAPTION_STYLES = ["karaoke", "pop", "tape", "sweep", "stack"] as const;
export type CaptionStyle = (typeof CAPTION_STYLES)[number];

/** deterministic hash — ek topic ka look hamesha same rehta hai */
export const hash = (s: string): number => {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000003;
  return h;
};

export type StylePack = {
  seed: number;
  palette: Palette;
  caption: CaptionStyle;
};

export const pickStyle = (seedText: string, force = ""): StylePack => {
  const seed = hash(seedText || "space");
  const palette = PALETTES[seed % PALETTES.length];
  const caption = (CAPTION_STYLES[Math.floor(seed / 7) % CAPTION_STYLES.length] as CaptionStyle);
  return {
    seed,
    palette,
    caption: (force as CaptionStyle) || caption,
  };
};

/** ---- palette context: poore video me ek hi accent ---- */
import React from "react";

const Ctx = React.createContext<Palette>(PALETTES[0]);

export const StyleProvider: React.FC<{palette: Palette; children: React.ReactNode}> = ({palette, children}) =>
  React.createElement(Ctx.Provider, {value: palette}, children);

export const usePal = (): Palette => React.useContext(Ctx);

/** beat/shot ke liye deterministic index */
export const pickIndex = (seed: number, key: string, len: number): number =>
  len > 0 ? (seed + hash(key)) % len : 0;
