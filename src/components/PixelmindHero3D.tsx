import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import type { NavSection } from '../types';

interface PixelmindHero3DProps {
  activeImageDataUrl?: string | null;
  liveGeneratedPrompt?: string | null;
  isAnalyzing?: boolean;
  animationsEnabled?: boolean;
  onStartCreating: () => void;
  onUploadFiles: (files: File[]) => void;
  onSelectFeature?: (section: NavSection) => void;
}

const DEMO_PROMPT_TEXT =
  'A breathtaking mountain landscape at sunset, with a serene lake, snow-capped peaks, pine trees, and a dramatic sky, ultra detailed, cinematic lighting';

const HERO_IMAGE_SRC = '/assets/aistudio/image_63b2fd3d.png';
const HERO_ASPECT = 765 / 443;

interface BeamParticle {
  x: number;
  y: number;
  vy: number;
  vx: number;
  size: number;
  alpha: number;
  hue: 'cyan' | 'violet' | 'white';
}

interface SparkleStar {
  x: number;
  y: number;
  phase: number;
  speed: number;
  radius: number;
  color: string;
}

/**
 * Pixel-exact living 3D animated showcase built directly on the user's attached master
 * render (/assets/aistudio/image_63b2fd3d.png), wrapped in a locked natural-aspect stage
 * with mouse-driven 3D perspective parallax, animated holographic canvas FX (energy arrow
 * streams, rising emitter light motes, twinkling sparkles, drifting bokeh), glowing pulse
 * halos, live user photo projection inside the floating 3D frame, live prompt text sync,
 * and 100% aligned interactive hotspots for every single control.
 */
