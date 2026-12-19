import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Box,
  Camera,
  Check,
  CheckCircle2,
  Clapperboard,
  Copy,
  Download,
  Eraser,
  Film,
  FolderKanban,
  Heart,
  ImagePlus,
  Loader2,
  Palette,
  ScanEye,
  Scissors,
  Sliders,
  Sparkles,
  Video,
  Wand2,
} from 'lucide-react';
import type {
  FocusMode,
  LibraryItem,
  NavSection,
  PromptAnalysis,
  ProvidersStatusResponse,
  UploadedImageInfo,
} from '../types';
import Image3DPreview from './Image3DPreview';
import { ANALYSIS_DIMENSIONS, downloadTextFile } from './PromptResultsPanel';

interface DashboardHomeProps {
  onSelectSection: (section: NavSection) => void;
  onOpenShowcase?: () => void;
  providers: ProvidersStatusResponse | null;
  recentItems: LibraryItem[];
  onLoadItem: (item: LibraryItem) => void;
  favoritesCount: number;
  projectsCount: number;
  hoveredStation: { id: NavSection; label: string } | null;
  effectiveQuality: 'low' | 'balanced' | 'high';
  // Direct Image-to-Prompt workspace props
  imageQueue: UploadedImageInfo[];
  activeImage: UploadedImageInfo | null;
  onSelectImage: (id: string) => void;
  onFilesSelected: (files: File[]) => void;
  onRemoveImage: (id: string) => void;
  activeAnalysis: PromptAnalysis | null;
  onUpdateAnalysis: (updated: PromptAnalysis) => void;
  focusMode: FocusMode;
  onFocusModeChange: (mode: FocusMode) => void;
  isAnalyzing: boolean;
  isEnhancing: boolean;
  analysisStage: string;
  analysisPhase: 'idle' | 'preparing' | 'requesting' | 'saving' | 'completed';
  analysisError: string | null;
  uploadError: string | null;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onAnalyzeImage: () => void;
  onEnhancePrompt: () => void;
  onSendToImageGen: (prompt: string, negative: string) => void;
  animationsEnabled: boolean;
}

