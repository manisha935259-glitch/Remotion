import React from 'react';
import { Composition } from 'remotion';
import { DocumentaryVideo, DocumentaryProps } from './DocumentaryVideo';
import storyboardData from './storyboard.json';

export const RemotionRoot: React.FC = () => {
  const data = storyboardData as DocumentaryProps;
  const totalFrames = Math.max(90, data.totalFrames || 300);

  return (
    <Composition
      id="DocumentaryVideo"
      component={DocumentaryVideo}
      durationInFrames={totalFrames}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={data}
    />
  );
};
