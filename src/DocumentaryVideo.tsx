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
  mode: 'STOCK_VIDEO' | 'PARALLAX_FOCUS' | 'SPACETIME_3D' | 'NEWSPAPER_SYNC';
  keyword: string;
  article: string;
  highlight: string;
  audioFile: string;
  mediaFile: string;
  fromFrame: number;
  durationInFrames: number;
  triggerFrame: number;
  hiStart: number;
  hiEnd: number;
}

export interface DocumentaryProps {
  totalFrames: number;
  scenes: SceneItem[];
}

// 1. Organic 3D Handheld Camera + Soft Edge Vignette
const CinemaCameraRig: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const x = noise2D('cx', frame * 0.022, 0) * 10;
  const y = noise2D('cy', 0, frame * 0.022) * 10;
  const rot = noise2D('cr', frame * 0.016, 1) * 0.4;

  return (
    <AbsoluteFill style={{ backgroundColor: '#020308', overflow: 'hidden' }}>
      <div
        style={{
          width: '100%',
          height: '100%',
          transform: `translate3d(${x}px, ${y}px, 0) rotate(${rot}deg) scale(1.06)`,
        }}
      >
        {children}
      </div>
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(0,0,0,0.6) 80%, rgba(0,0,0,0.95) 100%)',
        }}
      />
    </AbsoluteFill>
  );
};

// 2. Smooth Whip-Slide + Cross-Dissolve Transition
const DynamicTransition: React.FC<{ duration: number; children: React.ReactNode }> = ({
  duration,
  children,
}) => {
  const frame = useCurrentFrame();
  const enter = Math.min(1, frame / 12);
  const exit = Math.min(1, (duration - frame) / 12);
  const opacity = Math.min(enter, exit);
  const slideX = (1 - enter) * 40;

  return (
    <AbsoluteFill style={{ opacity, transform: `translateX(${slideX}px)` }}>
      {children}
    </AbsoluteFill>
  );
};

