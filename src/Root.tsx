import React from "react";
import {Composition} from "remotion";
import {DocumentaryVideo, Props} from "./DocumentaryVideo";
import data from "../input_props.json";

const FPS = 30;

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Documentary"
    component={DocumentaryVideo}
    width={1920}
    height={1080}
    fps={FPS}
    durationInFrames={FPS * 16}
    defaultProps={data as Props}
    calculateMetadata={({props}) => {
      const end = Math.max(...(props as Props).beats.map((b) => b.end));
      return {durationInFrames: Math.ceil(end * FPS)};
    }}
  />
);
