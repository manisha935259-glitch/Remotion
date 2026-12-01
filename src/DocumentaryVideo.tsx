import React, { useEffect, useRef } from 'react';
import {
  AbsoluteFill,
  Sequence,
  OffthreadVideo,
  Img,
  Audio,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
  Easing,
} from 'remotion';
import { noise2D } from '@remotion/noise';
import rough from 'roughjs';

export interface SceneItem {
  id: string;
  mode: 'STOCK_VIDEO' | 'PARALLAX_PHOTO' | 'EXPLAINER_GRAPH' | 'NEWSPAPER_PROOF';
  badge: string;
  headline: string;
  keyword: string;
  diagramLabels: string[];
  articleText: string;
  highlightPhrase: string;
  audioFile: string;
  mediaFile: string;
  fromFrame: number;
  durationInFrames: number;
  triggerFrame: number;
  highlightStartFrame: number;
  highlightEndFrame: number;
}

export interface DocumentaryProps {
  totalFrames: number;
  scenes: SceneItem[];
}

// 1. Organic 3D Camera Motion + Soft Ambient Vignette + Film Grain
const StudioCameraRig: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const x = noise2D('camX', frame * 0.018, 0) * 9;
  const y = noise2D('camY', 0, frame * 0.018) * 9;
  const rotZ = noise2D('camRot', frame * 0.015, 1) * 0.35;

  return (
    <AbsoluteFill style={{ backgroundColor: '#02040A', overflow: 'hidden' }}>
      <div
        style={{
          width: '100%',
          height: '100%',
          transform: `translate3d(${x}px, ${y}px, 0) rotate(${rotZ}deg) scale(1.05)`,
        }}
      >
        {children}
      </div>
      {/* Soft Multi-Stop Vignette (No Hard Shadow Edge) */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse at center, rgba(2,4,10,0) 40%, rgba(2,4,10,0.55) 78%, rgba(0,0,0,0.92) 100%)',
        }}
      />
    </AbsoluteFill>
  );
};

// 2. Smooth Cross-Dissolve Transition Wrapper
const SceneDissolve: React.FC<{ duration: number; children: React.ReactNode }> = ({
  duration,
  children,
}) => {
  const frame = useCurrentFrame();
  const fadeIn = Math.min(1, frame / 15);
  const fadeOut = Math.min(1, (duration - frame) / 15);
  const opacity = Math.min(fadeIn, fadeOut);

  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
};

