import React from "react";
import {AbsoluteFill} from "remotion";
import {Backdrop, BgPlate, CameraRig, Grade, LayerView, Spotlight, useSec} from "../engine";
import type {Beat} from "../types";

/*
  Layer id rules:
    "back..."  -> background plane, slow drift
    "cut..."   -> subject cutout (transparent PNG), fast opposite drift + glow behind it
    anything else (text, labels) -> no parallax
*/
export const CutoutScene: React.FC<{beat: Beat}> = ({beat}) => {
  const t = useSec();
  const layers = beat.layers ?? [];

  const plane = (id: string) => {
    if (id.startsWith("back")) {
      return {tx: -t * 7, ty: -t * 2, sc: 1 + t * 0.012};
    }
    if (id.startsWith("cut")) {
      return {tx: t * 16, ty: t * 3, sc: 1 + t * 0.02};
    }
    return {tx: 0, ty: 0, sc: 1};
  };

  const cutLayers = layers.filter((l) => l.id.startsWith("cut"));
  const glowStart = cutLayers.length
    ? Math.min(...cutLayers.map((l) => l.keys.find((k) => typeof k.o === "number" && k.o > 0.5)?.t ?? 0))
    : 0;
  const glow = Math.min(1, Math.max(0, (t - glowStart) / 1.2));

  return (
    <AbsoluteFill>
      {beat.bg ? <BgPlate src={beat.bg} /> : <Backdrop />}
      <CameraRig cam={beat.cam}>
        <AbsoluteFill
          style={{
            opacity: 0.55 * glow,
            background: "radial-gradient(ellipse 38% 55% at 50% 52%, rgba(255,170,80,.55), rgba(255,120,30,0) 70%)",
          }}
        />
        {layers.map((l) => {
          const p = plane(l.id);
          return (
            <div
              key={l.id}
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: 1920,
                height: 1080,
                transform: `translate(${p.tx}px, ${p.ty}px) scale(${p.sc})`,
                transformOrigin: "960px 540px",
              }}
            >
              <LayerView layer={l} />
            </div>
          );
        })}
        <Grade />
        <Spotlight spots={beat.spots} />
      </CameraRig>
    </AbsoluteFill>
  );
};
