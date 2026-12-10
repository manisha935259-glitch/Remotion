import React from "react";
import {AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from "remotion";
import {FONT, GOLD, INK} from "./theme";

export const TestVideo: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - 10, fps, config: {damping: 14}});
  const line = interpolate(f, [20, 60], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.45, 0, 0.15, 1),
  });
  return (
    <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 45%, #101a30 0%, ${INK} 75%)`,
      alignItems: "center", justifyContent: "center"}}>
      <div style={{height: 3, width: 520 * line, background: GOLD, marginBottom: 24}} />
      <div style={{fontFamily: FONT, fontWeight: 700, fontSize: 110,
        letterSpacing: 10, color: "#fff", opacity: s, transform: `translateY(${(1 - s) * 40}px)`}}>
        VOYAGER 1
      </div>
    </AbsoluteFill>
  );
};
