import React from "react";
import {Composition} from "remotion";
import {TestVideo} from "./TestVideo";

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Test"
    component={TestVideo}
    width={1920}
    height={1080}
    fps={30}
    durationInFrames={150}
  />
);
