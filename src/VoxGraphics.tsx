import React, { useEffect, useRef } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring } from 'remotion';
import rough from 'roughjs';

interface WordItem {
  w: string;
  s: number;
  e: number;
}

export const VoxGraphics: React.FC<{
  chapter: number;
  chapterTitle: string;
  chapterProgress: number;
  timings: WordItem[];
  totalDuration: number;
}> = ({ chapter, chapterTitle, chapterProgress, timings, totalDuration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const svgRef = useRef<SVGSVGElement>(null);

  const enterSpring = spring({ frame: Math.floor(chapterProgress * 60), fps, config: { damping: 14, stiffness: 85 } });
  const highlightPct = Math.min(100, Math.max(0, (chapterProgress - 0.15) * 220));

  const activeIdx = timings.findIndex((item) => t >= item.s && t <= item.e + 0.15);
  const visibleWords = activeIdx !== -1 ? timings.slice(Math.max(0, activeIdx - 2), activeIdx + 2) : [];

  useEffect(() => {
    if (!svgRef.current) return;
    svgRef.current.innerHTML = '';
    const rc = rough.svg(svgRef.current);

    if (chapter === 3) {
      svgRef.current.appendChild(rc.circle(960, 540, 360, { stroke: '#FF3B30', strokeWidth: 4, roughness: 2.1 }));
      svgRef.current.appendChild(rc.line(1130, 460, 1340, 320, { stroke: '#FFD60A', strokeWidth: 4, roughness: 1.5 }));
      svgRef.current.appendChild(rc.rectangle(1340, 260, 390, 105, { fill: 'rgba(255, 214, 10, 0.15)', stroke: '#FFD60A', strokeWidth: 3, roughness: 1.7 }));
    } else if (chapter === 4) {
      svgRef.current.appendChild(rc.rectangle(85, 220, 470, 340, { fill: 'rgba(0, 245, 212, 0.08)', stroke: '#00F5D4', strokeWidth: 3, roughness: 1.8 }));
    }
  }, [chapter, Math.floor(frame / 4)]);

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', fontFamily: 'sans-serif' }}>
      {/* Top Broadcast Header */}
      <div style={{
        position: 'absolute', top: 34, left: 60, right: 60, display: 'flex',
        justifyContent: 'space-between', alignItems: 'center', color: 'rgba(255,255,255,0.75)',
        fontSize: 20, letterSpacing: 3, borderBottom: '1px solid rgba(255,255,255,0.18)', paddingBottom: 14
      }}>
        <span>● COSMIC ARCHIVE // 3D TELEMETRY</span>
        <span style={{ color: '#FFD60A', fontWeight: 800 }}>{chapterTitle}</span>
        <span>
          {String(Math.floor(t / 60)).padStart(2, '0')}:{String(Math.floor(t % 60)).padStart(2, '0')} /{' '}
          {String(Math.floor(totalDuration / 60)).padStart(2, '0')}:{String(Math.floor(totalDuration % 60)).padStart(2, '0')}
        </span>
      </div>

      {/* Chapter 1: Speed of Light Comparison Card */}
      {chapter === 1 && (
        <div style={{
          position: 'absolute', top: 210, left: 80, width: 450,
          backgroundColor: 'rgba(10, 12, 22, 0.85)', borderLeft: '6px solid #3A86FF',
          padding: '24px 28px', borderRadius: 8, color: '#FFF',
          transform: `translateX(${(1 - enterSpring) * -80}px)`
        }}>
          <div style={{ fontSize: 16, color: '#3A86FF', fontWeight: 800, letterSpacing: 2 }}>PHYSICS LIMIT</div>
          <div style={{ fontSize: 32, fontWeight: 900, margin: '8px 0' }}>299,792 km/s</div>
          <div style={{ fontSize: 19, opacity: 0.85 }}>Even the fastest thing in the universe gets trapped inside.</div>
        </div>
      )}

      {/* Chapter 2: Vox-Style Newspaper Cutout */}
      {chapter === 2 && (
        <div style={{
          position: 'absolute', top: 200, left: 85, width: 480,
          backgroundColor: '#F3EFE6', color: '#141414', padding: '26px 30px',
          borderRadius: 4, boxShadow: '0 25px 60px rgba(0,0,0,0.85)',
          transform: `translateY(${(1 - enterSpring) * 70}px) rotate(-1.5deg)`,
          borderTop: '8px solid #141414'
        }}>
          <div style={{ fontSize: 14, fontWeight: 800, letterSpacing: 2, color: '#555', marginBottom: 8 }}>
            ASTROPHYSICS ARCHIVE • REPORT
          </div>
          <div style={{ fontSize: 30, fontWeight: 900, lineHeight: 1.2, marginBottom: 14, fontFamily: 'serif' }}>
            20x Solar Mass Star Collapses Into Infinite Void
          </div>
          <div style={{ fontSize: 20, lineHeight: 1.5 }}>
            <span style={{
              fontWeight: 700,
              background: `linear-gradient(90deg, #FFD60A ${highlightPct}%, transparent ${highlightPct}%)`,
              padding: '2px 6px'
            }}>
              Core implodes in milliseconds triggering a massive Supernova.
            </span>
          </div>
        </div>
      )}

      {/* Hand-Drawn Rough.js Layer */}
      <svg ref={svgRef} viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />

      {/* Chapter 3: Event Horizon Callout */}
      {chapter === 3 && (
        <div style={{ position: 'absolute', top: 274, left: 1362, color: '#FFD60A' }}>
          <div style={{ fontSize: 28, fontWeight: 900 }}>EVENT HORIZON</div>
          <div style={{ fontSize: 20, color: '#FFF' }}>Point of No Return</div>
        </div>
      )}

      {/* Chapter 4: Singularity Telemetry Bars */}
      {chapter === 4 && (
        <div style={{ position: 'absolute', top: 245, left: 112, width: 415, color: '#FFF' }}>
          <div style={{ color: '#00F5D4', fontSize: 28, fontWeight: 900, marginBottom: 16 }}>SINGULARITY DATA</div>
          {[
            { label: 'SPACETIME CURVATURE', val: 'INFINITE', pct: 100 },
            { label: 'GRAVITY FORCE', val: 'EXTREME', pct: 95 },
            { label: 'TIME FLOW', val: '0.00 SEC', pct: 10 }
          ].map((bar, idx) => (
            <div key={idx} style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18, marginBottom: 6 }}>
                <span>{bar.label}</span>
                <b style={{ color: '#00F5D4' }}>{bar.val}</b>
              </div>
              <div style={{ width: '100%', height: 8, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 4 }}>
                <div style={{ width: `${bar.pct * enterSpring}%`, height: '100%', backgroundColor: '#00F5D4', borderRadius: 4 }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Chapter 5: Sagittarius A* Mass Comparison */}
      {chapter === 5 && (
        <div style={{
          position: 'absolute', top: 210, right: 85, width: 460,
          backgroundColor: 'rgba(10, 12, 22, 0.88)', borderRight: '6px solid #FF6B00',
          padding: '24px 28px', borderRadius: 8, color: '#FFF',
          transform: `translateX(${(1 - enterSpring) * 80}px)`
        }}>
          <div style={{ fontSize: 16, color: '#FF6B00', fontWeight: 800, letterSpacing: 2 }}>MILKY WAY CORE</div>
          <div style={{ fontSize: 32, fontWeight: 900, margin: '8px 0' }}>SAGITTARIUS A*</div>
          <div style={{ fontSize: 21, color: '#FFD60A', fontWeight: 700 }}>Mass = 4,000,000 Suns</div>
        </div>
      )}

      {/* Bottom Word-Sync Captions */}
      <div style={{
        position: 'absolute', bottom: 72, left: 90, right: 90,
        display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 12
      }}>
        {visibleWords.map((item, idx) => {
          const isCurrent = t >= item.s && t <= item.e + 0.1;
          const pop = spring({ frame: Math.max(0, (t - item.s) * fps), fps, config: { damping: 14 } });
          return (
            <span key={`${item.s}-${idx}`} style={{
              fontSize: 44, fontWeight: 900,
              color: isCurrent ? '#000000' : '#FFFFFF',
              backgroundColor: isCurrent ? '#FFD60A' : 'rgba(5, 5, 10, 0.82)',
              padding: '6px 18px', borderRadius: 8,
              transform: `scale(${isCurrent ? 0.95 + pop * 0.1 : 1})`,
              boxShadow: '0 8px 24px rgba(0,0,0,0.85)'
            }}>
              {item.w}
            </span>
          );
        })}
      </div>

      {/* Cinema Vignette */}
      <AbsoluteFill style={{ boxShadow: 'inset 0 0 175px rgba(0,0,0,0.96)' }} />
    </AbsoluteFill>
  );
};
