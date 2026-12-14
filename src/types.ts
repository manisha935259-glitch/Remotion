export type Word = {w: string; t: number};

export type Key = {
  t?: number;
  cue?: string;
  x?: number;
  y?: number;
  s?: number;
  r?: number;
  o?: number;
  blur?: number;
  dim?: number;
  rx?: number;
};

export type Reveal = {
  from: "left" | "right" | "top" | "bottom" | "circle";
  t?: number;
  cue?: string;
  dur?: number;
};

export type Layer = {
  nativeWidth?: number;
  id: string;
  kind: "image" | "video" | "text";
  src?: string;
  text?: string;
  w?: number;
  h?: number;
  fit?: "cover" | "contain";
  focus?: [number, number, number, number];
  label?: string;
  shadow?: boolean;
  border?: boolean;
  reveal?: Reveal;
  keys: Key[];
};

export type Spot = {
  t?: number;
  cue?: string;
  dur: number;
  region: [number, number, number, number];
  label?: string;
};

export type Cam = {t: number; x: number; y: number; z: number; ry?: number};

export type HudItem =
  | {
      kind: "counter";
      t?: number;
      cue?: string;
      dur: number;
      hold?: number;
      from: number;
      to: number;
      label: string;
      unit?: string;
    }
  | {
      kind: "timeline";
      t?: number;
      cue?: string;
      dur: number;
      hold?: number;
      from: number;
      to: number;
      marks: {y: number; label: string}[];
    };

export type Part = "all" | "dish" | "bus" | "rtg" | "boom" | "scan";

export type ModelKey = {
  t?: number;
  cue?: string;
  look?: Part;
  az?: number;
  el?: number;
  zoom?: number;
  px?: number;
  py?: number;
};

export type ModelLabel = {
  t?: number;
  cue?: string;
  dur: number;
  at: Part;
  text: string;
  dx?: number;
  dy?: number;
};

export type Shot = {
  nativeWidth?: number;
  id: string;
  kind?: "image" | "video";
  src?: string;
  t?: number;
  cue?: string;
  trans?: "slide" | "whip" | "zoom" | "iris" | "wipe" | "rack" | "flip" | "fade" | "blinds" | "glitch";
  move?: "push" | "pull" | "panL" | "panR" | "panU" | "panD" | "tilt" | "still";
  focus?: [number, number, number, number];
  fit?: "cover" | "contain";
  label?: string;
  leak?: boolean;
};

export type Beat = {
  scene: "LAYERS" | "MODEL" | "DIAGRAM" | "SHOTS";
  start: number;
  end: number;
  text: string;
  words?: Word[];
  audio?: string;
  tag?: string;
  bg?: string;
  layers?: Layer[];
  shots?: Shot[];
  spots?: Spot[];
  hud?: HudItem[];
  cam?: Cam[];
  model?: ModelKey[];
  labels?: ModelLabel[];
  diagram?: Record<string, any>;
  cues?: Record<string, number>;
};

export type Props = {beats: Beat[]; music?: string};