// 3. STOCK VIDEO + Dynamic Rack Focus Lens Blur + Voice-Synced Keyword
const StockVideoScene: React.FC<{ scene: SceneItem }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const zoom = interpolate(frame, [0, scene.durationInFrames], [1.02, 1.18], {
    easing: Easing.inOut(Easing.ease),
  });
  const pop = spring({
    frame: frame - scene.triggerFrame,
    fps,
    config: { damping: 14, stiffness: 120 },
  });

  // Rack Focus: Video blurs smoothly when keyword appears!
  const bgBlur = frame >= scene.triggerFrame ? pop * 12 : 0;
  const bgBrightness = frame >= scene.triggerFrame ? 0.78 - pop * 0.32 : 0.78;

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
            filter: `blur(${bgBlur}px) brightness(${bgBrightness}) contrast(1.15)`,
          }}
        />
      )}
      {scene.keyword && frame >= scene.triggerFrame && (
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
          <div
            style={{
              backgroundColor: '#FACC15',
              color: '#09090B',
              padding: '16px 46px',
              borderRadius: 10,
              fontFamily: 'sans-serif',
              fontWeight: 900,
              fontSize: 64,
              letterSpacing: 5,
              transform: `scale(${0.8 + pop * 0.2})`,
              opacity: pop,
              boxShadow: '0 25px 80px rgba(0,0,0,0.85), 0 0 60px rgba(250,204,21,0.35)',
            }}
          >
            {scene.keyword}
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
// 4. 3-LAYER 2.5D PARALLAX + 3D CAMERA TILT + DEPTH BLUR
const ParallaxFocusScene: React.FC<{ scene: SceneItem }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const bgScale = interpolate(frame, [0, scene.durationInFrames], [1.28, 1.06]);
  const midX = interpolate(frame, [0, scene.durationInFrames], [90, -90]);
  const fgScale = interpolate(frame, [0, scene.durationInFrames], [0.92, 1.12]);
  const rotY = interpolate(frame, [0, scene.durationInFrames], [-8, 8]);
  const rotX = interpolate(frame, [0, scene.durationInFrames], [4, -4]);

  const pop = spring({
    frame: frame - scene.triggerFrame,
    fps,
    config: { damping: 14 },
  });

  return (
    <AbsoluteFill style={{ perspective: 1200 }}>
      {/* Layer 1: Deep Blurred Background */}
      {scene.mediaFile && (
        <Img
          src={staticFile(scene.mediaFile)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            filter: 'blur(22px) brightness(0.32)',
            transform: `scale(${bgScale})`,
          }}
        />
      )}

      {/* Layer 2: Midground Moving Giant Typography */}
      {scene.keyword && (
        <div
          style={{
            position: 'absolute',
            top: '36%',
            width: '100%',
            textAlign: 'center',
            fontFamily: 'sans-serif',
            fontWeight: 900,
            fontSize: 170,
            color: 'rgba(255, 255, 255, 0.06)',
            letterSpacing: 14,
            transform: `translateX(${midX}px)`,
            whiteSpace: 'nowrap',
          }}
        >
          {scene.keyword}
        </div>
      )}

      {/* Layer 3: Foreground 3D Tilted Frame + Voice-Synced Badge */}
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
        <div
          style={{
            width: 960,
            height: 540,
            borderRadius: 22,
            overflow: 'hidden',
            border: '2px solid rgba(250, 204, 21, 0.5)',
            boxShadow:
              '0 35px 90px rgba(0,0,0,0.85), 0 70px 150px rgba(0,0,0,0.95)',
            transform: `rotateY(${rotY}deg) rotateX(${rotX}deg) scale(${fgScale})`,
          }}
        >
          {scene.mediaFile && (
            <Img
              src={staticFile(scene.mediaFile)}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          )}
        </div>

        {scene.keyword && frame >= scene.triggerFrame && (
          <div
            style={{
              position: 'absolute',
              bottom: 130,
              backgroundColor: 'rgba(9, 9, 11, 0.88)',
              borderLeft: '6px solid #FACC15',
              color: '#FACC15',
              padding: '12px 36px',
              borderRadius: 8,
              fontFamily: 'sans-serif',
              fontSize: 42,
              fontWeight: 900,
              letterSpacing: 4,
              opacity: pop,
              transform: `translateY(${(1 - pop) * 20}px)`,
              boxShadow: '0 20px 60px rgba(0,0,0,0.9)',
            }}
          >
            {scene.keyword}
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// 5. LIVE 3D SPACETIME WARPING GRID + SINGULARITY ANIMATION (Rough.js)
const Spacetime3DScene: React.FC<{ scene: SceneItem }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const svgRef = useRef<SVGSVGElement | null>(null);

  const warpDepth = interpolate(frame, [0, scene.durationInFrames], [20, 220], {
    easing: Easing.out(Easing.cubic),
  });
  const pop = spring({
    frame: frame - scene.triggerFrame,
    fps,
    config: { damping: 14 },
  });

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const rc = rough.svg(svg);

    const cx = 960;
    const cy = 540;

    // Draw 3D Warping Spacetime Grid Lines bending toward Singularity center
    for (let row = -4; row <= 4; row++) {
      const baseY = cy + row * 95;
      const points: [number, number][] = [];
      for (let x = 260; x <= 1660; x += 70) {
        const dist = Math.hypot(x - cx, baseY - cy);
        const pull = Math.exp(-(dist * dist) / (2 * 260 * 260)) * warpDepth;
        points.push([x, baseY + pull]);
      }
      svg.appendChild(
        rc.curve(points, {
          stroke: 'rgba(56, 189, 248, 0.55)',
          strokeWidth: 2.5,
          roughness: 1.1,
        })
      );
    }

    // Glowing Accretion Ring + Black Hole Core
    svg.appendChild(
      rc.ellipse(cx, cy + warpDepth * 0.45, 240, 85, {
        stroke: '#FACC15',
        strokeWidth: 4,
        roughness: 1.6,
      })
    );
    svg.appendChild(
      rc.circle(cx, cy + warpDepth * 0.35, 110, {
        fill: '#000000',
        fillStyle: 'solid',
        stroke: '#EF4444',
        strokeWidth: 3,
      })
    );
  }, [warpDepth]);

  return (
    <AbsoluteFill style={{ backgroundColor: '#040711' }}>
      <svg ref={svgRef} width={1920} height={1080} style={{ position: 'absolute' }} />
      {scene.keyword && frame >= scene.triggerFrame && (
        <div
          style={{
            position: 'absolute',
            top: 110,
            width: '100%',
            textAlign: 'center',
            opacity: pop,
            transform: `scale(${0.85 + pop * 0.15})`,
          }}
        >
          <span
            style={{
              backgroundColor: '#EF4444',
              color: '#FFF',
              padding: '12px 38px',
              borderRadius: 8,
              fontFamily: 'sans-serif',
              fontSize: 48,
              fontWeight: 900,
              letterSpacing: 5,
              boxShadow: '0 20px 70px rgba(239, 68, 68, 0.5)',
            }}
          >
            {scene.keyword}
          </span>
        </div>
      )}
    </AbsoluteFill>
  );
};

// 6. 3D NEWSPAPER PROOF + EXACT VOICE-SYNCED YELLOW MARKER
const NewspaperSyncScene: React.FC<{ scene: SceneItem }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const zoom = interpolate(frame, [0, scene.durationInFrames], [0.96, 1.14], {
    easing: Easing.inOut(Easing.ease),
  });

  const span = Math.max(1, scene.hiEnd - scene.hiStart);
  const markerWidth = Math.min(100, Math.max(0, ((frame - scene.hiStart) / span) * 100));

  const text = scene.article || '';
  const target = scene.highlight || '';
  const parts = target && text.includes(target) ? text.split(target) : [text, ''];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#090807',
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
          padding: '72px 80px',
          borderRadius: 12,
          boxShadow: '0 40px 110px rgba(0,0,0,0.85), 0 80px 160px rgba(0,0,0,0.95)',
          transform: `rotateX(9deg) rotateZ(-2.5deg) scale(${zoom})`,
          fontFamily: 'Georgia, serif',
        }}
      >
        <p style={{ fontSize: 46, lineHeight: 1.55, margin: 0 }}>
          {parts[0]}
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
          {parts[1]}
        </p>
      </div>
    </AbsoluteFill>
  );
};

// 7. MASTER COMPOSITION (Voice + Interstellar Organ Music + Whoosh SFX)
export const DocumentaryVideo: React.FC<DocumentaryProps> = ({ scenes }) => {
  return (
    <CinemaCameraRig>
      <Audio src={staticFile('bgm_interstellar.mp3')} volume={0.35} />

      {scenes.map((scene) => (
        <Sequence
          key={scene.id}
          from={scene.fromFrame}
          durationInFrames={scene.durationInFrames}
        >
          <Audio src={staticFile(scene.audioFile)} volume={1.0} />
          <Audio src={staticFile('sfx_whoosh.mp3')} volume={0.35} />

          <DynamicTransition duration={scene.durationInFrames}>
            {scene.mode === 'STOCK_VIDEO' && <StockVideoScene scene={scene} />}
            {scene.mode === 'PARALLAX_FOCUS' && <ParallaxFocusScene scene={scene} />}
            {scene.mode === 'SPACETIME_3D' && <Spacetime3DScene scene={scene} />}
            {scene.mode === 'NEWSPAPER_SYNC' && <NewspaperSyncScene scene={scene} />}
          </DynamicTransition>
        </Sequence>
      ))}
    </CinemaCameraRig>
  );
};
