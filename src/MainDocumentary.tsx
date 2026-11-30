import React from 'react';
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Universe3D } from './Universe3D';
import { VoxGraphics } from './VoxGraphics';
import studioData from '../public/studio_data.json';

export const MainDocumentary: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const totalDuration = studioData.durationInSeconds || 180;
  const chapters = studioData.chapters;
  const chapterLen = totalDuration / chapters.length;

  const chapterIndex = Math.min(chapters.length - 1, Math.floor(t / chapterLen));
  const currentChapter = chapters[chapterIndex];
  const chapterProgress = Math.min(1, Math.max(0, (t - chapterIndex * chapterLen) / chapterLen));

  const shakeX = Math.sin(frame * 0.04) * 3;
  const shakeY = Math.cos(frame * 0.03) * 3;

  return (
    <AbsoluteFill style={{ backgroundColor: '#020206', overflow: 'hidden' }}>
      {/* Track 1: Clear Hindi Narrator Voice */}
      <Audio src={staticFile('voice.mp3')} volume={1.0} />

      {/* Track 2: Hans Zimmer Style Ambient Score + Chapter Bass Drops */}
      <Audio src={staticFile('soundtrack.wav')} volume={0.35} />

      {/* 3D WebGL Scene Layer with Subtle Handheld Camera Motion */}
      <AbsoluteFill style={{ transform: `translate(${shakeX}px, ${shakeY}px) scale(1.02)` }}>
        <Universe3D chapter={currentChapter.id} progress={chapterProgress} />
      </AbsoluteFill>

      {/* Vox / Dhruv Rathee Motion Graphics, Charts & Sync Captions */}
      <VoxGraphics
        chapter={currentChapter.id}
        chapterTitle={currentChapter.title}
        chapterProgress={chapterProgress}
        timings={studioData.timings}
        totalDuration={totalDuration}
      />
    </AbsoluteFill>
  );
};