// 3. STOCK VIDEO + Voice-Synced Keyword Pop
const StockVideoScene: React.FC<{ scene: SceneItem }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const zoom = interpolate(frame, [0, scene.durationInFrames], [1.0, 1.16], {
    easing: Easing.inOut(Easing.ease),
  });
  const titleIn = spring({ frame: frame - 6, fps, config: { damping: 16, stiffness: 90 } });
  const keywordIn = spring({
    frame: frame - scene.triggerFrame,
    fps,
    config: { damping: 14, stiffness: 120 },
  });

  return (
    <AbsoluteFill>
      {scene.mediaFile && (
        <OffthreadVideo
          src={staticFile(scene.mediaFile)}
          muted
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: `scale(${zoom})`,
            filter: 'contrast(1.18) brightness(0.62)',
          }}
        />
      )}
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          padding: '0 120px',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            backgroundColor: 'rgba(220, 38, 38, 0.9)',
            color: '#FFF',
            padding: '8px 24px',
            borderRadius: 6,
            fontFamily: 'sans-serif',
            fontWeight: 800,
            fontSize: 22,
            letterSpacing: 4,
            marginBottom: 22,
            opacity: titleIn,
            boxShadow: '0 10px 40px rgba(220, 38, 38, 0.45)',
          }}
        >
          {scene.badge}
        </div>
        <h1
          style={{
            color: '#F8FAFC',
            fontFamily: 'sans-serif',
            fontWeight: 900,
            fontSize: 86,
            margin: 0,
            lineHeight: 1.08,
            textShadow: '0 12px 45px rgba(0,0,0,0.95)',
            opacity: titleIn,
            transform: `translateY(${(1 - titleIn) * 30}px)`,
          }}
        >
          {scene.headline}
        </h1>
        {scene.keyword && frame >= scene.triggerFrame && (
          <div
            style={{
              marginTop: 32,
              backgroundColor: '#FACC15',
              color: '#09090B',
              padding: '10px 32px',
              borderRadius: 8,
              fontFamily: 'sans-serif',
              fontWeight: 900,
              fontSize: 36,
              letterSpacing: 3,
              transform: `scale(${0.85 + keywordIn * 0.15})`,
              opacity: keywordIn,
              boxShadow: '0 15px 50px rgba(250, 204, 21, 0.4)',
            }}
          >
            {scene.keyword}
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
// 4. 2.5D PARALLAX PHOTO + 3D Camera Tilt + Soft Ambient Shadow
const ParallaxPhotoScene: React.FC<{ scene: SceneItem }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const bgZoom = interpolate(frame, [0, scene.durationInFrames], [1.22, 1.05]);
  const fgZoom = interpolate(frame, [0, scene.durationInFrames], [0.94, 1.1]);
  const tiltY = interpolate(frame, [0, scene.durationInFrames], [-6, 6]);
  const keywordPop = spring({
    frame: frame - scene.triggerFrame,
    fps,
    config: { damping: 14 },
  });

  return (
    <AbsoluteFill style={{ perspective: 1400 }}>
      {scene.mediaFile && (
        <Img
          src={staticFile(scene.mediaFile)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            filter: 'blur(18px) brightness(0.32)',
            transform: `scale(${bgZoom})`,
          }}
        />
      )}
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
        <div
          style={{
            width: 880,
            height: 495,
            borderRadius: 24,
            overflow: 'hidden',
            border: '3px solid rgba(250, 204, 21, 0.75)',
            boxShadow:
              '0 25px 60px rgba(0,0,0,0.75), 0 50px 120px rgba(0,0,0,0.9), 0 0 80px rgba(250, 204, 21, 0.15)',
            transform: `rotateY(${tiltY}deg) scale(${fgZoom})`,
          }}
        >
          {scene.mediaFile && (
            <Img
              src={staticFile(scene.mediaFile)}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          )}
        </div>
        <h2
          style={{
            marginTop: 34,
            color: '#F8FAFC',
            fontFamily: 'sans-serif',
            fontSize: 50,
            fontWeight: 900,
            textShadow: '0 8px 30px rgba(0,0,0,0.95)',
          }}
        >
          {scene.headline}
        </h2>
        {scene.keyword && frame >= scene.triggerFrame && (
          <div
            style={{
              marginTop: 14,
              color: '#FACC15',
              fontFamily: 'sans-serif',
              fontSize: 32,
              fontWeight: 800,
              letterSpacing: 4,
              opacity: keywordPop,
            }}
          >
            {scene.keyword}
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// 5. VOX GRID + LIVE HAND-DRAWN DIAGRAM (Rough.js)
const ExplainerGraphScene: React.FC<{ scene: SceneItem }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const labels = scene.diagramLabels || ['Step 1', 'Step 2', 'Step 3'];
  const progress = Math.min(1, frame / 55);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const rc = rough.svg(svg);

    for (let i = 0; i < 3; i++) {
      const x = 210 + i * 580;
      if (progress > i * 0.25) {
        svg.appendChild(
          rc.rectangle(x, 420, 340, 180, {
            stroke: i === 2 ? '#EF4444' : '#FACC15',
            strokeWidth: 4,
            roughness: 1.7,
            fill: i === 2 ? 'rgba(239,68,68,0.16)' : 'rgba(250,204,21,0.1)',
            fillStyle: 'hachure',
          })
        );
      }
      if (i < 2 && progress > (i + 1) * 0.35) {
        svg.appendChild(rc.line(x + 355, 510, x + 560, 510, { stroke: '#38BDF8', strokeWidth: 5 }));
        svg.appendChild(rc.line(x + 540, 490, x + 560, 510, { stroke: '#38BDF8', strokeWidth: 5 }));
        svg.appendChild(rc.line(x + 540, 530, x + 560, 510, { stroke: '#38BDF8', strokeWidth: 5 }));
      }
    }
  }, [progress]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#090D16',
        backgroundImage:
          'linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)',
        backgroundSize: '50px 50px',
      }}
    >
      <h2
        style={{
          position: 'absolute',
          top: 130,
          width: '100%',
          textAlign: 'center',
          color: '#F8FAFC',
          fontFamily: 'sans-serif',
          fontSize: 56,
          fontWeight: 900,
          letterSpacing: 2,
        }}
      >
        {scene.headline}
      </h2>
      <svg ref={svgRef} width={1920} height={1080} style={{ position: 'absolute' }} />
      {labels.map((labelText, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: 210 + i * 580,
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
            opacity: Math.min(1, Math.max(0, (frame - (12 + i * 14)) / 12)),
          }}
        >
          {labels[i]}
        </div>
      ))}
    </AbsoluteFill>
  );
};

