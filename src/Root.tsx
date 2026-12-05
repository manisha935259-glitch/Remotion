import React from "react";
import {Composition} from "remotion";
import {DocumentaryVideo} from "./DocumentaryVideo";
import {TestVideo} from "./TestVideo";
import {Calib} from "./ModelView";
import type {Props} from "./types";
import data from "../input_props.json";

const FPS = 30;

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Test" component={TestVideo} width={1920} height={1080} fps={FPS} durationInFrames={150} />
    <Composition id="Calib" component={Calib} width={1920} height={1080} fps={FPS} durationInFrames={6} />
    <Composition
      id="Documentary"
      component={DocumentaryVideo}
      width={1920}
      height={1080}
      fps={FPS}
      durationInFrames={FPS * 10}
      defaultProps={data as unknown as Props}
      calculateMetadata={({props}) => {
        const end = Math.max(...props.beats.map((b) => b.end));
        return {durationInFrames: Math.ceil(end * FPS) + 15};
      }}
    />
  </>
);