const FOCUS_MODES: Array<{ id: FocusMode; label: string }> = [
  { id: 'balanced', label: 'Balanced' },
  { id: 'photorealistic', label: 'Realistic' },
  { id: 'cinematic', label: 'Cinematic' },
  { id: '3d-render', label: '3D Render' },
  { id: 'artistic', label: 'Artistic' },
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

const SUITE_TOOLS: Array<{
  id: NavSection;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  availability: string;
}> = [
  {
    id: 'image-generator',
    title: 'AI Image Generator',
    description:
      'Text-to-image, image-to-image, 1–4 variations, styles, and direct video reference handoff.',
    icon: ImagePlus,
    availability: 'Provider Configurable',
  },
  {
    id: 'storyboard-studio',
    title: 'AI Storyboard Studio',
    description:
      'Build 5s–5m multi-scene storyboards with character/location continuity, camera angles, and voiceover scripts.',
    icon: Clapperboard,
    availability: 'Gemini 4 Active',
  },
  {
    id: 'video-generator',
    title: 'AI Video Generator',
    description:
      'Text/Image-to-Video motion director, 5s–5m multi-scene rendering, Gemini 3.8 TTS audio & FFmpeg stitching.',
    icon: Video,
    availability: 'TTS & Planner Active',
  },
  {
    id: 'video-editor',
    title: 'Video Editing Studio',
    description:
      'Timeline editor with scene reordering, trim controls, transitions, audio tracks, and MP4 export.',
    icon: Scissors,
    availability: 'FFmpeg MP4 Engine',
  },
  {
    id: 'prompt-enhancer',
    title: 'Prompt Studio',
    description:
      '10 precision prompt architects for editorial photography, 3D scenes, products, and lighting.',
    icon: Sparkles,
    availability: 'Gemini 4 Active',
  },
  {
    id: 'image-editor',
    title: 'Image Editor',
    description:
      'Interactive canvas relighting, tonal grading, studio expansion, and before/after comparison.',
    icon: Sliders,
    availability: 'Canvas Engine',
  },
  {
    id: 'background-remover',
    title: 'Background Remover',
    description:
      'Edge-aware subject isolation with luxury studio backdrop replacement and PNG export.',
    icon: Eraser,
    availability: 'Canvas Engine',
  },
  {
    id: 'media-library',
    title: 'Generated Media Library',
    description:
      'Browse, preview, download, or reuse generated images, rendered videos, audio tracks, and storyboards.',
    icon: Film,
    availability: 'IndexedDB Vault',
  },
  {
    id: 'ai-assistant',
    title: 'AI Assistant',
    description:
      'Conversational creative director for prompt tuning, lighting theory, and scene direction.',
    icon: Bot,
    availability: 'Gemini 4 Active',
  },
];

export default function DashboardHome({
  onSelectSection,
  onOpenShowcase,
  providers,
  recentItems,
  onLoadItem,
  favoritesCount,
  projectsCount,
  hoveredStation,
  effectiveQuality,
  imageQueue,
  activeImage,
  onSelectImage,
  onFilesSelected,
  onRemoveImage,
  activeAnalysis,
  onUpdateAnalysis,
  focusMode,
  onFocusModeChange,
  isAnalyzing,
  isEnhancing,
  analysisStage,
  analysisPhase,
  analysisError,
  uploadError,
  isFavorite,
  onToggleFavorite,
  onAnalyzeImage,
  onEnhancePrompt,
  onSendToImageGen,
  animationsEnabled,
}: DashboardHomeProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const qualityLabel =
    effectiveQuality === 'high' ? 'HIGH' : effectiveQuality === 'low' ? 'LOW' : 'MEDIUM';

  const baseName = (activeImage?.fileName || 'pixelmind-prompt').replace(/\.[^/.]+$/, '');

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

  const handleDownloadAll = () => {
    if (!activeAnalysis) return;
    const content = [
      `PIXELMIND AI — GENERATED PROMPT SUITE`,
      `Source Image: ${activeImage?.fileName || 'Uploaded Image'}`,
      `Generated At: ${new Date().toISOString()}`,
      ``,
      `=== MASTER RECREATION PROMPT ===`,
      activeAnalysis.detailedPrompt,
      ``,
      `=== REALISTIC PROMPT ===`,
      activeAnalysis.photorealisticPrompt,
      ``,
      `=== CINEMATIC PROMPT ===`,
      activeAnalysis.cinematicPrompt,
      ``,
      `=== 3D PROMPT ===`,
      activeAnalysis.render3DPrompt,
      ``,
      `=== SHORT PROMPT ===`,
      activeAnalysis.shortPrompt,
      ``,
      `=== NEGATIVE PROMPT ===`,
      activeAnalysis.negativePrompt,
      ``,
      `=== PHOTOGRAPHY STYLE ===`,
      activeAnalysis.photographyStyle,
      ``,
      `=== CAMERA SETTINGS ===`,
      activeAnalysis.cameraSettings,
      ``,
    ].join('\n');
    downloadTextFile(`${baseName}-pixelmind-prompts.txt`, content);
  };

  const masterText = activeAnalysis?.detailedPrompt || '';
  const masterWords = masterText.trim()
    ? masterText.trim().split(/\s+/).filter(Boolean).length
    : 0;

  return (
    <div className="space-y-6 studio-perspective">
      {/* Compact Studio Summary Strip with Instant Return to Full-Screen 3D Showcase */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl studio-panel-3d text-xs">
        <div className="flex flex-wrap items-center gap-3 text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-900 dark:text-white">
            <Box className="w-3.5 h-3.5 text-sky-500 dark:text-cyan-300" />
            <span>{providers?.geminiKeyConfigured ? 'Gemini Vision Active' : 'API Key Needed'}</span>
          </span>
          <span className="text-slate-400" aria-hidden="true">·</span>
          <span className="tabular-nums">{recentItems.length} Creations</span>
          <span className="text-slate-400" aria-hidden="true">·</span>
          <span className="tabular-nums">{projectsCount} Projects</span>
          <span className="text-slate-400" aria-hidden="true">·</span>
          <span className="tabular-nums">{favoritesCount} Favorites</span>
        </div>
        <div className="flex items-center gap-3">
          {onOpenShowcase && (
            <button
              type="button"
              onClick={onOpenShowcase}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-violet-400/40 bg-violet-500/15 hover:bg-violet-500/25 text-violet-700 dark:text-violet-200 font-medium transition-colors cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              <span>3D Showcase</span>
            </button>
          )}
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            3D Quality: {qualityLabel}
          </span>
        </div>
      </div>

      {/* 2. CENTRAL DIRECT IMAGE-TO-PROMPT WORKSPACE (Upload -> Preview -> Analyze Image -> Master & Variant Prompts) */}
      <section id="pixelmind-workspace" aria-label="Image to Prompt Workspace" className="space-y-6 scroll-mt-20">
        <div className="rounded-2xl studio-panel-master p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 dark:border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#e5c585]/25 via-blue-600/20 to-violet-600/20 border border-[#e5c585]/45 flex items-center justify-center text-amber-700 dark:text-[#f3dbb0]">
                <ScanEye className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  Direct Image-to-Prompt Studio
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Step 1: Upload image · Step 2: Click Analyze Image · Step 3: Copy your recreation prompts
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectSection('image-to-prompt')}
              className="text-xs font-medium text-blue-600 dark:text-[#e5c585] hover:underline cursor-pointer whitespace-nowrap"
            >
              Advanced Prompt Options →
            </button>
          </div>

          {/* Step 1 & 2: Upload Panel + Immediate Preview */}
          <Image3DPreview
            queue={imageQueue}
            activeImageId={activeImage?.id ?? null}
            onSelectImage={onSelectImage}
            onFilesSelected={onFilesSelected}
            onRemoveImage={onRemoveImage}
            isAnalyzing={isAnalyzing}
            analysisStage={analysisStage}
            uploadError={uploadError}
            animationsEnabled={animationsEnabled}
          />

          {/* Step 3 & 4: Focus Selector + Prominent Analyze Image CTA */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-2 border-t border-slate-200/70 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1.5">
                Output Style:
              </span>
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10">
                {FOCUS_MODES.map((mode) => {
                  const active = focusMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => onFocusModeChange(mode.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                        active
                          ? 'bg-white dark:bg-blue-600/25 text-slate-900 dark:text-white shadow-sm border border-slate-200/80 dark:border-[#e5c585]/40'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onAnalyzeImage}
                disabled={!activeImage || isAnalyzing || isEnhancing}
                className="inline-flex items-center justify-center gap-2.5 px-7 py-3 rounded-xl studio-btn-luxury text-white text-sm font-semibold disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer min-h-[46px] w-full sm:w-auto"
              >
                {isAnalyzing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Wand2 className="w-4 h-4 text-[#f5e3be]" />
                )}
                <span>{isAnalyzing ? 'Analyzing Image...' : 'Analyze Image'}</span>
              </button>
            </div>
          </div>

          {/* Step 5: Genuine Live Gemini Vision Analysis Stages (Never Faked) */}
          {isAnalyzing && (
            <div className="rounded-xl bg-slate-100/90 dark:bg-[#050814] border border-blue-500/25 dark:border-[#e5c585]/30 p-4 sm:p-5 space-y-3 animate-reveal-up">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-2 font-semibold text-blue-700 dark:text-[#f3dbb0]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{analysisStage}</span>
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {analysisPhase === 'preparing'
                    ? 'Stage 1 of 3 · Image Prepared'
                    : analysisPhase === 'saving'
                    ? 'Stage 3 of 3 · Saving Prompt Package'
                    : 'Stage 2 of 3 · Live Gemini Vision API'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {ANALYSIS_DIMENSIONS.map((dim) => (
                  <div
                    key={dim}
                    className="flex items-center gap-2 rounded-lg bg-white/80 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 px-3 py-2 text-xs text-slate-700 dark:text-slate-200"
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

          {analysisError && (
            <div
              role="alert"
              className="rounded-xl border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 p-4 flex items-start gap-3 text-sm text-amber-900 dark:text-amber-100"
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
        </div>

        {/* Step 6 & 7: Direct Generated Prompt Results Directly Below Uploaded Image & Analysis Section */}
        {activeAnalysis && !isAnalyzing && (
          <div className="space-y-5 animate-reveal-up">
            {/* Completion Success Bar */}
            <div className="rounded-2xl studio-panel-3d border-emerald-500/35 px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>
                  Analysis Complete — Recreation prompts generated from your image
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onEnhancePrompt}
                  disabled={isEnhancing}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-violet-400/35 bg-violet-500/12 text-xs font-medium text-violet-700 dark:text-violet-200 hover:bg-violet-500/20 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isEnhancing ? 'Refining...' : 'Refine Master Prompt'}</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleFavorite}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap ${
                    isFavorite
                      ? 'border-rose-400/50 bg-rose-500/15 text-rose-500 dark:text-rose-300'
                      : 'studio-btn-silver text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} />
                  <span>{isFavorite ? 'Saved' : 'Save Result'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadAll}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg studio-btn-silver text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download All</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSendToImageGen(
                      activeAnalysis.detailedPrompt,
                      activeAnalysis.negativePrompt
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg studio-btn-luxury text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#f5e3be]" />
                  <span>Use in Image Generator</span>
                </button>
              </div>
            </div>

            {/* MASTER RECREATION PROMPT — Visually Prominent */}
            <div className="rounded-2xl studio-panel-master p-5 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-mono tracking-[0.22em] text-amber-700 dark:text-[#e5c585]">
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
                    onClick={() => copyText(activeAnalysis.detailedPrompt, 'master')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl studio-btn-luxury text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 min-h-[38px]"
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
                        activeAnalysis.detailedPrompt
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl studio-btn-silver text-slate-800 dark:text-slate-100 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 min-h-[38px]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                </div>
              </div>

              <textarea
                value={activeAnalysis.detailedPrompt}
                onChange={(e) =>
                  onUpdateAnalysis({ ...activeAnalysis, detailedPrompt: e.target.value })
                }
                rows={4}
                aria-label="Master Recreation Prompt"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/90 dark:bg-[#050814] px-4 py-3 text-sm sm:text-[15px] text-slate-900 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#e5c585]/45 resize-y"
              />
            </div>

            {/* 5 Prompt Variant Glass Panels */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {VARIANT_CARDS.map((card, idx) => {
                const value = activeAnalysis[card.key] || '';
                return (
                  <div
                    key={card.key}
                    className={`rounded-2xl studio-panel-3d p-4 sm:p-5 flex flex-col justify-between gap-3 animate-reveal-up ${
                      card.key === 'negativePrompt' ? 'md:col-span-2 lg:col-span-2' : ''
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

            {/* Camera & Photography Metadata */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl studio-panel-3d p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-slate-900 dark:text-white">
                    <Palette className="w-4 h-4 text-blue-500 dark:text-[#e5c585]" />
                    Photography Style
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(activeAnalysis.photographyStyle, 'style')}
                    className="text-xs text-slate-500 hover:text-blue-500 dark:hover:text-[#e5c585] cursor-pointer"
                  >
                    {copiedField === 'style' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {activeAnalysis.photographyStyle}
                </p>
              </div>

              <div className="rounded-2xl studio-panel-3d p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-slate-900 dark:text-white">
                    <Camera className="w-4 h-4 text-blue-500 dark:text-[#e5c585]" />
                    Camera Settings
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(activeAnalysis.cameraSettings, 'camera')}
                    className="text-xs text-slate-500 hover:text-blue-500 dark:hover:text-[#e5c585] cursor-pointer"
                  >
                    {copiedField === 'camera' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="text-xs sm:text-sm font-mono text-slate-700 dark:text-slate-300 leading-relaxed">
                  {activeAnalysis.cameraSettings}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 3. PRESERVED CREATIVE SUITE TOOLS DOCK */}
      <section className="space-y-4">
        <div className="flex items-center justify-between studio-panel-3d rounded-xl px-4 py-3">
          <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            Creative Studio Suite
          </h2>
          <button
            type="button"
            onClick={() => onSelectSection('settings')}
            className="text-xs font-medium text-blue-600 dark:text-[#e5c585] hover:underline cursor-pointer"
          >
            Graphics & Providers →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 studio-perspective">
          {SUITE_TOOLS.map((mod) => {
            const Icon = mod.icon;
            const isLabHighlighted = hoveredStation?.id === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onSelectSection(mod.id)}
                className={`group text-left rounded-2xl studio-panel-3d studio-card-3d p-5 cursor-pointer flex flex-col justify-between ${
                  isLabHighlighted ? 'border-[#e5c585]/80 ring-1 ring-[#e5c585]/40' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#e5c585]/20 via-blue-600/20 to-violet-600/20 border border-[#e5c585]/35 flex items-center justify-center text-blue-600 dark:text-[#f3dbb0]">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {mod.availability}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1.5 group-hover:text-blue-600 dark:group-hover:text-[#f3dbb0] transition-colors">
                    {mod.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300/85 leading-relaxed">
                    {mod.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between text-xs font-medium text-blue-600 dark:text-[#e5c585]">
                  <span>Open Workspace</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. RECENT STUDIO VAULT */}
      <section className="space-y-4">
        <div className="flex items-center justify-between studio-panel-3d rounded-xl px-4 py-3">
          <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            Recent Studio Creations
          </h2>
          <button
            type="button"
            onClick={() => onSelectSection('projects')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-[#e5c585] hover:underline cursor-pointer"
          >
            <FolderKanban className="w-3.5 h-3.5" />
            <span>Projects & History</span>
          </button>
        </div>

        {recentItems.length === 0 ? (
          <div className="rounded-2xl studio-panel-3d p-8 text-center text-sm text-slate-600 dark:text-slate-300">
            Your analyzed images, canvas edits, and engineered prompts will appear here automatically.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 studio-perspective">
            {recentItems.slice(0, 4).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onLoadItem(item)}
                className="text-left rounded-2xl studio-panel-3d studio-card-3d overflow-hidden cursor-pointer"
              >
                <div className="h-32 bg-slate-100 dark:bg-[#050814] overflow-hidden">
                  {item.thumbnailDataUrl ? (
                    <img
                      src={item.thumbnailDataUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#e5c585]/60">
                      <Sparkles className="w-7 h-7" />
                    </div>
                  )}
                </div>
                <div className="p-3.5">
                  <p className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {item.title}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {item.type} · {new Date(item.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
