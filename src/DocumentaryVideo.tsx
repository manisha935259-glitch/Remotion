import React, { useEffect, useRef } from 'react';
import {
  AbsoluteFill,
  Sequence,
  OffthreadVideo,
  Img,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
  Easing,
} from 'remotion';
import { noise2D } from '@remotion/noise';
import rough from 'roughjs';

export interface Beat {
  mode: 'STOCK_VIDEO' | 'PARALLAX_PHOTO' | 'EXPLAINER_GRAPH' | 'NEWSPAPER_PROOF';
  durationInFrames: number;
  badge: string;
  headline: string;
  caption: string;
  mediaFile?: string;
  labels?: string[];
  articleText?: string;
  highlightText?: string;
}

export interface DocumentaryProps {
  targetMinutes: number;
  beats: Beat[];
}

const ProCameraWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const x = noise2D('x', frame * 0.025, 0) * 7;
  const y = noise2D('y', 0, frame * 0.025) * 7;
  const rot = noise2D('r', frame * 0.02, 1) * 0.3;

  return (
    <AbsoluteFill style={{ backgroundColor: '#050505', overflow: 'hidden' }}>
      <div
        style={{
          width: '100%',
          height: '100%',
          transform: `translate3d(${x}px, ${y}px, 0) rotate(${rot}deg) scale(1.04)`,
        }}
      >
        {children}
      </div>
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          background: 'radial-gradient(circle, rgba(0,0,0,0) 50%, rgba(0,0,0,0.82) 100%)',
        }}
      />
    </AbsoluteFill>
  );
};

const StockVideoBeat: React.FC<{ beat: Beat }> = ({ beat }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const maskReveal = interpolate(frame, [0, 15], [50, 0], { extrapolateRight: 'clamp' });
  const zoom = interpolate(frame, [0, beat.durationInFrames], [1.0, 1.15]);
  const textPop = spring({ frame: frame - 8, fps, config: { damping: 14 } });
  const textScale = interpolate(textPop, [0, 1], [0.9, 1]);

  return (
    <AbsoluteFill style={{ clipPath: `inset(${maskReveal}% 0% ${maskReveal}% 0%)` }}>
      {beat.mediaFile && (
        <OffthreadVideo
          src={staticFile(beat.mediaFile)}
          muted
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: `scale(${zoom})`,
            filter: 'contrast(1.15) brightness(0.65)',
          }}
        />
      )}
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: 100 }}>
        <div
          style={{
            backgroundColor: '#DC2626',
            color: '#FFF',
            padding: '8px 22px',
            fontFamily: 'sans-serif',
            fontWeight: 900,
            fontSize: 22,
            letterSpacing: 4,
            marginBottom: 20,
            opacity: textPop,
          }}
        >
          {beat.badge}
        </div>
        <h1
          style={{
            color: '#FFF',
            fontFamily: 'sans-serif',
            fontWeight: 900,
            fontSize: 84,
            textAlign: 'center',
            margin: 0,
            textShadow: '0 10px 30px rgba(0,0,0,0.9)',
            transform: `scale(${textScale})`,
            opacity: textPop,
          }}
        >
          {beat.headline}
        </h1>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const ParallaxPhotoBeat: React.FC<{ beat: Beat }> = ({ beat }) => {
  const frame = useCurrentFrame();
  const bgZoom = interpolate(frame, [0, beat.durationInFrames], [1.2, 1.05]);
  const fgZoom = interpolate(frame, [0, beat.durationInFrames], [0.95, 1.12]);

  return (
    <AbsoluteFill>
      {beat.mediaFile && (
        <Img
          src={staticFile(beat.mediaFile)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            filter: 'blur(12px) brightness(0.4)',
            transform: `scale(${bgZoom})`,
          }}
        />
      )}
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
        <div
          style={{
            width: 820,
            height: 460,
            borderRadius: 24,
            overflow: 'hidden',
            border: '4px solid #FACC15',
            boxShadow: '0 30px 60px rgba(0,0,0,0.9)',
            transform: `scale(${fgZoom})`,
          }}
        >
          {beat.mediaFile && (
            <Img
              src={staticFile(beat.mediaFile)}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          )}
        </div>
        <h2
          style={{
            marginTop: 32,
            color: '#FACC15',
            fontFamily: 'sans-serif',
            fontSize: 52,
            fontWeight: 900,
            textShadow: '0 4px 20px #000',
          }}
        >
          {beat.headline}
        </h2>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
const ExplainerGraphBeat: React.FC<{ beat: Beat }> = ({ beat }) => {
  const frame = useCurrentFrame();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const labels = beat.labels || ['Step 1', 'Step 2', 'Step 3'];
  const boxes =;

  const progress = interpolate(frame, [0, 45], [0, 1], { extrapolateRight: 'clamp' });

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const rc = rough.svg(svg);

    boxes.forEach((x, i) => {
      if (progress > i * 0.25) {
        svg.appendChild(
          rc.rectangle(x, 420, 340, 180, {
            stroke: '#FACC15',
            strokeWidth: 4,
            roughness: 1.8,
            fill: 'rgba(250,204,21,0.12)',
            fillStyle: 'hachure',
          })
        );
      }
      if (i < 2 && progress > (i + 1) * 0.35) {
        svg.appendChild(rc.line(x + 355, 510, x + 535, 510, { stroke: '#38BDF8', strokeWidth: 5 }));
        svg.appendChild(rc.line(x + 515, 490, x + 535, 510, { stroke: '#38BDF8', strokeWidth: 5 }));
        svg.appendChild(rc.line(x + 515, 530, x + 535, 510, { stroke: '#38BDF8', strokeWidth: 5 }));
      }
    });
  }, [progress]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0F172A',
        backgroundImage:
          'linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)',
        backgroundSize: '48px 48px',
      }}
    >
      <h2
        style={{
          position: 'absolute',
          top: 120,
          width: '100%',
          textAlign: 'center',
          color: '#FFF',
          fontFamily: 'sans-serif',
          fontSize: 56,
          fontWeight: 900,
        }}
      >
        {beat.headline}
      </h2>
      <svg ref={svgRef} width={1920} height={1080} style={{ position: 'absolute' }} />
      {boxes.map((x, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: x,
            top: 420,
            width: 340,
            height: 180,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            color: '#FFF',
            fontFamily: 'sans-serif',
            fontSize: 30,
            fontWeight: 800,
            textAlign: 'center',
            padding: 20,
            opacity: interpolate(frame, [10 + i * 12, 22 + i * 12], [0, 1], { extrapolateRight: 'clamp' }),
          }}
        >
          {labels[i]}
        </div>
      ))}
    </AbsoluteFill>
  );
};

