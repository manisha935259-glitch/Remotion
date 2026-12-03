import React from "react";
import {AbsoluteFill} from "remotion";
import {Backdrop, BgPlate, CameraRig, Grade, LayerView, Spotlight} from "../engine";
import type {Beat} from "../types";

export const LayersScene: React.FC<{beat: Beat}> = ({beat}) => {
  const layers = beat.layers ?? [];
  return (
    <AbsoluteFill>
      {beat.bg ? <BgPlate src={beat.bg} /> : <Backdrop />}
      <CameraRig cam={beat.cam}>
        {layers.map((l) => (
          <LayerView key={l.id} layer={l} />
        ))}
        <Grade />
        <Spotlight spots={beat.spots} />
      </CameraRig>
    </AbsoluteFill>
  );
};
