// QC stills: video ke important frames ko images me nikaalta hai (title, chapter cards,
// overlay shots, end card). Sandbox/git se dekhne ke liye — render par koi asar nahi.
// Chalane ke liye render_props.json chahiye (plan.py banata hai).
import fs from "node:fs";
import path from "node:path";
import {bundle} from "@remotion/bundler";
import {openBrowser, renderStill, selectComposition} from "@remotion/renderer";

const FPS = 30;
const SCALE = Number(process.env.STILL_SCALE || 0.5);
const OUT = process.env.STILL_DIR || "qc";

const props = JSON.parse(fs.readFileSync("render_props.json", "utf8"));
const beats = props.beats || [];
const maxEnd = beats.length ? Math.max(...beats.map((b) => b.end)) : 0;

const picks = [];
const add = (name, frame) => picks.push({name, frame: Math.max(0, Math.round(frame))});

// explicit frames env se override: STILL_FRAMES="120:title,900:jupiter"
for (const pair of (process.env.STILL_FRAMES || "").split(",")) {
  const [f, n] = pair.split(":");
  if (f && n) add(n.trim(), Number(f));
}

if (picks.length === 0) {
  add("01_title_in", 24);
  add("02_title_full", 3.2 * FPS);
  beats.forEach((b, i) => {
    const start = b.start * FPS;
    const len = b.end - b.start;
    if (b.chapter) add(`ch${String(b.chapter.n).padStart(2, "0")}_card`, start + 20);
    // overlay / lens ke exact moment (t director se resolved aata hai)
    (b.shots || []).forEach((s) => {
      (s.overlays || []).forEach((o, k) => {
        add(`ov_b${i + 1}_${s.id}_${k + 1}`, start + ((o.t ?? 0) + 0.9) * FPS);
      });
    });
    ((b.diagram && b.diagram.lens) || []).forEach((l, k) => {
      add(`lens_b${i + 1}_${k + 1}`, start + ((l.t ?? 0) + 1.2) * FPS);
    });
    (b.spots || []).forEach((sp, k) => {
      add(`spot_b${i + 1}_${k + 1}`, start + ((sp.t ?? 0) + 0.9) * FPS);
    });
    // transition ke frames (motion check) — har shot ke shuru ke 4 aur 9 frame baad
    (b.shots || []).slice(0, 2).forEach((s2, k) => {
      const st = (s2.t ?? 0) * FPS;
      add(`tr_b${i + 1}_${k + 1}_a`, start + st + 4);
      add(`tr_b${i + 1}_${k + 1}_b`, start + st + 10);
    });
    // beat ke beech ka ek general frame (scene quality check)
    if (i % 3 === 0) add(`mid_b${i + 1}`, start + len * 0.55 * FPS);
  });
  add("end_card", maxEnd * FPS - 2.2 * FPS);
}

const serveUrl = await bundle({entryPoint: path.resolve("src/index.ts")});
const composition = await selectComposition({serveUrl, id: "Documentary", inputProps: props});
const browser = await openBrowser("chrome");
fs.mkdirSync(OUT, {recursive: true});

for (const p of picks) {
  const out = path.join(OUT, `${p.name}.jpg`);
  await renderStill({
    serveUrl,
    composition,
    output: out,
    frame: p.frame,
    scale: SCALE,
    inputProps: props,
    imageFormat: "jpeg",
    jpegQuality: 82,
    puppeteerInstance: browser,
    overwrite: true,
    logLevel: "error",
  });
  console.log(`qc ${p.name} frame=${p.frame} -> ${out}`);
}

await browser.close({silent: true});
console.log(`qc done: ${picks.length} stills`);