export default function PixelmindHero3D({
  activeImageDataUrl = null,
  liveGeneratedPrompt = null,
  isAnalyzing = false,
  animationsEnabled = true,
  onStartCreating,
  onUploadFiles,
  onSelectFeature,
}: PixelmindHero3DProps) {
  const stageOuterRef = useRef<HTMLDivElement | null>(null);
  const stage3DRef = useRef<HTMLDivElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [copied, setCopied] = useState(false);
  const [hoveredHotspot, setHoveredHotspot] = useState<string | null>(null);

  // Smooth mouse-tracking 3D perspective tilt state (refs prevent React re-renders per frame)
  const pointerTarget = useRef({ x: 0, y: 0 });
  const pointerSmooth = useRef({ x: 0, y: 0 });

  const isLivePrompt = Boolean(liveGeneratedPrompt && liveGeneratedPrompt.trim());
  const copyText = useMemo(
    () => (isLivePrompt ? (liveGeneratedPrompt || '').trim() : DEMO_PROMPT_TEXT),
    [isLivePrompt, liveGeneratedPrompt]
  );

  // Check prefers-reduced-motion
  const motionActive = useMemo(() => {
    if (!animationsEnabled) return false;
    if (typeof window === 'undefined') return true;
    return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }, [animationsEnabled]);

  // Continuous 3D perspective parallax + live holographic particle/beam/arrow canvas animation
  useEffect(() => {
    const canvas = fxCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    const startMs = lastTime;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth || 1280;
      const h = parent.clientHeight || 740;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    // Rising emitter beam motes + ambient bokeh floating particles
    const motes: BeamParticle[] = [];
    for (let i = 0; i < 42; i++) {
      motes.push({
        x: 0.31 + Math.random() * 0.22,
        y: 0.56 + Math.random() * 0.22,
        vy: 0.045 + Math.random() * 0.085,
        vx: (Math.random() - 0.5) * 0.015,
        size: 1.4 + Math.random() * 2.6,
        alpha: 0.35 + Math.random() * 0.55,
        hue: i % 4 === 0 ? 'white' : i % 3 === 0 ? 'violet' : 'cyan',
      });
    }
    const bokeh: BeamParticle[] = [];
    for (let i = 0; i < 28; i++) {
      bokeh.push({
        x: Math.random(),
        y: Math.random(),
        vy: 0.006 + Math.random() * 0.016,
        vx: (Math.random() - 0.5) * 0.008,
        size: 2.0 + Math.random() * 5.0,
        alpha: 0.14 + Math.random() * 0.32,
        hue: i % 2 === 0 ? 'cyan' : 'violet',
      });
    }

    // Crisp twinkling 4-point sparkles pinned near hero focal points
    const sparkles: SparkleStar[] = [
      { x: 0.296, y: 0.048, phase: 0.0, speed: 2.3, radius: 10, color: '#ffffff' },
      { x: 0.648, y: 0.342, phase: 1.4, speed: 3.1, radius: 9, color: '#f5d0fe' },
      { x: 0.935, y: 0.285, phase: 2.7, speed: 2.0, radius: 7, color: '#e9d5ff' },
      { x: 0.625, y: 0.688, phase: 0.8, speed: 2.5, radius: 8, color: '#c4b5fd' },
      { x: 0.305, y: 0.325, phase: 3.2, speed: 2.1, radius: 6, color: '#bae6fd' },
      { x: 0.578, y: 0.285, phase: 4.1, speed: 2.6, radius: 7, color: '#e0f2fe' },
      { x: 0.865, y: 0.215, phase: 1.9, speed: 1.8, radius: 6, color: '#a5f3fc' },
      { x: 0.728, y: 0.858, phase: 0.5, speed: 2.9, radius: 6, color: '#f0abfc' },
    ];

    // Quadratic bezier curve matching the exact glowing magenta transformation arrow in the image
    const evalArrow = (t: number) => {
      const p0x = 0.562;
      const p0y = 0.405;
      const p1x = 0.608;
      const p1y = 0.315;
      const p2x = 0.646;
      const p2y = 0.388;
      const inv = 1 - t;
      return {
        x: inv * inv * p0x + 2 * inv * t * p1x + t * t * p2x,
        y: inv * inv * p0y + 2 * inv * t * p1y + t * t * p2y,
      };
    };

    const drawFourPointStar = (
      cx: number,
      cy: number,
      r: number,
      alpha: number,
      color: string
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = r * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(r * 0.14, -r * 0.14, r, 0);
      ctx.quadraticCurveTo(r * 0.14, r * 0.14, 0, r);
      ctx.quadraticCurveTo(-r * 0.14, r * 0.14, -r, 0);
      ctx.quadraticCurveTo(-r * 0.14, -r * 0.14, 0, -r);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      const elapsed = (now - startMs) / 1000;

      const w = canvas.parentElement?.clientWidth || 1280;
      const h = canvas.parentElement?.clientHeight || 740;

      // 1. Apply genuine smooth 3D perspective camera parallax to the hero wrapper
      if (stage3DRef.current) {
        if (motionActive) {
          pointerSmooth.current.x += (pointerTarget.current.x - pointerSmooth.current.x) * Math.min(1, dt * 4.2);
          pointerSmooth.current.y += (pointerTarget.current.y - pointerSmooth.current.y) * Math.min(1, dt * 4.2);
          const autoX = Math.sin(elapsed * 0.52) * 0.9;
          const autoY = Math.cos(elapsed * 0.44) * 0.55;
          const rotY = pointerSmooth.current.x * 2.4 + autoX;
          const rotX = -pointerSmooth.current.y * 1.6 + autoY;
          const scale = 1.032 + Math.sin(elapsed * 0.65) * 0.004;
          stage3DRef.current.style.transform = `perspective(1500px) rotateX(${rotX.toFixed(3)}deg) rotateY(${rotY.toFixed(3)}deg) scale(${scale.toFixed(4)})`;
        } else {
          stage3DRef.current.style.transform = 'scale(1.028)';
        }
      }

      ctx.clearRect(0, 0, w, h);

      if (motionActive) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // 2. Animated holographic light-beam rays radiating upward from center pedestal
        const beamBaseX = w * 0.422;
        const beamBaseY = h * 0.725;
        const beamGrad = ctx.createRadialGradient(
          beamBaseX,
          beamBaseY,
          w * 0.01,
          beamBaseX,
          beamBaseY - h * 0.06,
          w * 0.145
        );
        const beamPulse = 0.16 + 0.08 * Math.sin(elapsed * 2.6) + (isAnalyzing ? 0.16 : 0);
        beamGrad.addColorStop(0, `rgba(103, 232, 249, ${beamPulse})`);
        beamGrad.addColorStop(0.45, `rgba(56, 189, 248, ${beamPulse * 0.5})`);
        beamGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(beamBaseX - w * 0.045, beamBaseY);
        ctx.lineTo(beamBaseX - w * 0.135, h * 0.58);
        ctx.lineTo(beamBaseX + w * 0.135, h * 0.58);
        ctx.lineTo(beamBaseX + w * 0.045, beamBaseY);
        ctx.closePath();
        ctx.fill();

        // 3. Rising glowing holographic motes from pedestal into the floating landscape panel
        for (let i = 0; i < motes.length; i++) {
          const p = motes[i];
          p.y -= p.vy * dt * (isAnalyzing ? 1.8 : 1.0);
          p.x += Math.sin(elapsed * 2 + i) * 0.008 * dt + p.vx * dt;
          if (p.y < 0.52) {
            p.y = 0.73 + Math.random() * 0.05;
            p.x = 0.34 + Math.random() * 0.165;
          }
          const fade = Math.sin(((0.76 - p.y) / 0.24) * Math.PI);
          const a = Math.max(0, Math.min(1, fade)) * p.alpha;
          const col =
            p.hue === 'white'
              ? `rgba(240, 249, 255, ${a})`
              : p.hue === 'violet'
                ? `rgba(216, 180, 254, ${a})`
                : `rgba(56, 232, 255, ${a})`;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, p.size, 0, Math.PI * 2);
          ctx.fill();
        }

        // 4. Streaming energy orbs flowing along the exact magenta transformation arrow
        const orbCount = 16;
        const speed = isAnalyzing ? 1.25 : 0.56;
        for (let i = 0; i < orbCount; i++) {
          const t = (i / orbCount + elapsed * speed) % 1;
          const pt = evalArrow(t);
          const orbR = (3.5 + Math.sin(t * Math.PI) * 5.2) * (w / 1280);
          const ox = pt.x * w;
          const oy = pt.y * h;
          const og = ctx.createRadialGradient(ox, oy, 0, ox, oy, orbR * 2.1);
          og.addColorStop(0, `rgba(255, 255, 255, ${0.85 * Math.sin(t * Math.PI)})`);
          og.addColorStop(0.45, `rgba(232, 121, 249, ${0.65 * Math.sin(t * Math.PI)})`);
          og.addColorStop(1, 'rgba(192, 132, 252, 0)');
          ctx.fillStyle = og;
          ctx.beginPath();
          ctx.arc(ox, oy, orbR * 2.1, 0, Math.PI * 2);
          ctx.fill();
        }

        // 5. Gentle floating neon ambient bokeh particles across the stage
        for (let i = 0; i < bokeh.length; i++) {
          const b = bokeh[i];
          b.y -= b.vy * dt;
          b.x += b.vx * dt;
          if (b.y < -0.02) {
            b.y = 1.02;
            b.x = Math.random();
          }
          if (b.x < -0.02) b.x = 1.02;
          if (b.x > 1.02) b.x = -0.02;
          const px = b.x * w;
          const py = b.y * h;
          const pulse = 0.65 + 0.35 * Math.sin(elapsed * 1.4 + i * 1.3);
          const g = ctx.createRadialGradient(px, py, 0, px, py, b.size * 2.4);
          g.addColorStop(
            0,
            b.hue === 'cyan'
              ? `rgba(103, 232, 249, ${b.alpha * pulse})`
              : `rgba(216, 180, 254, ${b.alpha * pulse})`
          );
          g.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(px, py, b.size * 2.4, 0, Math.PI * 2);
          ctx.fill();
        }

        // 6. Subtle glowing cyan pulse aura around robot's headphone earcup & visor
        const earX = w * 0.072;
        const earY = h * 0.375;
        const earPulse = 0.14 + 0.08 * Math.sin(elapsed * 2.1);
        const earG = ctx.createRadialGradient(earX, earY, 0, earX, earY, w * 0.068);
        earG.addColorStop(0, `rgba(56, 224, 255, ${earPulse})`);
        earG.addColorStop(1, 'rgba(14, 165, 233, 0)');
        ctx.fillStyle = earG;
        ctx.beginPath();
        ctx.arc(earX, earY, w * 0.068, 0, Math.PI * 2);
        ctx.fill();

        const chestX = w * 0.165;
        const chestY = h * 0.585;
        const chestPulse = 0.12 + 0.07 * Math.sin(elapsed * 2.4 + 0.8);
        const chG = ctx.createRadialGradient(chestX, chestY, 0, chestX, chestY, w * 0.05);
        chG.addColorStop(0, `rgba(192, 132, 252, ${chestPulse})`);
        chG.addColorStop(1, 'rgba(139, 92, 246, 0)');
        ctx.fillStyle = chG;
        ctx.beginPath();
        ctx.arc(chestX, chestY, w * 0.05, 0, Math.PI * 2);
        ctx.fill();

        // 7. Twinkling 4-point sparkles pinned on key highlights
        for (const s of sparkles) {
          const twinkle = Math.pow(0.5 + 0.5 * Math.sin(elapsed * s.speed + s.phase), 2);
          if (twinkle > 0.12) {
            drawFourPointStar(
              s.x * w,
              s.y * h,
              s.radius * (w / 1280) * (0.55 + twinkle * 0.65),
              twinkle * 0.92,
              s.color
            );
          }
        }

        ctx.restore();
      }

      if (motionActive) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const handleVis = () => {
      if (document.hidden) {
        cancelAnimationFrame(rafId);
      } else if (motionActive) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(renderFrame);
      }
    };
    document.addEventListener('visibilitychange', handleVis);

    if (motionActive) {
      rafId = requestAnimationFrame(renderFrame);
    } else {
      renderFrame(performance.now());
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVis);
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [motionActive, isAnalyzing]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = stageOuterRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    pointerTarget.current.x = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    pointerTarget.current.y = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
  };

  const handlePointerLeave = () => {
    pointerTarget.current.x = 0;
    pointerTarget.current.y = 0;
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(copyText);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = copyText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length > 0) {
      onUploadFiles(files);
    }
    e.target.value = '';
  };

  const handleFeatureAction = (target: NavSection | 'upload') => {
    if (target === 'upload') {
      fileInputRef.current?.click();
      return;
    }
    if (onSelectFeature) {
      onSelectFeature(target);
      return;
    }
    onStartCreating();
  };

  return (
    <section
      ref={stageOuterRef}
      aria-label="PIXELMIND AI 3D Animated Showcase"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative w-full min-h-[100dvh] bg-[#030512] flex items-center justify-center overflow-hidden select-none"
    >
      {/* Hidden real file input triggered by clicking the floating 3D mountain frame or Image to Prompt tile */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Seamless ambient studio glow extending beyond exact 16:9 ratio on ultrawide/tall screens */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_18%_52%,rgba(14,165,233,0.28),transparent_55%),radial-gradient(ellipse_at_82%_52%,rgba(147,51,234,0.34),transparent_58%),linear-gradient(180deg,#02040e_0%,#05091d_50%,#02030c_100%)]"
      />

      {/* Locked natural-aspect 3D animated stage — keeps EVERY hotspot 100% aligned across all viewports */}
      <div
        ref={stage3DRef}
        className="relative w-full max-h-[100dvh] overflow-hidden will-change-transform shadow-[0_0_120px_rgba(2,6,23,0.95)]"
        style={{ aspectRatio: `${HERO_ASPECT}` }}
      >
        {/* Exact Master Artwork (cropped slightly left/right by 1.2% inside overflow-hidden to remove tiny frame edge) */}
        <img
          src={HERO_IMAGE_SRC}
          alt="PIXELMIND AI — Turn Any Image Into a Perfect Prompt"
          draggable={false}
          className="w-full h-full object-fill block pointer-events-none scale-[1.032]"
        />

        {/* Subtle animated metallic light sheen sweeping across PIXELMIND AI logo */}
        {motionActive && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[18%] top-[2%] w-[58%] h-[16%] overflow-hidden opacity-50 mix-blend-screen"
          >
            <div className="hero-logo-sheen-bar absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/75 to-transparent -skew-x-24" />
          </div>
        )}

        {/* Live uploaded user photo dynamically mapped onto the exact floating 3D card quad */}
        {activeImageDataUrl && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              clipPath: 'polygon(28.4% 33.8%, 57.5% 27.9%, 54.9% 62.6%, 30.0% 62.2%)',
            }}
          >
            <img
              src={activeImageDataUrl}
              alt="Your uploaded preview"
              className="absolute left-[28%] top-[27.5%] w-[30%] h-[36%] object-cover"
            />
            <div className="absolute left-[28%] top-[27.5%] w-[30%] h-[36%] bg-gradient-to-tr from-sky-500/20 via-transparent to-violet-400/20" />
            {isAnalyzing && (
              <div className="absolute left-[28%] top-[27.5%] w-[30%] h-[36%] overflow-hidden">
                <div className="w-full h-2 bg-cyan-300/90 shadow-[0_0_16px_rgba(34,211,238,0.95)] animate-scanline" />
              </div>
            )}
          </div>
        )}

        {/* Live Gemini-generated prompt overlay inside the glass card (ONLY shown after real user image analysis) */}
        {isLivePrompt && (
          <div
            className="absolute left-[63.4%] top-[38.8%] w-[28.6%] h-[21.4%] rounded-xl px-3 py-2 flex items-center justify-center text-white text-[clamp(10px,1.05vw,16px)] leading-snug bg-[#1b1544]/95 border border-violet-300/40 shadow-[inset_0_0_24px_rgba(139,92,246,0.35)] overflow-y-auto"
            style={{ transform: 'rotate(-1.5deg)' }}
          >
            <span className="line-clamp-5 text-center">“ {copyText} ”</span>
          </div>
        )}

        {/* Animated 2D Canvas Holographic FX Overlay (flowing arrow orbs, beam dust, sparkles, bokeh) */}
        <canvas
          ref={fxCanvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full z-10"
        />

        {/* Subtle glowing breathing halo behind the floating Copy Prompt button */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute left-[68.4%] top-[60.2%] w-[19.2%] h-[9.4%] rounded-full bg-fuchsia-500/25 blur-md transition-opacity duration-200 ${
            hoveredHotspot === 'copy' ? 'opacity-100' : motionActive ? 'opacity-50 animate-pulse' : 'opacity-0'
          }`}
        />

        {/* Subtle glowing rim highlight over the Rocket Pill on hover / breathing */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute left-[71.6%] top-[81.0%] w-[25.0%] h-[16.4%] rounded-full border-2 border-fuchsia-300/60 shadow-[0_0_32px_rgba(192,132,252,0.75)] transition-opacity duration-200 ${
            hoveredHotspot === 'rocket' ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* ==================== INTERACTIVE PIXEL-ALIGNED HOTSPOTS ==================== */}
        {/* 1. Floating 3D Mountain Image Card -> Click to upload your own image! */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          onMouseEnter={() => setHoveredHotspot('upload-card')}
          onMouseLeave={() => setHoveredHotspot(null)}
          aria-label="Upload your own image into the 3D panel"
          title="Click to upload your own image"
          className="absolute left-[27.8%] top-[27.2%] w-[29.8%] h-[36.2%] z-20 cursor-pointer bg-transparent focus-visible:outline-2 focus-visible:outline-cyan-300 rounded-lg"
        >
          {hoveredHotspot === 'upload-card' && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950/85 border border-cyan-300/70 text-[11px] font-semibold text-cyan-100 shadow-[0_0_20px_rgba(56,189,248,0.6)]">
              <Sparkles className="w-3 h-3 text-cyan-300" />
              {activeImageDataUrl ? 'Swap Image' : 'Upload Your Image'}
            </span>
          )}
        </button>

        {/* 2. Generated Prompt Card Copy Button (Pill) */}
        <button
          type="button"
          onClick={handleCopyPrompt}
          onMouseEnter={() => setHoveredHotspot('copy')}
          onMouseLeave={() => setHoveredHotspot(null)}
          aria-label="Copy generated prompt"
          className="absolute left-[69.0%] top-[60.8%] w-[17.8%] h-[8.2%] z-20 rounded-full cursor-pointer bg-transparent focus-visible:outline-2 focus-visible:outline-fuchsia-300"
        />

        {/* 3. Generated Prompt Top-Right Copy Icon */}
        <button
          type="button"
          onClick={handleCopyPrompt}
          aria-label="Copy prompt icon"
          className="absolute left-[88.8%] top-[29.6%] w-[5.2%] h-[7.8%] z-20 rounded-lg cursor-pointer bg-transparent hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-fuchsia-300"
        />

        {/* Toast confirmation when prompt is copied */}
        {copied && (
          <div className="pointer-events-none absolute left-[72.2%] top-[53.2%] z-30 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-600/95 border border-emerald-200/80 text-white text-xs font-bold shadow-[0_0_24px_rgba(16,185,129,0.75)]">
            <Check className="w-3.5 h-3.5" />
            <span>Prompt Copied!</span>
          </div>
        )}

        {/* 4. Bottom-Left Feature Tile 1: Image to Prompt */}
        <button
          type="button"
          onClick={() => handleFeatureAction('upload')}
          onMouseEnter={() => setHoveredHotspot('tile-1')}
          onMouseLeave={() => setHoveredHotspot(null)}
          aria-label="Image to Prompt — Upload image"
          className={`absolute left-[5.4%] top-[82.0%] w-[12.2%] h-[15.2%] z-20 rounded-2xl cursor-pointer transition-all duration-200 ${
            hoveredHotspot === 'tile-1' ? 'ring-2 ring-cyan-300/80 bg-cyan-400/10' : 'bg-transparent'
          }`}
        />

        {/* 5. Bottom-Left Feature Tile 2: Fast Results */}
        <button
          type="button"
          onClick={() => handleFeatureAction('image-to-prompt')}
          onMouseEnter={() => setHoveredHotspot('tile-2')}
          onMouseLeave={() => setHoveredHotspot(null)}
          aria-label="Fast Results — Open Image to Prompt Studio"
          className={`absolute left-[19.8%] top-[82.0%] w-[12.2%] h-[15.2%] z-20 rounded-2xl cursor-pointer transition-all duration-200 ${
            hoveredHotspot === 'tile-2' ? 'ring-2 ring-violet-300/80 bg-violet-400/10' : 'bg-transparent'
          }`}
        />

        {/* 6. Bottom-Left Feature Tile 3: AI Powered */}
        <button
          type="button"
          onClick={() => handleFeatureAction('prompt-enhancer')}
          onMouseEnter={() => setHoveredHotspot('tile-3')}
          onMouseLeave={() => setHoveredHotspot(null)}
          aria-label="AI Powered — Open Prompt Studio"
          className={`absolute left-[32.8%] top-[82.0%] w-[12.2%] h-[15.2%] z-20 rounded-2xl cursor-pointer transition-all duration-200 ${
            hoveredHotspot === 'tile-3' ? 'ring-2 ring-fuchsia-300/80 bg-fuchsia-400/10' : 'bg-transparent'
          }`}
        />

        {/* 7. Bottom-Left Feature Tile 4: Premium Quality */}
        <button
          type="button"
          onClick={() => handleFeatureAction('image-generator')}
          onMouseEnter={() => setHoveredHotspot('tile-4')}
          onMouseLeave={() => setHoveredHotspot(null)}
          aria-label="Premium Quality — Open AI Image Generator"
          className={`absolute left-[46.0%] top-[82.0%] w-[12.2%] h-[15.2%] z-20 rounded-2xl cursor-pointer transition-all duration-200 ${
            hoveredHotspot === 'tile-4' ? 'ring-2 ring-amber-300/80 bg-amber-400/10' : 'bg-transparent'
          }`}
        />

        {/* 8. Bottom-Right Rocket Brand Pill: PIXELMIND AI — Create • Explore • Imagine */}
        <button
          type="button"
          onClick={onStartCreating}
          onMouseEnter={() => setHoveredHotspot('rocket')}
          onMouseLeave={() => setHoveredHotspot(null)}
          aria-label="Open PIXELMIND AI Studio Workspace"
          className="absolute left-[71.8%] top-[81.4%] w-[24.8%] h-[15.8%] z-20 rounded-full cursor-pointer bg-transparent focus-visible:outline-2 focus-visible:outline-fuchsia-300"
        />
      </div>
    </section>
  );
}
