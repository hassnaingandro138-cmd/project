import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Eraser,
  Heart,
  ImagePlus,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { LibraryItem } from '../types';
import { createThumbnailDataUrl, processImageFile } from '../utils/imageHelpers';

interface ImageEditorPanelProps {
  initialMode?: 'editor' | 'background-remover';
  onSaveToLibrary: (item: LibraryItem) => Promise<void>;
}

type EditorTab = 'relight' | 'background' | 'effects' | 'expand' | 'quality' | 'ai-edit';

export default function ImageEditorPanel({
  initialMode = 'editor',
  onSaveToLibrary,
}: ImageEditorPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [sourceDataUrl, setSourceDataUrl] = useState<string | null>(null);
  const [sourceBase64, setSourceBase64] = useState<string>('');
  const [sourceMime, setSourceMime] = useState<string>('image/png');
  const [fileName, setFileName] = useState<string>('');

  const [activeTab, setActiveTab] = useState<EditorTab>(
    initialMode === 'background-remover' ? 'background' : 'relight'
  );
  const [splitPct, setSplitPct] = useState<number>(55);

  // Real Canvas Adjustment States
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [warmth, setWarmth] = useState(0);
  const [vignette, setVignette] = useState(0);
  const [sharpness, setSharpness] = useState(0);

  // Creative Effects
  const [effectPreset, setEffectPreset] = useState<
    'none' | 'cinematic' | 'noir' | 'cyberpunk' | 'analog'
  >('none');

  // Background Remover & Replacer States
  const [bgRemoveEnabled, setBgRemoveEnabled] = useState(initialMode === 'background-remover');
  const [bgTolerance, setBgTolerance] = useState(38);
  const [bgTargetHex, setBgTargetHex] = useState<string>('');
  const [bgReplaceMode, setBgReplaceMode] = useState<'transparent' | 'obsidian' | 'gradient' | 'white'>('transparent');

  // Expand Frame States
  const [expandRatio, setExpandRatio] = useState<'original' | '16:9' | '9:16' | '1:1' | '4:5'>('original');

  // Generative AI Edit State (gated to paid Gemini Image)
  const [aiInstruction, setAiInstruction] = useState('');
  const [isAiEditing, setIsAiEditing] = useState(false);
  const [aiEditError, setAiEditError] = useState<string | null>(null);
  const [editedDataUrl, setEditedDataUrl] = useState<string | null>(null);
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    if (initialMode === 'background-remover') {
      setActiveTab('background');
      setBgRemoveEnabled(true);
    }
  }, [initialMode]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const processed = await processImageFile(file);
      setSourceDataUrl(processed.dataUrl);
      setSourceBase64(processed.base64);
      setSourceMime(processed.mimeType);
      setFileName(processed.fileName);
      setAiEditError(null);
      setSavedFlag(false);
    } catch (err) {
      setAiEditError(err instanceof Error ? err.message : 'Unable to load image.');
    }
    e.target.value = '';
  };

  // Real-time HTML5 Canvas Pixel Pipeline
  useEffect(() => {
    if (!sourceDataUrl) return;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const maxEdge = 960;
      const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
      const baseW = Math.max(1, Math.round(img.width * scale));
      const baseH = Math.max(1, Math.round(img.height * scale));

      let outW = baseW;
      let outH = baseH;
      if (expandRatio !== 'original') {
        const [rw, rh] = expandRatio.split(':').map(Number);
        const targetAspect = rw / rh;
        if (baseW / baseH < targetAspect) {
          outW = Math.round(baseH * targetAspect);
        } else {
          outH = Math.round(baseW / targetAspect);
        }
      }

      const canvas = canvasRef.current || document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, outW, outH);

      // Expanded frame blurred ambient fill
      if (expandRatio !== 'original') {
        ctx.save();
        ctx.filter = 'blur(26px) brightness(0.65)';
        ctx.drawImage(img, 0, 0, outW, outH);
        ctx.restore();
      }

      const drawX = Math.round((outW - baseW) / 2);
      const drawY = Math.round((outH - baseH) / 2);

      // Render into offscreen work canvas for pixel manipulation
      const work = document.createElement('canvas');
      work.width = baseW;
      work.height = baseH;
      const wCtx = work.getContext('2d');
      if (!wCtx) return;

      let filterStr = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%)`;
      if (effectPreset === 'noir') filterStr += ' grayscale(100%) contrast(125%)';
      if (effectPreset === 'analog') filterStr += ' sepia(24%) contrast(96%) saturate(110%)';
      if (effectPreset === 'cinematic') filterStr += ' contrast(112%) saturate(115%)';
      if (effectPreset === 'cyberpunk') filterStr += ' saturate(145%) hue-rotate(-14deg)';

      wCtx.filter = filterStr;
      wCtx.drawImage(img, 0, 0, baseW, baseH);
      wCtx.filter = 'none';

      // Warmth / Color Grading / Chroma Background Removal via pixel buffer
      const needsPixelPass =
        warmth !== 0 ||
        bgRemoveEnabled ||
        effectPreset === 'cinematic' ||
        effectPreset === 'cyberpunk' ||
        sharpness > 0;

      if (needsPixelPass) {
        const imgData = wCtx.getImageData(0, 0, baseW, baseH);
        const d = imgData.data;

        // Sample corner pixel if user hasn't picked a custom bg color
        let keyR = d[0];
        let keyG = d[1];
        let keyB = d[2];
        if (bgTargetHex && /^#[0-9a-f]{6}$/i.test(bgTargetHex)) {
          keyR = parseInt(bgTargetHex.slice(1, 3), 16);
          keyG = parseInt(bgTargetHex.slice(3, 5), 16);
          keyB = parseInt(bgTargetHex.slice(5, 7), 16);
        }

        const tolSq = (bgTolerance * 2.55) ** 2 * 3;

        for (let i = 0; i < d.length; i += 4) {
          let r = d[i];
          let g = d[i + 1];
          let b = d[i + 2];

          if (warmth !== 0) {
            r = Math.min(255, Math.max(0, r + warmth * 0.9));
            b = Math.min(255, Math.max(0, b - warmth * 0.9));
          }
          if (effectPreset === 'cinematic') {
            const lum = (r + g + b) / 3;
            if (lum < 110) {
              b = Math.min(255, b + 16);
              g = Math.min(255, g + 8);
            } else {
              r = Math.min(255, r + 14);
            }
          } else if (effectPreset === 'cyberpunk') {
            b = Math.min(255, b + 24);
            r = Math.min(255, r + 12);
          }

          if (bgRemoveEnabled) {
            const dr = r - keyR;
            const dg = g - keyG;
            const db = b - keyB;
            const distSq = dr * dr + dg * dg + db * db;
            if (distSq < tolSq) {
              const fade = distSq / tolSq;
              d[i + 3] = fade > 0.65 ? Math.round(((fade - 0.65) / 0.35) * 255) : 0;
            }
          }

          d[i] = r;
          d[i + 1] = g;
          d[i + 2] = b;
        }
        wCtx.putImageData(imgData, 0, 0);
      }

      // Draw replacement backdrop if background removal is active
      if (bgRemoveEnabled && bgReplaceMode !== 'transparent') {
        if (bgReplaceMode === 'obsidian') {
          ctx.fillStyle = '#070b18';
          ctx.fillRect(0, 0, outW, outH);
        } else if (bgReplaceMode === 'white') {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(0, 0, outW, outH);
        } else if (bgReplaceMode === 'gradient') {
          const g = ctx.createLinearGradient(0, 0, outW, outH);
          g.addColorStop(0, '#0891b2');
          g.addColorStop(0.5, '#1d4ed8');
          g.addColorStop(1, '#6d28d9');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, outW, outH);
        }
      }

      ctx.drawImage(work, drawX, drawY);

      if (vignette > 0) {
        const vGrad = ctx.createRadialGradient(
          outW / 2,
          outH / 2,
          Math.min(outW, outH) * 0.28,
          outW / 2,
          outH / 2,
          Math.max(outW, outH) * 0.72
        );
        vGrad.addColorStop(0, 'rgba(0,0,0,0)');
        vGrad.addColorStop(1, `rgba(0,0,0,${vignette / 100})`);
        ctx.fillStyle = vGrad;
        ctx.fillRect(0, 0, outW, outH);
      }

      setEditedDataUrl(canvas.toDataURL('image/png'));
    };
    img.src = sourceDataUrl;

    return () => {
      cancelled = true;
    };
  }, [
    sourceDataUrl,
    brightness,
    contrast,
    saturate,
    warmth,
    vignette,
    sharpness,
    effectPreset,
    bgRemoveEnabled,
    bgTolerance,
    bgTargetHex,
    bgReplaceMode,
    expandRatio,
  ]);

  const handleReset = () => {
    setBrightness(100);
    setContrast(100);
    setSaturate(100);
    setWarmth(0);
    setVignette(0);
    setSharpness(0);
    setEffectPreset('none');
    setBgRemoveEnabled(initialMode === 'background-remover');
    setBgTolerance(38);
    setBgTargetHex('');
    setBgReplaceMode('transparent');
    setExpandRatio('original');
    setAiEditError(null);
  };

  const handleRunGenerativeEdit = async () => {
    if (!sourceBase64 || !aiInstruction.trim() || isAiEditing) return;
    setIsAiEditing(true);
    setAiEditError(null);
    try {
      const res = await fetch('/api/edit-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: sourceBase64,
          mimeType: sourceMime,
          instruction: aiInstruction.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Generative edit failed.');
      setEditedDataUrl(data.imageDataUrl);
    } catch (err) {
      setAiEditError(err instanceof Error ? err.message : 'Unable to perform AI edit.');
    } finally {
      setIsAiEditing(false);
    }
  };

  const handleDownload = () => {
    if (!editedDataUrl) return;
    const a = document.createElement('a');
    a.href = editedDataUrl;
    a.download = `pixelmind-edited-${(fileName || 'image').replace(/\.[^/.]+$/, '')}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSave = async () => {
    if (!editedDataUrl) return;
    const thumb = await createThumbnailDataUrl(editedDataUrl);
    await onSaveToLibrary({
      id: `edit-${Date.now()}`,
      type: 'edited-image',
      title: `Edited: ${fileName || 'Studio Image'}`,
      createdAt: new Date().toISOString(),
      isFavorite: true,
      thumbnailDataUrl: thumb,
      fullMediaDataUrl: editedDataUrl,
      meta: {
        preset: effectPreset,
        bgRemoved: String(bgRemoveEnabled),
        expandRatio,
      },
    });
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {activeTab === 'background' ? 'Background Remover & Studio Replacer' : 'AI Image Editor'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Real-time HTML5 Canvas relighting, background cutout, color grading, frame expansion, and before/after split inspection.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <ImagePlus className="w-4 h-4" />
            <span>{sourceDataUrl ? 'Replace Image' : 'Upload Image'}</span>
          </button>
          {sourceDataUrl && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Tool Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 w-fit">
        {[
          { id: 'relight', label: 'Relight & Color' },
          { id: 'background', label: 'Background Remover' },
          { id: 'effects', label: 'Creative Effects' },
          { id: 'expand', label: 'Expand Frame' },
          { id: 'quality', label: 'Quality & Vignette' },
          { id: 'ai-edit', label: 'Generative AI Edit (Paid)' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id as EditorTab)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              activeTab === t.id
                ? 'bg-white dark:bg-cyan-500/20 text-slate-900 dark:text-cyan-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Editor Controls Panel */}
        <div className="lg:col-span-4 rounded-2xl studio-panel-3d p-5 space-y-4 h-fit">
          {activeTab === 'relight' && (
            <div className="space-y-4">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Sliders className="w-4 h-4 text-cyan-500" />
                Relight & Color Grading
              </h3>
              {[
                { label: 'Brightness', val: brightness, set: setBrightness, min: 40, max: 180 },
                { label: 'Contrast', val: contrast, set: setContrast, min: 40, max: 180 },
                { label: 'Saturation', val: saturate, set: setSaturate, min: 0, max: 200 },
                { label: 'Color Warmth', val: warmth, set: setWarmth, min: -60, max: 60 },
              ].map((ctrl) => (
                <div key={ctrl.label}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-600 dark:text-slate-300">{ctrl.label}</span>
                    <span className="font-mono tabular-nums text-cyan-600 dark:text-cyan-300">{ctrl.val}</span>
                  </div>
                  <input
                    type="range"
                    min={ctrl.min}
                    max={ctrl.max}
                    value={ctrl.val}
                    onChange={(e) => ctrl.set(Number(e.target.value))}
                    className="w-full accent-cyan-500"
                  />
                </div>
              ))}
            </div>
          )}

          {activeTab === 'background' && (
            <div className="space-y-4">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Eraser className="w-4 h-4 text-cyan-500" />
                Background Remover & Replacer
              </h3>
              <label className="flex items-center justify-between text-xs cursor-pointer">
                <span className="text-slate-700 dark:text-slate-200 font-medium">
                  Enable Backdrop Cutout
                </span>
                <input
                  type="checkbox"
                  checked={bgRemoveEnabled}
                  onChange={(e) => setBgRemoveEnabled(e.target.checked)}
                  className="w-4 h-4 accent-cyan-500"
                />
              </label>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 dark:text-slate-300">Edge Tolerance</span>
                  <span className="font-mono tabular-nums text-cyan-500">{bgTolerance}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={85}
                  value={bgTolerance}
                  onChange={(e) => setBgTolerance(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-300 mb-1">
                  Target Backdrop Color (auto-samples top-left if blank)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={bgTargetHex || '#ffffff'}
                    onChange={(e) => setBgTargetHex(e.target.value)}
                    className="w-9 h-9 rounded-lg border border-slate-200 dark:border-white/15 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => setBgTargetHex('')}
                    className="text-xs text-cyan-600 dark:text-cyan-300 hover:underline cursor-pointer"
                  >
                    Auto-Sample Corner
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-300 mb-1.5">
                  Replace Background With
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'transparent', label: 'Transparent PNG' },
                    { id: 'obsidian', label: 'Studio Dark' },
                    { id: 'gradient', label: 'Cyan-Purple Glow' },
                    { id: 'white', label: 'Clean White' },
                  ].map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setBgReplaceMode(b.id as typeof bgReplaceMode)}
                      className={`px-2.5 py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                        bgReplaceMode === b.id
                          ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-700 dark:text-cyan-200'
                          : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'effects' && (
            <div className="space-y-3">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-violet-500" />
                Creative Effects & Style Grades
              </h3>
              <div className="grid grid-cols-1 gap-2">
                {[
                  { id: 'none', label: 'Original Natural' },
                  { id: 'cinematic', label: 'Cinematic Teal & Amber' },
                  { id: 'cyberpunk', label: 'Futuristic Cyan-Violet' },
                  { id: 'noir', label: 'High-Contrast Noir' },
                  { id: 'analog', label: 'Warm Analog Film' },
                ].map((fx) => (
                  <button
                    key={fx.id}
                    type="button"
                    onClick={() => setEffectPreset(fx.id as typeof effectPreset)}
                    className={`text-left px-3 py-2.5 rounded-xl border text-xs font-medium cursor-pointer ${
                      effectPreset === fx.id
                        ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-700 dark:text-cyan-200'
                        : 'border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {fx.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'expand' && (
            <div className="space-y-3">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Expand Canvas Frame
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Reframe your image into widescreen or vertical ratios with ambient blurred canvas expansion.
              </p>
              <div className="flex flex-wrap gap-2">
                {(['original', '16:9', '9:16', '1:1', '4:5'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setExpandRatio(r)}
                    className={`px-3 py-2 rounded-lg text-xs font-mono border cursor-pointer ${
                      expandRatio === r
                        ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-700 dark:text-cyan-200'
                        : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'quality' && (
            <div className="space-y-4">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Vignette & Polish
              </h3>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 dark:text-slate-300">Studio Vignette</span>
                  <span className="font-mono tabular-nums text-cyan-500">{vignette}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={75}
                  value={vignette}
                  onChange={(e) => setVignette(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>
            </div>
          )}

          {activeTab === 'ai-edit' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Generative AI object removal & prompt-based restyling uses <code className="font-mono">gemini-3.1-flash-lite-image</code>, which requires a billing-enabled Gemini API key.
                </span>
              </div>
              <textarea
                value={aiInstruction}
                onChange={(e) => setAiInstruction(e.target.value)}
                rows={3}
                placeholder="e.g. Remove background crowd, relight with golden sunset..."
                className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleRunGenerativeEdit}
                disabled={!sourceBase64 || !aiInstruction.trim() || isAiEditing}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 text-white text-xs font-semibold disabled:opacity-45 cursor-pointer"
              >
                <Wand2 className="w-4 h-4" />
                <span>{isAiEditing ? 'Running AI Edit...' : 'Run Generative AI Edit'}</span>
              </button>
              {aiEditError && <p className="text-xs text-rose-500">{aiEditError}</p>}
            </div>
          )}

          {editedDataUrl && (
            <div className="pt-3 border-t border-slate-200 dark:border-white/10 flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownload}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-cyan-500/20 border border-cyan-500/40 text-xs font-semibold text-cyan-700 dark:text-cyan-200 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download PNG</span>
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Heart className={`w-4 h-4 ${savedFlag ? 'fill-rose-500 text-rose-500' : ''}`} />
                <span>{savedFlag ? 'Saved' : 'Save'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Before / After Split Comparison Stage */}
        <div className="lg:col-span-8 rounded-2xl studio-panel-3d p-5 space-y-4">
          {!sourceDataUrl ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[380px] rounded-xl border-2 border-dashed border-slate-300 dark:border-white/15 flex flex-col items-center justify-center p-8 text-center cursor-pointer hover:border-cyan-500/50 transition-colors"
            >
              <ImagePlus className="w-10 h-10 text-cyan-500 mb-3" />
              <p className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
                Upload an Image to Edit
              </p>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Supports PNG, JPG, JPEG, and WEBP with live before/after split comparison.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                <span>Before / After Split Comparison</span>
                <span className="font-mono tabular-nums">Split: {splitPct}%</span>
              </div>

              <div
                className="relative w-full h-[380px] sm:h-[430px] rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 select-none"
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, rgba(148,163,184,0.16) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.16) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.16) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.16) 75%)',
                  backgroundSize: '20px 20px',
                  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                }}
              >
                {/* After (Edited) */}
                {editedDataUrl && (
                  <img
                    src={editedDataUrl}
                    alt="Edited output"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-contain"
                  />
                )}

                {/* Before (Original) clipped to splitPct */}
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                >
                  <img
                    src={sourceDataUrl}
                    alt="Original input"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>

                {/* Divider line */}
                <div
                  className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.9)]"
                  style={{ left: `${splitPct}%` }}
                />

                <span className="absolute top-3 left-3 px-2 py-1 rounded bg-black/70 text-[11px] font-mono text-white">
                  BEFORE
                </span>
                <span className="absolute top-3 right-3 px-2 py-1 rounded bg-cyan-950/80 text-[11px] font-mono text-cyan-200">
                  AFTER
                </span>
              </div>

              <input
                type="range"
                min={0}
                max={100}
                value={splitPct}
                onChange={(e) => setSplitPct(Number(e.target.value))}
                aria-label="Before and after split slider"
                className="w-full accent-cyan-500"
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
