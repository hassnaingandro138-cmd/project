import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Clapperboard,
  Film,
  ImagePlus,
  Loader2,
  Music,
  Plus,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {
  AudioTrackConfig,
  LibraryItem,
  SceneTransitionType,
  StoryboardProduction,
  VideoFormatCategory,
  VideoSceneItem,
  VideoTargetDurationSec,
} from '../types';
import { processImageFile } from '../utils/imageHelpers';

interface StoryboardStudioPanelProps {
  defaultLanguage: string;
  onSaveToLibrary: (item: LibraryItem) => Promise<void>;
  onSendToVideoStudio: (production: StoryboardProduction) => void;
}

const DURATION_OPTIONS: Array<{ sec: VideoTargetDurationSec; label: string }> = [
  { sec: 5, label: '5s Clip' },
  { sec: 10, label: '10s Short' },
  { sec: 15, label: '15s Reel' },
  { sec: 30, label: '30s Promo' },
  { sec: 60, label: '60s Spot' },
  { sec: 120, label: '2 Min Film' },
  { sec: 300, label: '5 Min Feature' },
];

const FORMAT_MODES: Array<{ id: VideoFormatCategory; label: string }> = [
  { id: 'cinematic', label: 'Cinematic Film' },
  { id: 'product-ad', label: 'Product Ad' },
  { id: 'story', label: 'Story Narrative' },
  { id: 'social', label: 'Social Short' },
  { id: 'promo', label: 'Brand Promo' },
  { id: 'short-film', label: 'Short Film' },
];

const VISUAL_STYLES = [
  'Cinematic Anamorphic',
  'Photorealistic 4K',
  'Unreal 3D Render',
  'Luxury Commercial',
  'Sci-Fi Futuristic',
  'Anime & Digital Art',
];

const DEFAULT_AUDIO: AudioTrackConfig = {
  voiceEnabled: true,
  voiceModel: 'gemini-3.8-flash-lite-tts',
  voiceStyle: 'Warm, cinematic film narrator',
  voiceName: 'Kore',
  language: 'en-US',
  voiceScript: '',
  voiceVolume: 1.0,
  musicEnabled: true,
  musicSource: 'procedural-sfx',
  musicPrompt: 'Cinematic ambient synth pad with deep orchestral swell',
  sfxPreset: 'sub-bass-drone',
  musicVolume: 0.35,
};

