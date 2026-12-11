import React from "react";
import {AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {clamp, LayersScene, Letterbox, LEAD, Music, OVERLAP, SceneShell} from "./engine";
import {Captions} from "./captions";
import {StyleProvider, pickStyle} from "./stylepack";
import {ChapterCard, ChapterProgress, EndCard, SceneFlash, TitleCard} from "./cards";
import {cardText} from "./textpolicy";
import {StatOverlay} from "./compose";
import {ModelScene} from "./ModelView";
import {DiagramScene} from "./Diagrams";
import {ShotsScene} from "./Shots";
import {PlanetScene} from "./Planet3D";
import type {Beat, Props} from "./types";

const TITLE_SEC = 3.8;
const CHAPTER_SEC = 2.7;
const END_SEC = 5.0;

const DEFAULT_TITLE = {
  title: "Voyager 1",
  sub: "Ek chitthi, andhere mein",
  kicker: "1977 — aaj tak",
};

const DEFAULT_END_LINES = ["1977 · launch", "1979 · Jupiter", "1980 · Saturn", "1990 · Pale Blue Dot", "2012 · interstellar"];

const FadeText: React.FC<{dur: number; from: number; mult?: number; children: React.ReactNode}> = ({
  dur,
  from,
  mult = 1,
  children,
}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const b = Math.max(from + 20, dur - OVERLAP * fps);
  const o = interpolate(f, [from, from + 8, b - 8, b], [0, 1, 1, 0], clamp) * mult;
  if (o <= 0.001) return null;
  return <AbsoluteFill style={{opacity: o}}>{children}</AbsoluteFill>;
};

const Body: React.FC<{beat: Beat}> = ({beat}) => {
  if (beat.scene === "MODEL") return <ModelScene beat={beat} />;
  if (beat.scene === "DIAGRAM" && beat.diagram?.kind === "planet3d") return <PlanetScene beat={beat} />;
  if (beat.scene === "DIAGRAM") return <DiagramScene beat={beat} />;
  if (beat.scene === "SHOTS") return <ShotsScene beat={beat} />;
  return <LayersScene beat={beat} />;
};

export const DocumentaryVideo: React.FC<Props> = ({beats, music, title, end}) => {
  const {fps, durationInFrames} = useVideoConfig();
  const frame = useCurrentFrame();
  // shuru aur aakhir me black se dissolve — jab video loop ho to bhi clean lage
  const intro = interpolate(frame, [0, 16], [0, 1], clamp);
  const outro = interpolate(frame, [durationInFrames - 26, durationInFrames - 1], [1, 0], clamp);

  const totalSec = beats.length ? Math.max(...beats.map((b) => b.end)) : durationInFrames / fps;
  const titleFrames = Math.round(TITLE_SEC * fps);
  const endFrames = Math.min(Math.round(END_SEC * fps), Math.max(30, durationInFrames - 30));
  const chapterFrames = Math.round(CHAPTER_SEC * fps);
  // poore video ka look ek hi seed se — palette + caption style consistent rehte hain
  const pack = pickStyle(title?.title || beats[0]?.tag || "space", (title as any)?.captionStyle || "");
  const endFrom = Math.max(0, durationInFrames - endFrames);
  // title/end card ke andar koi purana text na dikhe — warna layered/AI-made lagta hai
  const chrome =
    interpolate(frame, [titleFrames - 12, titleFrames + 2], [0, 1], clamp) *
    interpolate(frame, [endFrom - 4, endFrom + 10], [1, 0], clamp);

  return (
    <StyleProvider palette={pack.palette}>
    <AbsoluteFill style={{background: "#000"}}>
      <AbsoluteFill style={{opacity: intro * outro}}>
        {music && <Music src={music} beats={beats} />}

        {beats.map((b, i) => {
          const from = Math.round(b.start * fps);
          const dur = Math.max(30, Math.round((b.end - b.start) * fps));
          const fLocal = frame - from;
          // chapter card jab tak upar hai tab tak caption/lower-third band
          const cardMask = b.chapter
            ? interpolate(fLocal, [chapterFrames - 4, chapterFrames + 8], [0, 1], clamp)
            : 1;
          return (
            <Sequence key={i} from={from} durationInFrames={dur}>
              <SceneShell dur={dur}>
                <Body beat={b} />
              </SceneShell>

              {b.chapter && (
                <AbsoluteFill style={{opacity: 1 - cardMask, background: "rgba(2,3,8,.72)"}} />
              )}

              {/* chapter card: scene ke upar, pehle ~2.7 second */}
              {b.chapter && (
                <Sequence from={0} durationInFrames={Math.min(chapterFrames, dur)} layout="none">
                  <ChapterCard n={b.chapter.n} title={cardText(b.chapter.title ?? b.tag ?? "")} dur={Math.min(chapterFrames, dur)} />
                </Sequence>
              )}
              {b.chapter && (
                <Sequence from={0} durationInFrames={7} layout="none">
                  <SceneFlash />
                </Sequence>
              )}

              {/* lower-third (beat tag) jaan-boojh kar hata diya — screen par
                  caption ke alawa sirf naam/doori/saal dikhte hain */}
              <FadeText dur={dur} from={4} mult={chrome * cardMask}>
                <StatOverlay text={b.text} lt={(frame - from) / fps} />
              </FadeText>
              <FadeText dur={dur} from={Math.round(LEAD * fps)} mult={chrome * cardMask}>
                <Captions beat={b} style={pack.caption} pal={pack.palette} />
              </FadeText>
              {b.audio && (
                <Sequence from={Math.round(LEAD * fps)} layout="none">
                  <Audio src={staticFile(b.audio)} />
                </Sequence>
              )}
            </Sequence>
          );
        })}

        {/* title/end card ke peeche scene ko dim + blur karo — warna shot label/photo edge
            card ke upar se jhaankte hain aur "layered" lagta hai */}
        <AbsoluteFill style={{
          opacity: 1 - chrome,
          background: "rgba(2,3,8,.82)",
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
        }} />

        <AbsoluteFill style={{opacity: chrome}}>
          <ChapterProgress beats={beats} total={totalSec} />
        </AbsoluteFill>

        {beats.length > 0 && (
          <Sequence from={0} durationInFrames={titleFrames} layout="none">
            <TitleCard
              title={title?.title ?? DEFAULT_TITLE.title}
              sub={title?.sub ?? DEFAULT_TITLE.sub}
              kicker={title?.kicker ?? DEFAULT_TITLE.kicker}
              dur={titleFrames}
            />
          </Sequence>
        )}

        {beats.length > 0 && (
          <Sequence from={Math.max(0, durationInFrames - endFrames)} durationInFrames={endFrames} layout="none">
            <EndCard
              title={end?.title ?? DEFAULT_TITLE.title}
              lines={end?.lines ?? DEFAULT_END_LINES}
              dur={endFrames}
            />
          </Sequence>
        )}
      </AbsoluteFill>
      <Letterbox />
    </AbsoluteFill>
    </StyleProvider>
  );
};
