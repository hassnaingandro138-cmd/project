import React, { useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eraser,
  Heart,
  ImagePlus,
  Loader2,
  Palette,
  RefreshCw,
  Sliders,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type {
  FocusMode,
  ImageToPromptOptions,
  PromptAnalysis,
  PromptLength,
  RealismLevel,
} from '../types';

interface PromptResultsPanelProps {
  hasImage: boolean;
  fileName: string;
  focusMode: FocusMode;
  onFocusModeChange: (mode: FocusMode) => void;
  options: ImageToPromptOptions;
  onOptionsChange: (next: ImageToPromptOptions) => void;
  analysis: PromptAnalysis | null;
  onAnalysisChange: (updated: PromptAnalysis) => void;
  isAnalyzing: boolean;
  isEnhancing: boolean;
  analysisStage: string;
  analysisPhase?: 'idle' | 'preparing' | 'requesting' | 'saving' | 'completed';
  analysisError: string | null;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onGenerate: () => void;
  onRegenerate: () => void;
  onEnhancePrompt: () => void;
  onClearWorkspace: () => void;
  onSendToImageGen?: (prompt: string, negative: string) => void;
}

const FOCUS_OPTIONS: Array<{ id: FocusMode; label: string }> = [
  { id: 'balanced', label: 'Balanced' },
  { id: 'photorealistic', label: 'Photorealistic' },
  { id: 'cinematic', label: 'Cinematic' },
  { id: '3d-render', label: '3D Render' },
  { id: 'artistic', label: 'Artistic' },
  { id: 'minimal', label: 'Minimal' },
];

export const ANALYSIS_DIMENSIONS = [
  'Understanding image composition',
  'Detecting the main subject',
  'Analyzing lighting and shadows',
  'Understanding textures and materials',
  'Identifying camera perspective',
  'Constructing the recreation prompt',
];

const VARIANT_CARDS: Array<{
  key: keyof Pick<
    PromptAnalysis,
    'photorealisticPrompt' | 'cinematicPrompt' | 'render3DPrompt' | 'shortPrompt' | 'negativePrompt'
  >;
  title: string;
  fileSuffix: string;
  mono?: boolean;
}> = [
  { key: 'photorealisticPrompt', title: 'REALISTIC PROMPT', fileSuffix: 'realistic-prompt' },
  { key: 'cinematicPrompt', title: 'CINEMATIC PROMPT', fileSuffix: 'cinematic-prompt' },
  { key: 'render3DPrompt', title: '3D PROMPT', fileSuffix: '3d-prompt' },
  { key: 'shortPrompt', title: 'SHORT PROMPT', fileSuffix: 'short-prompt' },
  { key: 'negativePrompt', title: 'NEGATIVE PROMPT', fileSuffix: 'negative-prompt', mono: true },
];

export function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function PromptResultsPanel({
  hasImage,
  fileName,
  focusMode,
  onFocusModeChange,
  options,
  onOptionsChange,
  analysis,
  onAnalysisChange,
  isAnalyzing,
  isEnhancing,
  analysisStage,
  analysisPhase = 'idle',
  analysisError,
  isFavorite,
  onToggleFavorite,
  onGenerate,
  onRegenerate,
  onEnhancePrompt,
  onClearWorkspace,
  onSendToImageGen,
}: PromptResultsPanelProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const baseName = (fileName || 'pixelmind-prompt').replace(/\.[^/.]+$/, '');

  const copyText = async (text: string, fieldKey: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(fieldKey);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === fieldKey ? null : prev));
      }, 1800);
    } catch {
      const el = document.createElement('textarea');
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopiedField(fieldKey);
      window.setTimeout(() => setCopiedField(null), 1800);
    }
  };

  const handleDownloadFullPackage = () => {
    if (!analysis) return;
    const content = [
      `PIXELMIND AI — GENERATED PROMPT PACKAGE`,
      `Source Image: ${fileName || 'Uploaded Image'}`,
      `Language: ${options.language} | Length: ${options.promptLength} | Realism: ${options.realismLevel}`,
      `Generated At: ${new Date().toISOString()}`,
      ``,
      `=== MASTER RECREATION PROMPT ===`,
      analysis.detailedPrompt,
      ``,
      `=== REALISTIC PROMPT ===`,
      analysis.photorealisticPrompt,
      ``,
      `=== CINEMATIC PROMPT ===`,
      analysis.cinematicPrompt,
      ``,
      `=== 3D PROMPT ===`,
      analysis.render3DPrompt,
      ``,
      `=== SHORT PROMPT ===`,
      analysis.shortPrompt,
      ``,
      `=== NEGATIVE PROMPT ===`,
      analysis.negativePrompt,
      ``,
      `=== PHOTOGRAPHY STYLE ===`,
      analysis.photographyStyle,
      ``,
      `=== CAMERA SETTINGS ===`,
      analysis.cameraSettings,
      ``,
      `=== IMAGE DESCRIPTION ===`,
      analysis.imageDescription,
      ``,
    ].join('\n');

    downloadTextFile(`${baseName}-pixelmind-prompts.txt`, content);
  };

  const masterText = analysis?.detailedPrompt || '';
  const masterWords = masterText.trim()
    ? masterText.trim().split(/\s+/).filter(Boolean).length
    : 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Control Header */}
      <div className="rounded-2xl studio-panel-3d p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            <Sliders className="w-4 h-4 text-blue-500 dark:text-[#e5c585]" />
            <span>Prompt Focus Style</span>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10">
            {FOCUS_OPTIONS.map((opt) => {
              const active = focusMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => onFocusModeChange(opt.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                    active
                      ? 'bg-white dark:bg-blue-600/25 text-slate-900 dark:text-white shadow-sm border border-slate-200/80 dark:border-[#e5c585]/40'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional Advanced Controls */}
        <div className="border-t border-slate-200/70 dark:border-white/10 pt-3">
          <button
            type="button"
            onClick={() => setShowAdvanced((p) => !p)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-[#e5c585] hover:underline cursor-pointer"
          >
            <span>Advanced Prompt Options (Language, Length, Camera, Lighting)</span>
            {showAdvanced ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {showAdvanced && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">
                  Prompt Language
                </label>
                <select
                  value={options.language}
                  onChange={(e) =>
                    onOptionsChange({ ...options, language: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-2.5 py-2 text-slate-800 dark:text-slate-100"
                >
                  {['English', 'Spanish', 'French', 'German', 'Japanese', 'Arabic', 'Hindi'].map(
                    (l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">
                  Prompt Length
                </label>
                <select
                  value={options.promptLength}
                  onChange={(e) =>
                    onOptionsChange({
                      ...options,
                      promptLength: e.target.value as PromptLength,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-2.5 py-2 text-slate-800 dark:text-slate-100"
                >
                  <option value="compact">Compact (55–85 words)</option>
                  <option value="standard">Standard (100–165 words)</option>
                  <option value="ultra-detailed">Ultra-Detailed (170–240 words)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">
                  Realism Level
                </label>
                <select
                  value={options.realismLevel}
                  onChange={(e) =>
                    onOptionsChange({
                      ...options,
                      realismLevel: e.target.value as RealismLevel,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-2.5 py-2 text-slate-800 dark:text-slate-100"
                >
                  <option value="natural">Natural</option>
                  <option value="photorealistic">Photorealistic</option>
                  <option value="hyper-realistic">Hyper-Realistic</option>
                  <option value="stylized">Stylized / Illustrative</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">
                  Photography Style
                </label>
                <input
                  type="text"
                  value={options.photographyStyle}
                  onChange={(e) =>
                    onOptionsChange({ ...options, photographyStyle: e.target.value })
                  }
                  placeholder="Auto-detect from image"
                  className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-2.5 py-2 text-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">
                  Artistic Style
                </label>
                <input
                  type="text"
                  value={options.artisticStyle}
                  onChange={(e) =>
                    onOptionsChange({ ...options, artisticStyle: e.target.value })
                  }
                  placeholder="Auto-detect from image"
                  className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-2.5 py-2 text-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">
                  Camera & Lighting Prefs
                </label>
                <input
                  type="text"
                  value={options.lightingPreference}
                  onChange={(e) =>
                    onOptionsChange({ ...options, lightingPreference: e.target.value })
                  }
                  placeholder="e.g. Golden hour, 85mm f/1.8"
                  className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-2.5 py-2 text-slate-800 dark:text-slate-100"
                />
              </div>
            </div>
          )}
        </div>

        {/* Functional Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onGenerate}
            disabled={!hasImage || isAnalyzing || isEnhancing}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl studio-btn-luxury text-white text-xs sm:text-sm font-semibold disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
          >
            {isAnalyzing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Wand2 className="w-4 h-4 text-[#f5e3be]" />
            )}
            <span>{isAnalyzing ? 'Analyzing Image...' : 'Analyze Image'}</span>
          </button>

          <button
            type="button"
            onClick={onRegenerate}
            disabled={!hasImage || isAnalyzing || isEnhancing}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl studio-btn-silver text-slate-800 dark:text-slate-200 text-xs font-medium disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
            <span>New Variation</span>
          </button>

          <button
            type="button"
            onClick={onEnhancePrompt}
            disabled={!analysis || isAnalyzing || isEnhancing}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-violet-400/35 bg-violet-500/12 text-violet-700 dark:text-violet-200 text-xs font-medium hover:bg-violet-500/20 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isEnhancing ? 'Refining...' : 'Refine Prompt'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadFullPackage}
            disabled={!analysis || isAnalyzing}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl studio-btn-silver text-slate-800 dark:text-slate-200 text-xs font-medium disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download All</span>
          </button>

          <button
            type="button"
            onClick={onToggleFavorite}
            disabled={!analysis || isAnalyzing}
            className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-medium disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isFavorite
                ? 'border-rose-400/50 bg-rose-500/15 text-rose-500 dark:text-rose-300'
                : 'studio-btn-silver text-slate-700 dark:text-slate-200'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} />
            <span>{isFavorite ? 'Saved' : 'Favorite'}</span>
          </button>

          <button
            type="button"
            onClick={onClearWorkspace}
            disabled={(!hasImage && !analysis) || isAnalyzing}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl studio-btn-silver text-slate-700 dark:text-slate-300 text-xs font-medium hover:text-rose-500 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer ml-auto"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>

        {/* Genuine Real-Time Gemini Vision Inspection State */}
        {isAnalyzing && (
          <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-2 font-medium text-blue-600 dark:text-[#f3dbb0]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{analysisStage}</span>
              </span>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {analysisPhase === 'preparing'
                  ? '1/3 · Image Prepared'
                  : analysisPhase === 'saving'
                  ? '3/3 · Storing Result'
                  : '2/3 · Gemini Vision Processing'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ANALYSIS_DIMENSIONS.map((dim) => (
                <div
                  key={dim}
                  className="flex items-center gap-2 rounded-lg bg-slate-100/80 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 px-3 py-2 text-xs text-slate-700 dark:text-slate-300"
                >
                  {analysisPhase === 'saving' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  ) : (
                    <Loader2 className="w-3.5 h-3.5 text-blue-500 dark:text-[#e5c585] animate-spin shrink-0" />
                  )}
                  <span className="truncate">{dim}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {analysisError && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 p-4 flex items-start gap-3 text-sm text-amber-900 dark:text-amber-100"
        >
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold mb-0.5">Vision Analysis Notice</p>
            <p className="text-xs sm:text-sm text-amber-800 dark:text-amber-200/90">
              {analysisError}
            </p>
          </div>
        </div>
      )}

      {/* Results Area */}
      {!analysis && !isAnalyzing ? (
        <div className="rounded-2xl studio-panel-3d p-6 sm:p-8">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-2">
            {hasImage ? 'Image Ready for Analysis' : 'Luxury Prompt Architecture Output'}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
            {hasImage
              ? 'Your image is displayed in the 3D frame. Click Analyze Image to run real Gemini Vision analysis and construct your master recreation prompt plus 5 specialized prompt variations.'
              : 'Upload an image on the left, then click Analyze Image to extract subject, composition, lighting, materials, camera perspective, and a complete prompt suite.'}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Master Recreation Prompt</span>
            <span aria-hidden="true">·</span>
            <span>Realistic Prompt</span>
            <span aria-hidden="true">·</span>
            <span>Cinematic Prompt</span>
            <span aria-hidden="true">·</span>
            <span>3D Prompt</span>
            <span aria-hidden="true">·</span>
            <span>Short Prompt</span>
            <span aria-hidden="true">·</span>
            <span>Negative Prompt</span>
          </div>
        </div>
      ) : analysis ? (
        <div className="space-y-5 animate-reveal-up">
          {/* Completion Confirmation Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
            <span className="inline-flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Gemini Vision Analysis Complete — Ready to copy or download</span>
            </span>
            {onSendToImageGen && (
              <button
                type="button"
                onClick={() =>
                  onSendToImageGen(analysis.detailedPrompt, analysis.negativePrompt)
                }
                className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-[#f3dbb0] hover:underline cursor-pointer whitespace-nowrap shrink-0"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Send to Image Generator</span>
              </button>
            )}
          </div>

          {/* MASTER RECREATION PROMPT — Visually Prominent */}
          <div className="rounded-2xl studio-panel-master p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono tracking-[0.2em] text-amber-700 dark:text-[#e5c585]">
                  PRIMARY OUTPUT
                </p>
                <h3 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  MASTER RECREATION PROMPT
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 mr-1">
                  {masterWords} words
                </span>
                <button
                  type="button"
                  onClick={() => copyText(analysis.detailedPrompt, 'master')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl studio-btn-luxury text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedField === 'master' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#f5e3be]" />
                  )}
                  <span>{copiedField === 'master' ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      `${baseName}-master-prompt.txt`,
                      analysis.detailedPrompt
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl studio-btn-silver text-slate-800 dark:text-slate-100 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
              </div>
            </div>

            <textarea
              value={analysis.detailedPrompt}
              onChange={(e) =>
                onAnalysisChange({ ...analysis, detailedPrompt: e.target.value })
              }
              rows={5}
              aria-label="Master Recreation Prompt"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/85 dark:bg-[#050814] px-4 py-3 text-sm sm:text-[15px] text-slate-900 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#e5c585]/45 resize-y"
            />
          </div>

          {/* 5 Specialized Prompt Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {VARIANT_CARDS.map((card, idx) => {
              const value = analysis[card.key] || '';
              return (
                <div
                  key={card.key}
                  className={`rounded-2xl studio-panel-3d p-4 sm:p-5 flex flex-col justify-between gap-3 animate-reveal-up ${
                    card.key === 'negativePrompt' ? 'md:col-span-2' : ''
                  }`}
                  style={{ animationDelay: `${idx * 45}ms` }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-xs sm:text-sm font-bold tracking-wider text-slate-900 dark:text-[#f3dbb0]">
                      {card.title}
                    </h4>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyText(value, card.key)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg studio-btn-silver text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                      >
                        {copiedField === card.key ? (
                          <Check className="w-3 h-3 text-emerald-500" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedField === card.key ? 'Copied' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(`${baseName}-${card.fileSuffix}.txt`, value)
                        }
                        aria-label={`Download ${card.title}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg studio-btn-silver text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-3 h-3" />
                        <span>Download</span>
                      </button>
                    </div>
                  </div>

                  <p
                    className={`text-xs sm:text-sm text-slate-700 dark:text-slate-200/95 leading-relaxed ${
                      card.mono ? 'font-mono text-xs' : ''
                    }`}
                  >
                    {value}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Photography Style, Camera Settings & Visual Description */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl studio-panel-3d p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-slate-900 dark:text-white">
                  <Palette className="w-4 h-4 text-blue-500 dark:text-[#e5c585]" />
                  Photography Style
                </span>
                <button
                  type="button"
                  onClick={() => copyText(analysis.photographyStyle, 'style')}
                  className="text-xs text-slate-500 hover:text-blue-500 dark:hover:text-[#e5c585] cursor-pointer"
                >
                  {copiedField === 'style' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {analysis.photographyStyle}
              </p>
            </div>

            <div className="rounded-2xl studio-panel-3d p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-slate-900 dark:text-white">
                  <Camera className="w-4 h-4 text-blue-500 dark:text-[#e5c585]" />
                  Camera Settings
                </span>
                <button
                  type="button"
                  onClick={() => copyText(analysis.cameraSettings, 'camera')}
                  className="text-xs text-slate-500 hover:text-blue-500 dark:hover:text-[#e5c585] cursor-pointer"
                >
                  {copiedField === 'camera' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="text-xs sm:text-sm font-mono text-slate-700 dark:text-slate-300 leading-relaxed">
                {analysis.cameraSettings}
              </p>
            </div>
          </div>

          <div className="rounded-2xl studio-panel-3d p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Complete Visual Analysis
              </span>
              <button
                type="button"
                onClick={() => copyText(analysis.imageDescription, 'desc')}
                className="text-xs text-slate-500 hover:text-blue-500 dark:hover:text-[#e5c585] cursor-pointer"
              >
                {copiedField === 'desc' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {analysis.imageDescription}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
