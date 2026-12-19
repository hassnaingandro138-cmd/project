import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Columns2,
  Copy,
  Download,
  Film,
  Heart,
  ImagePlus,
  Layers,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { LibraryItem, ProvidersStatusResponse } from '../types';
import { createThumbnailDataUrl, processImageFile } from '../utils/imageHelpers';

interface ImageGeneratorPanelProps {
  providers: ProvidersStatusResponse | null;
  initialPrompt?: string;
  initialNegative?: string;
  onSaveToLibrary: (item: LibraryItem) => Promise<void>;
  onUseAsVideoReference?: (imageDataUrl: string, mimeType: string, name: string, prompt: string) => void;
}

const STYLES = [
  'Photorealistic',
  'Cinematic',
  '3D Render',
  'Product Photography',
  'Portrait',
  'Landscape',
  'Anime & Digital Art',
];

const ASPECT_RATIOS = [
  { id: '1:1', label: '1:1 Square' },
  { id: '16:9', label: '16:9 Landscape' },
  { id: '9:16', label: '9:16 Portrait' },
  { id: '4:5', label: '4:5 Social' },
  { id: '3:2', label: '3:2 Photo' },
];

const QUALITY_LEVELS: Array<{ id: 'standard' | 'high' | 'ultra'; label: string }> = [
  { id: 'standard', label: 'Standard' },
  { id: 'high', label: 'High Detail' },
  { id: 'ultra', label: 'Ultra Studio' },
];

interface GeneratedResultItem {
  id: string;
  url: string;
  prompt: string;
  provider: string;
  aspectRatio: string;
  style: string;
}