// 6. NEWSPAPER PROOF + EXACT VOICE-SYNCED YELLOW HIGHLIGHTER
const NewspaperProofScene: React.FC<{ scene: SceneItem }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const zoom = interpolate(frame, [0, scene.durationInFrames], [0.96, 1.12], {
    easing: Easing.inOut(Easing.ease),
  });

  const span = Math.max(1, scene.highlightEndFrame - scene.highlightStartFrame);
  const markerWidth = Math.min(100, Math.max(0, ((frame - scene.highlightStartFrame) / span) * 100));

  const text = scene.articleText || '';
  const target = scene.highlightPhrase || '';
  const parts = target && text.includes(target) ? text.split(target) : [text, ''];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0C0A09',
        justifyContent: 'center',
        alignItems: 'center',
        perspective: 1300,
      }}
    >
      <div
        style={{
          width: 1200,
          backgroundColor: '#F5F5F4',
          color: '#1C1917',
          padding: '68px 76px',
          borderRadius: 10,
          boxShadow: '0 30px 90px rgba(0,0,0,0.8), 0 60px 140px rgba(0,0,0,0.95)',
          transform: `rotateX(8deg) rotateZ(-2deg) scale(${zoom})`,
          fontFamily: 'Georgia, serif',
        }}
      >
        <div
          style={{
            borderBottom: '4px solid #1C1917',
            paddingBottom: 16,
            marginBottom: 30,
            fontSize: 24,
            fontWeight: 900,
            letterSpacing: 2,
            fontFamily: 'sans-serif',
          }}
        >
          {scene.headline}
        </div>
        <p style={{ fontSize: 44, lineHeight: 1.55, margin: 0 }}>
          {parts}
          {target && (
            <span style={{ position: 'relative', display: 'inline-block', fontWeight: 700 }}>
              <span
                style={{
                  position: 'absolute',
                  left: -6,
                  top: '8%',
                  bottom: '5%',
                  width: `${markerWidth}%`,
                  backgroundColor: '#FACC15',
                  zIndex: 0,
                }}
              />
              <span style={{ position: 'relative', zIndex: 1 }}>{target}</span>
            </span>
          )}
          {parts}
        </p>
      </div>
    </AbsoluteFill>
  );
};

// 7. MASTER COMPOSITION (Voice + Interstellar BGM + SFX + No Captions)
export const DocumentaryVideo: React.FC<DocumentaryProps> = ({ scenes }) => {
  return (
    <StudioCameraRig>
      {/* Interstellar-Style Deep Space Background Music */}
      <Audio src={staticFile('bgm_space.mp3')} volume={0.32} />

      {scenes.map((scene) => (
        <Sequence
          key={scene.id}
          from={scene.fromFrame}
          durationInFrames={scene.durationInFrames}
        >
          {/* Scene Voiceover & Transition Whoosh SFX */}
          <Audio src={staticFile(scene.audioFile)} volume={1.0} />
          <Audio src={staticFile('sfx_whoosh.mp3')} volume={0.4} />

          <SceneDissolve duration={scene.durationInFrames}>
            {scene.mode === 'STOCK_VIDEO' && <StockVideoScene scene={scene} />}
            {scene.mode === 'PARALLAX_PHOTO' && <ParallaxPhotoScene scene={scene} />}
            {scene.mode === 'EXPLAINER_GRAPH' && <ExplainerGraphScene scene={scene} />}
            {scene.mode === 'NEWSPAPER_PROOF' && <NewspaperProofScene scene={scene} />}
          </SceneDissolve>
        </Sequence>
      ))}
    </StudioCameraRig>
  );
};