export default function StoryboardStudioPanel({
  defaultLanguage,
  onSaveToLibrary,
  onSendToVideoStudio,
}: StoryboardStudioPanelProps) {
  const refInputRef = useRef<HTMLInputElement | null>(null);

  const [idea, setIdea] = useState('');
  const [format, setFormat] = useState<VideoFormatCategory>('cinematic');
  const [visualStyle, setVisualStyle] = useState('Cinematic Anamorphic');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1'>('16:9');
  const [targetDurationSec, setTargetDurationSec] = useState<VideoTargetDurationSec>(30);
  const [language, setLanguage] = useState(defaultLanguage || 'English');
  const [refImage, setRefImage] = useState<{ dataUrl: string; base64: string; mimeType: string; name: string } | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [production, setProduction] = useState<StoryboardProduction | null>(null);
  const [isTestingVoice, setIsTestingVoice] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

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
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load reference image.');
    }
    e.target.value = '';
  };

  const handleGenerateStoryboard = async () => {
    if (!idea.trim() || isGenerating) return;
    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/storyboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea: idea.trim(),
          targetDurationSec,
          format,
          visualStyle,
          aspectRatio,
          language,
          referenceImageBase64: refImage?.base64,
          referenceMimeType: refImage?.mimeType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to generate AI storyboard.');
      }

      const scenes: VideoSceneItem[] = Array.isArray(data.scenes)
        ? data.scenes.map((sc: Record<string, unknown>, idx: number) => ({
            id: `sb-scene-${Date.now()}-${idx}`,
            title: String(sc.title || `Scene ${idx + 1}`),
            prompt: String(sc.prompt || ''),
            cameraAngle: String(sc.cameraAngle || 'Medium Wide Eye-Level'),
            cameraMovement: String(sc.cameraMovement || 'Slow Dolly In'),
            motionIntensity: 'moderate',
            lighting: String(sc.lighting || 'Volumetric key and rim light'),
            transition: (['cut', 'crossfade', 'fade'].includes(String(sc.transition))
              ? String(sc.transition)
              : 'crossfade') as SceneTransitionType,
            voiceoverLine: String(sc.voiceoverLine || ''),
            durationSec: Math.max(3, Math.min(15, Number(sc.durationSec) || 8)),
            clipStatus: 'pending',
          }))
        : [];

      const nextProd: StoryboardProduction = {
        id: `prod-${Date.now()}`,
        title: String(data.title || idea.trim().slice(0, 48)),
        idea: idea.trim(),
        format,
        visualStyle,
        aspectRatio,
        targetDurationSec,
        storyConcept: String(data.storyConcept || ''),
        characterBible: String(data.characterBible || ''),
        locationBible: String(data.locationBible || ''),
        musicSuggestion: String(data.musicSuggestion || ''),
        voiceoverScript: String(data.voiceoverScript || ''),
        scenes,
        audio: {
          ...DEFAULT_AUDIO,
          voiceScript: String(data.voiceoverScript || ''),
          musicPrompt: String(data.musicSuggestion || DEFAULT_AUDIO.musicPrompt),
        },
        updatedAt: new Date().toISOString(),
      };
      setProduction(nextProd);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach AI Storyboard Director.');
    } finally {
      setIsGenerating(false);
    }
  };

  const updateProduction = (patch: Partial<StoryboardProduction>) => {
    setProduction((prev) => (prev ? { ...prev, ...patch, updatedAt: new Date().toISOString() } : prev));
  };

  const updateScene = (sceneId: string, patch: Partial<VideoSceneItem>) => {
    setProduction((prev) =>
      prev
        ? {
            ...prev,
            scenes: prev.scenes.map((s) => (s.id === sceneId ? { ...s, ...patch } : s)),
            updatedAt: new Date().toISOString(),
          }
        : prev
    );
  };

  const addEmptyScene = () => {
    if (!production) return;
    const newScene: VideoSceneItem = {
      id: `sb-scene-${Date.now()}`,
      title: `Scene ${production.scenes.length + 1}`,
      prompt: `${production.characterBible ? production.characterBible + '. ' : ''}Continue action in ${production.locationBible || 'matching environment'}.`,
      cameraAngle: 'Wide Tracking Shot',
      cameraMovement: 'Slow Orbit',
      motionIntensity: 'moderate',
      lighting: 'Consistent golden-hour rim light',
      transition: 'crossfade',
      voiceoverLine: '',
      durationSec: 8,
      clipStatus: 'pending',
    };
    updateProduction({ scenes: [...production.scenes, newScene] });
  };

  const removeScene = (sceneId: string) => {
    if (!production || production.scenes.length <= 1) return;
    updateProduction({ scenes: production.scenes.filter((s) => s.id !== sceneId) });
  };

  const handleGenerateVoiceoverPreview = async () => {
    if (!production?.voiceoverScript.trim() || isTestingVoice) return;
    setIsTestingVoice(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/generate-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'voiceover',
          text: production.voiceoverScript,
          voice: production.audio.voiceName,
          voiceStyle: production.audio.voiceStyle,
          voiceModel: production.audio.voiceModel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Voiceover generation failed.');
      updateProduction({
        audio: {
          ...production.audio,
          voiceEnabled: true,
          voiceAudioUrl: data.mediaUrl,
        },
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate voiceover preview.');
    } finally {
      setIsTestingVoice(false);
    }
  };

  const handleSaveStoryboard = async () => {
    if (!production) return;
    await onSaveToLibrary({
      id: `sb-${production.id}`,
      type: 'storyboard',
      title: production.title,
      createdAt: new Date().toISOString(),
      isFavorite: true,
      promptText: production.storyConcept,
      storyboardData: production,
      meta: {
        format: production.format,
        duration: `${production.targetDurationSec}s`,
        scenes: String(production.scenes.length),
      },
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const totalPlannedSec = production
    ? production.scenes.reduce((sum, s) => sum + (Number(s.durationSec) || 0), 0)
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            AI Storyboard Studio
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Turn any idea into a structured multi-scene production bible with character continuity, camera choreography, lighting direction, music cues, and voiceover script.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Concept & Production Parameters */}
        <div className="lg:col-span-4 rounded-2xl studio-panel-3d p-5 space-y-4 h-fit">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Story Idea / Creative Brief
            </label>
            <textarea
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              rows={4}
              placeholder="e.g. A lone astronaut in a silver suit discovers an ancient glowing glass monolith beneath a frozen ocean..."
              className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Production Format
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {FORMAT_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setFormat(m.id)}
                  className={`px-2.5 py-2 rounded-lg text-xs font-medium border text-left cursor-pointer ${
                    format === m.id
                      ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-700 dark:text-cyan-200'
                      : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Target Video Duration
            </label>
            <div className="flex flex-wrap gap-1.5">
              {DURATION_OPTIONS.map((d) => (
                <button
                  key={d.sec}
                  type="button"
                  onClick={() => setTargetDurationSec(d.sec)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                    targetDurationSec === d.sec
                      ? 'bg-blue-600/25 border-[#e5c585]/60 text-slate-900 dark:text-[#f3dbb0] font-semibold'
                      : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Visual Style</label>
              <select
                value={visualStyle}
                onChange={(e) => setVisualStyle(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-2.5 py-2 text-slate-900 dark:text-slate-100"
              >
                {VISUAL_STYLES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Aspect Ratio</label>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as '16:9' | '9:16' | '1:1')}
                className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-2.5 py-2 text-slate-900 dark:text-slate-100"
              >
                <option value="16:9">16:9 Widescreen</option>
                <option value="9:16">9:16 Vertical</option>
                <option value="1:1">1:1 Square</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Script Language
            </label>
            <input
              type="text"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          {/* Optional Reference Image */}
          <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between text-xs">
            <input
              ref={refInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleRefUpload}
              className="hidden"
            />
            <span className="text-slate-500 dark:text-slate-400">Character / Scene Ref</span>
            {refImage ? (
              <div className="flex items-center gap-2">
                <span className="text-cyan-500 truncate max-w-[120px]">{refImage.name}</span>
                <button type="button" onClick={() => setRefImage(null)} className="text-rose-500 cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => refInputRef.current?.click()}
                className="inline-flex items-center gap-1 text-cyan-600 dark:text-cyan-300 hover:underline cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Upload Image</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleGenerateStoryboard}
            disabled={!idea.trim() || isGenerating}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl studio-btn-luxury text-white text-sm font-semibold disabled:opacity-45 cursor-pointer"
          >
            {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#f5e3be]" />}
            <span>{isGenerating ? 'Directing Storyboard...' : 'Generate Full Storyboard'}</span>
          </button>

          {errorMsg && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Right: Editable Storyboard & Continuity Bible */}
        <div className="lg:col-span-8 space-y-5">
          {!production ? (
            <div className="rounded-2xl studio-panel-3d min-h-[460px] flex flex-col items-center justify-center p-8 text-center">
              <div className="w-14 h-14 rounded-2xl bg-blue-500/10 border border-[#e5c585]/35 flex items-center justify-center text-[#e5c585] mb-4">
                <Clapperboard className="w-7 h-7" />
              </div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-2">
                AI Storyboard &amp; Continuity Director
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg">
                Enter your concept and choose any duration from 5 seconds up to 5 minutes. Gemini divides your story into sequential scenes with locked character/location continuity, camera angles, lighting, music suggestions, and a voiceover script you can edit before rendering.
              </p>
            </div>
          ) : (
            <>
              {/* Master Continuity Header */}
              <div className="rounded-2xl studio-panel-master p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex-1 min-w-[200px]">
                    <p className="text-[11px] font-mono tracking-[0.2em] text-amber-700 dark:text-[#e5c585]">
                      STORYBOARD PRODUCTION BIBLE · {production.scenes.length} SCENES ({totalPlannedSec}s)
                    </p>
                    <input
                      type="text"
                      value={production.title}
                      onChange={(e) => updateProduction({ title: e.target.value })}
                      className="font-display text-xl font-bold bg-transparent text-slate-900 dark:text-white w-full focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSaveStoryboard}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl studio-btn-silver text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      <span>{savedNotice ? 'Saved!' : 'Save'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSendToVideoStudio(production)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl studio-btn-luxury text-white text-xs font-semibold cursor-pointer"
                    >
                      <Film className="w-3.5 h-3.5 text-[#f5e3be]" />
                      <span>Send to Video Generator →</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Story Concept
                    </label>
                    <textarea
                      value={production.storyConcept}
                      onChange={(e) => updateProduction({ storyConcept: e.target.value })}
                      rows={3}
                      className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-3 py-2 text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Character &amp; Identity Continuity
                    </label>
                    <textarea
                      value={production.characterBible}
                      onChange={(e) => updateProduction({ characterBible: e.target.value })}
                      rows={3}
                      className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-3 py-2 text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Location &amp; World Continuity
                    </label>
                    <textarea
                      value={production.locationBible}
                      onChange={(e) => updateProduction({ locationBible: e.target.value })}
                      rows={2}
                      className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-3 py-2 text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1">
                      <Music className="w-3.5 h-3.5 text-violet-400" />
                      <span>Background Music Suggestion</span>
                    </label>
                    <textarea
                      value={production.musicSuggestion}
                      onChange={(e) => updateProduction({ musicSuggestion: e.target.value })}
                      rows={2}
                      className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-3 py-2 text-slate-800 dark:text-slate-100"
                    />
                  </div>
                </div>

                {/* Master Voiceover Script + Live Gemini 3.8 TTS Preview */}
                <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <Volume2 className="w-4 h-4 text-cyan-500" />
                      <span>Master Voiceover Script (Editable · Gemini 3.8 TTS Ready)</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleGenerateVoiceoverPreview}
                      disabled={!production.voiceoverScript.trim() || isTestingVoice}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/40 text-xs font-semibold text-cyan-700 dark:text-cyan-200 cursor-pointer disabled:opacity-50"
                    >
                      {isTestingVoice ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Volume2 className="w-3.5 h-3.5" />}
                      <span>{isTestingVoice ? 'Synthesizing Voice...' : 'Preview AI Voiceover'}</span>
                    </button>
                  </div>
                  <textarea
                    value={production.voiceoverScript}
                    onChange={(e) =>
                      updateProduction({
                        voiceoverScript: e.target.value,
                        audio: { ...production.audio, voiceScript: e.target.value },
                      })
                    }
                    rows={3}
                    className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-100"
                  />
                  {production.audio.voiceAudioUrl && (
                    <audio controls src={production.audio.voiceAudioUrl} className="w-full h-10" />
                  )}
                </div>
              </div>

              {/* Scene-by-Scene Cards */}
              <div className="rounded-2xl studio-panel-3d p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Editable Scene Sequence ({production.scenes.length})
                  </h3>
                  <button
                    type="button"
                    onClick={addEmptyScene}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-xs font-semibold text-cyan-700 dark:text-cyan-200 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Scene</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {production.scenes.map((sc, idx) => (
                    <div
                      key={sc.id}
                      className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-[#060916] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                          <span className="px-2 py-0.5 rounded-md bg-blue-500/20 text-blue-600 dark:text-[#e5c585] font-mono text-xs font-bold">
                            #{idx + 1}
                          </span>
                          <input
                            type="text"
                            value={sc.title}
                            onChange={(e) => updateScene(sc.id, { title: e.target.value })}
                            className="font-display text-sm font-semibold bg-transparent text-slate-900 dark:text-white flex-1 focus:outline-none"
                          />
                        </div>

                        <div className="flex items-center gap-2 text-xs">
                          <label className="text-slate-500">Dur (s):</label>
                          <input
                            type="number"
                            min={3}
                            max={15}
                            value={sc.durationSec}
                            onChange={(e) => updateScene(sc.id, { durationSec: Math.max(3, Math.min(15, Number(e.target.value) || 5)) })}
                            className="w-14 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b1022] px-2 py-1 text-center font-mono text-slate-900 dark:text-white"
                          />
                          <select
                            value={sc.transition}
                            onChange={(e) => updateScene(sc.id, { transition: e.target.value as SceneTransitionType })}
                            className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b1022] px-2 py-1 text-xs text-slate-700 dark:text-slate-200"
                          >
                            <option value="cut">Cut</option>
                            <option value="crossfade">Crossfade</option>
                            <option value="fade">Fade Black</option>
                          </select>
                          {production.scenes.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeScene(sc.id)}
                              className="text-slate-400 hover:text-rose-500 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <textarea
                        value={sc.prompt}
                        onChange={(e) => updateScene(sc.id, { prompt: e.target.value })}
                        rows={2}
                        placeholder="Self-contained visual & motion prompt for this scene..."
                        className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b1022] px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-100"
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                        <input
                          type="text"
                          value={sc.cameraAngle || ''}
                          onChange={(e) => updateScene(sc.id, { cameraAngle: e.target.value })}
                          placeholder="Camera angle"
                          className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b1022] px-2.5 py-1.5 text-slate-700 dark:text-slate-200"
                        />
                        <input
                          type="text"
                          value={sc.cameraMovement}
                          onChange={(e) => updateScene(sc.id, { cameraMovement: e.target.value })}
                          placeholder="Camera movement"
                          className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b1022] px-2.5 py-1.5 text-slate-700 dark:text-slate-200"
                        />
                        <input
                          type="text"
                          value={sc.lighting}
                          onChange={(e) => updateScene(sc.id, { lighting: e.target.value })}
                          placeholder="Lighting direction"
                          className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b1022] px-2.5 py-1.5 text-slate-700 dark:text-slate-200"
                        />
                      </div>

                      <input
                        type="text"
                        value={sc.voiceoverLine || ''}
                        onChange={(e) => updateScene(sc.id, { voiceoverLine: e.target.value })}
                        placeholder="Voiceover dialogue / narration line for this scene..."
                        className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b1022] px-2.5 py-1.5 text-xs text-cyan-800 dark:text-cyan-200"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