const NewspaperProofBeat: React.FC<{ beat: Beat }> = ({ beat }) => {
  const frame = useCurrentFrame();
  const zoom = interpolate(frame, [0, beat.durationInFrames], [0.95, 1.12]);
  const marker = interpolate(frame, [15, 55], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  const text = beat.articleText || '';
  const target = beat.highlightText || '';
  const parts = target && text.includes(target) ? text.split(target) : [text, ''];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#1C1917',
        justifyContent: 'center',
        alignItems: 'center',
        perspective: 1200,
      }}
    >
      <div
        style={{
          width: 1180,
          backgroundColor: '#F5F5F4',
          color: '#1C1917',
          padding: '64px 72px',
          borderRadius: 6,
          boxShadow: '0 40px 80px rgba(0,0,0,0.85)',
          transform: `rotateX(7deg) rotateZ(-2deg) scale(${zoom})`,
          fontFamily: 'Georgia, serif',
        }}
      >
        <div
          style={{
            borderBottom: '4px solid #1C1917',
            paddingBottom: 14,
            marginBottom: 28,
            fontSize: 24,
            fontWeight: 900,
            fontFamily: 'sans-serif',
          }}
        >
          {beat.headline}
        </div>
        <p style={{ fontSize: 42, lineHeight: 1.55, margin: 0 }}>
          {parts[0]}
          {target && (
            <span style={{ position: 'relative', display: 'inline-block', fontWeight: 700 }}>
              <span
                style={{
                  position: 'absolute',
                  left: -4,
                  top: '10%',
                  bottom: '6%',
                  width: `${marker}%`,
                  backgroundColor: '#FACC15',
                  zIndex: 0,
                }}
              />
              <span style={{ position: 'relative', zIndex: 1 }}>{target}</span>
            </span>
          )}
          {parts[1]}
        </p>
      </div>
    </AbsoluteFill>
  );
};

export const DocumentaryVideo: React.FC<DocumentaryProps> = ({ targetMinutes, beats }) => {
  const totalTargetFrames = Math.round(targetMinutes * 60 * 30);
  const timeline: { beat: Beat; from: number }[] = [];
  let cursor = 0;
  let idx = 0;

  while (cursor < totalTargetFrames) {
    const beat = beats[idx % beats.length];
    timeline.push({ beat, from: cursor });
    cursor += beat.durationInFrames;
    idx++;
  }

  return (
    <ProCameraWrapper>
      {timeline.map((item, i) => (
        <Sequence key={i} from={item.from} durationInFrames={item.beat.durationInFrames}>
          {item.beat.mode === 'STOCK_VIDEO' && <StockVideoBeat beat={item.beat} />}
          {item.beat.mode === 'PARALLAX_PHOTO' && <ParallaxPhotoBeat beat={item.beat} />}
          {item.beat.mode === 'EXPLAINER_GRAPH' && <ExplainerGraphBeat beat={item.beat} />}
          {item.beat.mode === 'NEWSPAPER_PROOF' && <NewspaperProofBeat beat={item.beat} />}
          <div
            style={{
              position: 'absolute',
              bottom: 65,
              width: '100%',
              display: 'flex',
              justifyContent: 'center',
              padding: '0 120px',
            }}
          >
            <div
              style={{
                backgroundColor: 'rgba(9,9,11,0.9)',
                color: '#FFF',
                fontFamily: 'sans-serif',
                fontSize: 34,
                fontWeight: 700,
                padding: '16px 34px',
                borderRadius: 12,
                borderLeft: '6px solid #FACC15',
              }}
            >
              {item.beat.caption}
            </div>
          </div>
        </Sequence>
      ))}
    </ProCameraWrapper>
  );
};