export default function ImageGeneratorPanel({
  providers,
  initialPrompt = '',
  initialNegative = '',
  onSaveToLibrary,
  onUseAsVideoReference,
}: ImageGeneratorPanelProps) {
  const refInputRef = useRef<HTMLInputElement | null>(null);

  const [prompt, setPrompt] = useState(initialPrompt);
  const [negativePrompt, setNegativePrompt] = useState(initialNegative);
  const [style, setStyle] = useState('Photorealistic');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [quality, setQuality] = useState<'standard' | 'high' | 'ultra'>('high');
  const [count, setCount] = useState<1 | 2 | 3 | 4>(1);
  const [generationMode, setGenerationMode] = useState<'text-to-image' | 'image-to-image'>('text-to-image');

  const [provider, setProvider] = useState<'huggingface' | 'gemini-image'>(
    providers?.hfTokenConfigured ? 'huggingface' : 'gemini-image'
  );
  const [hfModel, setHfModel] = useState<'black-forest-labs/FLUX.1-schnell' | 'black-forest-labs/FLUX.1-dev'>(
    'black-forest-labs/FLUX.1-schnell'
  );
  const [geminiModel, setGeminiModel] = useState<'gemini-3.1-flash-lite-image' | 'gemini-nano-banana-3'>(
    'gemini-3.1-flash-lite-image'
  );
  const [resolution, setResolution] = useState<'1K' | '2K' | '4K'>('1K');

  const [refImage, setRefImage] = useState<{ dataUrl: string; base64: string; mimeType: string; name: string } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [results, setResults] = useState<GeneratedResultItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (initialPrompt) setPrompt(initialPrompt);
    if (initialNegative) setNegativePrompt(initialNegative);
  }, [initialPrompt, initialNegative]);

  const supportedResolutions: Array<'1K' | '2K' | '4K'> =
    provider === 'gemini-image' && geminiModel === 'gemini-nano-banana-3'
      ? ['1K', '2K', '4K']
      : ['1K'];

  const handleRefUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const processed = await processImageFile(file);
      setRefImage({
        dataUrl: processed.dataUrl,
        base64: processed.base64,
        mimeType: processed.mimeType,
        name: processed.fileName,
      });
      setGenerationMode('image-to-image');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load reference image.');
    }
    e.target.value = '';
  };

  const runImageGeneration = async (overrideCount?: 1 | 2 | 3 | 4, overrideRef?: { dataUrl: string; base64: string; mimeType: string; name: string } | null) => {
    if (!prompt.trim() || isGenerating) return;
    setIsGenerating(true);
    setErrorMsg(null);

    const activeRef = overrideRef !== undefined ? overrideRef : generationMode === 'image-to-image' ? refImage : null;
    const requestedCount = overrideCount ?? count;

    try {
      const res = await fetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          negativePrompt: negativePrompt.trim(),
          style,
          aspectRatio,
          resolution: supportedResolutions.includes(resolution) ? resolution : '1K',
          quality,
          count: requestedCount,
          provider,
          model: provider === 'huggingface' ? hfModel : geminiModel,
          referenceImageBase64: activeRef?.base64,
          referenceMimeType: activeRef?.mimeType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Image generation failed.');
      }

      const returnedList: Array<{ id?: string; imageDataUrl: string; providerUsed?: string }> =
        Array.isArray(data.images) && data.images.length > 0
          ? data.images
          : data.imageDataUrl
            ? [{ id: `${Date.now()}`, imageDataUrl: data.imageDataUrl, providerUsed: data.providerUsed }]
            : [];

      const createdItems: GeneratedResultItem[] = returnedList.map((img, idx) => ({
        id: img.id || `${Date.now()}-${idx}`,
        url: img.imageDataUrl,
        prompt: prompt.trim(),
        provider: img.providerUsed || provider,
        aspectRatio,
        style,
      }));

      if (createdItems.length > 0) {
        setResults((prev) => [...createdItems, ...prev].slice(0, 16));
        setSelectedId(createdItems[0].id);

        for (const item of createdItems) {
          const thumb = await createThumbnailDataUrl(item.url);
          await onSaveToLibrary({
            id: `gen-${item.id}`,
            type: 'generated-image',
            title: `${style}: ${prompt.trim().slice(0, 42)}`,
            createdAt: new Date().toISOString(),
            isFavorite: false,
            thumbnailDataUrl: thumb,
            fullMediaDataUrl: item.url,
            promptText: prompt.trim(),
            negativePrompt: negativePrompt.trim(),
            meta: {
              style,
              aspectRatio,
              quality,
              provider: item.provider,
            },
          });
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate image.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCreateVariations = async (item: GeneratedResultItem) => {
    const b64 = item.url.split(',')[1] || '';
    const mime = item.url.match(/^data:([^;]+);/)?.[1] || 'image/png';
    const nextRef = {
      dataUrl: item.url,
      base64: b64,
      mimeType: mime,
      name: `variation-seed-${item.id}.png`,
    };
    setRefImage(nextRef);
    setGenerationMode('image-to-image');
    await runImageGeneration(2, nextRef);
  };

  const handleDownload = (url: string, id: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = `pixelmind-generated-${id}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSaveFavorite = async (item: GeneratedResultItem) => {
    const thumb = await createThumbnailDataUrl(item.url);
    await onSaveToLibrary({
      id: `fav-gen-${item.id}`,
      type: 'generated-image',
      title: `${item.style}: ${item.prompt.slice(0, 42)}`,
      createdAt: new Date().toISOString(),
      isFavorite: true,
      thumbnailDataUrl: thumb,
      fullMediaDataUrl: item.url,
      promptText: item.prompt,
      negativePrompt: negativePrompt.trim(),
      meta: { style: item.style, aspectRatio: item.aspectRatio, provider: item.provider },
    });
    setSavedIds((prev) => ({ ...prev, [item.id]: true }));
  };

  const handleUseForVideo = (item: GeneratedResultItem) => {
    if (!onUseAsVideoReference) return;
    const mime = item.url.match(/^data:([^;]+);/)?.[1] || 'image/png';
    onUseAsVideoReference(item.url, mime, `generated-${item.id}.png`, item.prompt);
  };

  const selectedItem = results.find((r) => r.id === selectedId) || results[0] || null;
  const providerConfigured =
    provider === 'huggingface' ? Boolean(providers?.hfTokenConfigured) : false;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            AI Image Generator
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Text-to-image, image-to-image reference synthesis, multi-variation batches, and instant video reference handoff.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10">
          <button
            type="button"
            onClick={() => setGenerationMode('text-to-image')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              generationMode === 'text-to-image'
                ? 'bg-white dark:bg-blue-600/25 text-slate-900 dark:text-white border border-slate-200 dark:border-[#e5c585]/40'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Text-to-Image
          </button>
          <button
            type="button"
            onClick={() => setGenerationMode('image-to-image')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              generationMode === 'image-to-image'
                ? 'bg-white dark:bg-blue-600/25 text-slate-900 dark:text-white border border-slate-200 dark:border-[#e5c585]/40'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Image-to-Image / Reference
          </button>
        </div>
      </div>

      {!providerConfigured && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-100">
          <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Image Synthesis Provider Setup</p>
            <p className="text-amber-800 dark:text-amber-200/90 leading-relaxed">
              Gemini image synthesis (<code className="font-mono text-xs">gemini-3.1-flash-lite-image</code>,{' '}
              <code className="font-mono text-xs">gemini-nano-banana-3</code>) requires a billing-enabled{' '}
              <code className="font-mono text-xs">GEMINI_API_KEY</code>. For free open-source image synthesis, add a free Hugging Face token to{' '}
              <code className="font-mono text-xs">HF_API_TOKEN</code> in server Secrets to unlock{' '}
              <code className="font-mono text-xs">FLUX.1-schnell</code> &amp; <code className="font-mono text-xs">FLUX.1-dev</code>. PIXELMIND AI never shows fake generated images.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls */}
        <div className="lg:col-span-5 rounded-2xl studio-panel-3d p-5 space-y-4 h-fit">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Generation Prompt
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              placeholder="Describe subject, composition, camera lens, lighting, materials, and mood..."
              className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Negative Prompt
            </label>
            <input
              type="text"
              value={negativePrompt}
              onChange={(e) => setNegativePrompt(e.target.value)}
              placeholder="blurry, distorted anatomy, watermark, extra limbs, low contrast..."
              className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-3.5 py-2 text-xs sm:text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            />
          </div>

          {/* Style Presets */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Style Preset
            </label>
            <div className="flex flex-wrap gap-1.5">
              {STYLES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStyle(s)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                    style === s
                      ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-700 dark:text-cyan-200'
                      : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-cyan-500/35'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Aspect Ratios */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Aspect Ratio &amp; Format
            </label>
            <div className="flex flex-wrap gap-1.5">
              {ASPECT_RATIOS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setAspectRatio(r.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                    aspectRatio === r.id
                      ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-700 dark:text-cyan-200'
                      : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* Provider, Model, Resolution */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                AI Model Provider
              </label>
              <select
                value={provider === 'huggingface' ? hfModel : geminiModel}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.startsWith('black-forest-labs/')) {
                    setProvider('huggingface');
                    setHfModel(val as 'black-forest-labs/FLUX.1-schnell' | 'black-forest-labs/FLUX.1-dev');
                  } else {
                    setProvider('gemini-image');
                    setGeminiModel(val as 'gemini-3.1-flash-lite-image' | 'gemini-nano-banana-3');
                  }
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="black-forest-labs/FLUX.1-schnell">HF FLUX.1-schnell (Free BYOK)</option>
                <option value="black-forest-labs/FLUX.1-dev">HF FLUX.1-dev (Free BYOK)</option>
                <option value="gemini-3.1-flash-lite-image">Gemini 3.1 Flash Lite Image (Paid)</option>
                <option value="gemini-nano-banana-3">Nano Banana 3 (Paid 1K–4K)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Resolution
              </label>
              <select
                value={supportedResolutions.includes(resolution) ? resolution : '1K'}
                onChange={(e) => setResolution(e.target.value as '1K' | '2K' | '4K')}
                className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                {supportedResolutions.map((resOpt) => (
                  <option key={resOpt} value={resOpt}>
                    {resOpt} Resolution
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quality + Number of Images */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Quality Preset
              </label>
              <select
                value={quality}
                onChange={(e) => setQuality(e.target.value as 'standard' | 'high' | 'ultra')}
                className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                {QUALITY_LEVELS.map((q) => (
                  <option key={q.id} value={q.id}>{q.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Images / Variations
              </label>
              <div className="flex gap-1">
                {([1, 2, 3, 4] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setCount(n)}
                    className={`flex-1 py-2 rounded-lg text-xs font-mono border cursor-pointer ${
                      count === n
                        ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-700 dark:text-cyan-200 font-bold'
                        : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Reference Image Upload */}
          <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 space-y-2">
            <input
              ref={refInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleRefUpload}
              className="hidden"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-600 dark:text-slate-400">
                Reference Image (Image-to-Image)
              </span>
              {refImage ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-cyan-600 dark:text-cyan-300 truncate max-w-[140px]">
                    {refImage.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRefImage(null)}
                    className="text-rose-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => refInputRef.current?.click()}
                  className="text-xs font-medium text-cyan-600 dark:text-cyan-300 hover:underline cursor-pointer"
                >
                  Upload Reference
                </button>
              )}
            </div>
            {refImage && (
              <img
                src={refImage.dataUrl}
                alt={refImage.name}
                className="h-24 w-full object-cover rounded-xl border border-slate-200 dark:border-white/10"
              />
            )}
          </div>

          <button
            type="button"
            onClick={() => runImageGeneration()}
            disabled={!prompt.trim() || isGenerating}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl studio-btn-luxury text-white text-sm font-semibold disabled:opacity-45 cursor-pointer"
          >
            <ImagePlus className="w-4 h-4 text-[#f5e3be]" />
            <span>
              {isGenerating
                ? `Synthesizing ${count} ${count === 1 ? 'Image' : 'Variations'}...`
                : `Generate ${count} ${count === 1 ? 'Image' : 'Variations'}`}
            </span>
          </button>

          {errorMsg && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Preview & Multi-Variation Grid */}
        <div className="lg:col-span-7 space-y-4">
          {results.length === 0 ? (
            <div className="rounded-2xl studio-panel-3d min-h-[450px] flex flex-col items-center justify-center p-8 text-center">
              <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center text-cyan-500 mb-4">
                <Sparkles className="w-7 h-7" />
              </div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-2">
                Generated Image Canvas
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md">
                Configure a supported provider (<code className="font-mono text-xs">HF_API_TOKEN</code> or billing-enabled{' '}
                <code className="font-mono text-xs">GEMINI_API_KEY</code>) to synthesize single shots or multi-variation batches and hand them directly into the AI Video Studio.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl studio-panel-3d p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Output Preview ({results.length} generated)
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {results.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setCompareMode((p) => !p)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                        compareMode
                          ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                          : 'border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Columns2 className="w-3.5 h-3.5" />
                      <span>{compareMode ? 'Single View' : 'Compare Variations'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => runImageGeneration()}
                    disabled={isGenerating}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Regenerate</span>
                  </button>
                </div>
              </div>

              <div className={compareMode && results.length > 1 ? 'grid grid-cols-1 sm:grid-cols-2 gap-4' : 'space-y-4'}>
                {(compareMode ? results.slice(0, 4) : selectedItem ? [selectedItem] : []).map((item) => (
                  <div key={item.id} className="space-y-3 rounded-xl border border-slate-200/70 dark:border-white/10 p-3 bg-slate-50/40 dark:bg-black/20">
                    <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-950">
                      <img
                        src={item.url}
                        alt={item.prompt}
                        referrerPolicy="no-referrer"
                        className="w-full max-h-[420px] object-contain mx-auto"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {item.provider} · {item.aspectRatio}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {onUseAsVideoReference && (
                          <button
                            type="button"
                            onClick={() => handleUseForVideo(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/40 text-violet-700 dark:text-violet-200 font-medium cursor-pointer"
                          >
                            <Film className="w-3.5 h-3.5" />
                            <span>Use as Video Ref</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCreateVariations(item)}
                          disabled={isGenerating}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>Variations</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveFavorite(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <Heart className={`w-3.5 h-3.5 ${savedIds[item.id] ? 'fill-rose-500 text-rose-500' : ''}`} />
                          <span>{savedIds[item.id] ? 'Saved' : 'Save'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => navigator.clipboard?.writeText(item.prompt)}
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 cursor-pointer"
                          title="Copy prompt"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(item.url, item.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-700 dark:text-cyan-200 font-medium cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Variation Thumbnail Strip */}
              {results.length > 1 && (
                <div className="pt-2 border-t border-slate-200/70 dark:border-white/10">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                    Session Variations
                  </p>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {results.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(r.id);
                          setCompareMode(false);
                        }}
                        className={`rounded-lg overflow-hidden border h-16 cursor-pointer ${
                          selectedItem?.id === r.id
                            ? 'border-[#e5c585] ring-2 ring-[#e5c585]/40'
                            : 'border-slate-200 dark:border-white/10 opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img src={r.url} alt={r.prompt} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
