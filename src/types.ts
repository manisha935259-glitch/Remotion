export type Word = {w: string; t: number};

export type Key = {
  t?: number;
  cue?: string;
  x?: number;      // layer centre, px (1920x1080 canvas)
  y?: number;
  s?: number;      // scale
  r?: number;      // rotation, degrees
  o?: number;      // opacity 0-1
  blur?: number;   // px
  dim?: number;    // 0 normal, 1 dark
  rx?: number;     // rotateY degrees (3D tilt)
};

export type Reveal = {
  from: "left" | "right" | "top" | "bottom" | "circle";
  t?: number;
  cue?: string;
  dur?: number;
};

export type Layer = {
  id: string;
  kind: "image" | "video" | "text";
  src?: string;
  text?: string;
  w?: number;           // layer width px
  h?: number;           // layer height px
  fit?: "cover" | "contain";
  focus?: [number, number, number, number]; // 0-1 region to magnify inside the image
  label?: string;       // small caption under the layer
  shadow?: boolean;
  border?: boolean;
  reveal?: Reveal;      // mask wipe in
  keys: Key[];
};

export type Spot = {
  t?: number;
  cue?: string;
  dur: number;
  region: [number, number, number, number]; // 0-1 x,y,w,h
  label?: string;
};

export type Cam = {t: number; x: number; y: number; z: number; ry?: number};

export type Beat = {
  scene: "LAYERS" | "BH3D" | "SPACETIME" | "STAR" | "SPAGHETTI" | "HORIZON";
  start: number;
  end: number;
  text: string;
  words?: Word[];
  audio?: string;
  tag?: string;
  bg?: string;        // background image for LAYERS scene
  layers?: Layer[];
  spots?: Spot[];
  cam?: Cam[];
  cues?: Record<string, number>; // named cue times for 3D scenes
};

export type Props = {beats: Beat[]; music?: string};
