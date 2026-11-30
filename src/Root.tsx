import React from 'react';
import { Composition } from 'remotion';
import { DocumentaryVideo, DocumentaryProps } from './DocumentaryVideo';

const sampleScript: DocumentaryProps = {
  targetMinutes: 0.35,
  beats: [
    {
      mode: 'STOCK_VIDEO',
      durationInFrames: 150,
      badge: 'CASE STUDY',
      headline: 'THE RISE OF AUTONOMOUS AI',
      caption: 'Duniya bhar mein AI ab sirf chat nahi, poori films bana raha hai.',
      mediaFile: 'stock1.mp4',
    },
    {
      mode: 'PARALLAX_PHOTO',
      durationInFrames: 150,
      badge: 'DEEP DIVE',
      headline: 'ZERO HUMAN EDITING',
      caption: 'Har frame, zoom aur mask ek algorithm ke zariye control hota hai.',
      mediaFile: 'photo1.jpg',
    },
    {
      mode: 'EXPLAINER_GRAPH',
      durationInFrames: 150,
      badge: 'DATA BREAKDOWN',
      headline: '15X FASTER PRODUCTION',
      caption: 'Purane editing software ke mukable cloud rendering 15 guna tez hai.',
      labels: ['Script & Voice', 'Cloud AI Engine', '4K Master Video'],
    },
    {
      mode: 'NEWSPAPER_PROOF',
      durationInFrames: 150,
      badge: 'VERIFIED REPORT',
      headline: 'GLOBAL TECH REVIEW — 2026',
      caption: 'Bade faceless channels ab isi automated workflow ka istemal kar rahe hain.',
      articleText:
        'Recent industry benchmarks reveal that automated documentary pipelines cut post-production costs by 92% while maintaining broadcast-grade motion graphics.',
      highlightText: 'cut post-production costs by 92%',
    },
  ],
};

export const RemotionRoot: React.FC = () => {
  const totalFrames = Math.round(sampleScript.targetMinutes * 60 * 30);

  return (
    <Composition
      id="DocumentaryVideo"
      component={DocumentaryVideo}
      durationInFrames={totalFrames}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={sampleScript}
    />
  );
};
