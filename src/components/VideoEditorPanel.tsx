import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  Film,
  Loader2,
  Music,
  Plus,
  RefreshCw,
  Scissors,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type {
  AudioTrackConfig,
  LibraryItem,
  SceneTransitionType,
  StoryboardProduction,
  VideoExportOptions,
  VideoSceneItem,
} from '../types';

interface VideoEditorPanelProps {
  initialProduction: StoryboardProduction | null;
  onSaveToLibrary: (item: LibraryItem) => Promise<void>;
}

const DEFAULT_AUDIO: AudioTrackConfig = {
  voiceEnabled: true,
  voiceModel: 'gemini-3.8-flash-lite-tts',
  voiceStyle: 'Warm cinematic film narrator',
  voiceName: 'Kore',
  language: 'en-US',
  voiceScript: '',
  voiceVolume: 1.0,
  musicEnabled: true,
  musicSource: 'procedural-sfx',
  musicPrompt: 'Cinematic ambient synth score',
  sfxPreset: 'sub-bass-drone',
  musicVolume: 0.35,
};

export default function VideoEditorPanel({
  initialProduction,
  onSaveToLibrary,
}: VideoEditorPanelProps) {
  const [title, setTitle] = useState(initialProduction?.title || 'Untitled Timeline Project');
  const [scenes, setScenes] = useState<VideoSceneItem[]>(
    initialProduction?.scenes?.length
      ? initialProduction.scenes
      : [
          {
            id: 'ed-scene-1',
            title: 'Scene 1 · Opening Clip',
            prompt: 'Slow cinematic push-in across glowing architectural studio',
            cameraMovement: 'Slow Dolly In',
            motionIntensity: 'moderate',
            lighting: 'Champagne & electric blue rim light',
            transition: 'crossfade',
            durationSec: 5,
            trimStartSec: 0,
            trimEndSec: 5,
          },
        ]
  );

  const [selectedSceneId, setSelectedSceneId] = useState<string>(scenes[0]?.id || 'ed-scene-1');
  const [audio, setAudio] = useState<AudioTrackConfig>(initialProduction?.audio || DEFAULT_AUDIO);

  const [exportOptions, setExportOptions] = useState<VideoExportOptions>({
    aspectRatio: initialProduction?.aspectRatio || '16:9',
    resolution: '720p',
    fps: 30,
    includeAudio: true,
    transitionDurationSec: 0.4,
  });

  const [previewVideoUrl, setPreviewVideoUrl] = useState<string | null>(
    initialProduction?.exportedVideoUrl || initialProduction?.scenes?.find((s) => s.mediaUrl)?.mediaUrl || null
  );
  const [exportMeta, setExportMeta] = useState<{ durationSec: number; sizeBytes: number } | null>(null);

  const [isExporting, setIsExporting] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [isRegeneratingId, setIsRegeneratingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!initialProduction) return;
    setTitle(initialProduction.title);
    if (initialProduction.scenes.length > 0) {
      setScenes(initialProduction.scenes);
      setSelectedSceneId(initialProduction.scenes[0].id);
    }
    setAudio(initialProduction.audio || DEFAULT_AUDIO);
    setExportOptions((prev) => ({ ...prev, aspectRatio: initialProduction.aspectRatio || prev.aspectRatio }));
    if (initialProduction.exportedVideoUrl) {
      setPreviewVideoUrl(initialProduction.exportedVideoUrl);
    }
  }, [initialProduction]);

  const selectedScene = scenes.find((s) => s.id === selectedSceneId) || scenes[0];

  const updateScene = (id: string, patch: Partial<VideoSceneItem>) => {
    setScenes((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const moveScene = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= scenes.length) return;
    setScenes((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const addTimelineSlot = () => {
    const id = `ed-scene-${Date.now()}`;
    setScenes((prev) => [
      ...prev,
      {
        id,
        title: `Scene ${prev.length + 1}`,
        prompt: '',
        cameraMovement: 'Slow Dolly In',
        motionIntensity: 'moderate',
        lighting: 'Cinematic lighting',
        transition: 'crossfade',
        durationSec: 5,
        trimStartSec: 0,
        trimEndSec: 5,
      },
    ]);
    setSelectedSceneId(id);
  };

  const removeScene = (id: string) => {
    if (scenes.length <= 1) return;
    const filtered = scenes.filter((s) => s.id !== id);
    setScenes(filtered);
    if (selectedSceneId === id) {
      setSelectedSceneId(filtered[0].id);
    }
  };

  const handleUploadClipToScene = async (sceneId: string, file: File) => {
    setErrorMsg(null);
    setStatusMsg(`Uploading ${file.name}...`);
    try {
      const res = await fetch('/api/upload-clip', {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'video/mp4' },
        body: file,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Upload failed.');
      updateScene(sceneId, { mediaUrl: data.mediaUrl, clipStatus: 'ready', clipError: undefined });
      setPreviewVideoUrl(data.mediaUrl);
      setStatusMsg(`Loaded ${file.name} into scene timeline.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to upload video clip.');
      setStatusMsg(null);
    }
  };

  const handleUploadMusicTrack = async (file: File) => {
    setErrorMsg(null);
    try {
      const res = await fetch('/api/upload-clip', {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'audio/mpeg' },
        body: file,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Audio upload failed.');
      setAudio((a) => ({ ...a, musicEnabled: true, musicAudioUrl: data.mediaUrl }));
      setStatusMsg(`Loaded audio track: ${file.name}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to upload audio track.');
    }
  };

  const handleRegenerateSceneWithAi = async (sc: VideoSceneItem) => {
    if (!sc.prompt.trim()) {
      setErrorMsg('Add a scene prompt before regenerating via Gemini Omni.');
      return;
    }
    setIsRegeneratingId(sc.id);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/generate-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: sc.prompt,
          aspectRatio: exportOptions.aspectRatio === '9:16' ? '9:16' : '16:9',
          durationSec: Math.max(3, Math.min(15, sc.durationSec || 5)),
          resolution: exportOptions.resolution,
          motionControls: {
            cameraMovement: sc.cameraMovement,
            lightingEffects: sc.lighting,
            animationIntensity: sc.motionIntensity,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Scene regeneration failed.');
      updateScene(sc.id, { mediaUrl: data.mediaUrl, clipStatus: 'ready', clipError: undefined });
      setPreviewVideoUrl(data.mediaUrl);
      setStatusMsg(`Regenerated ${sc.title}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to regenerate clip.');
    } finally {
      setIsRegeneratingId(null);
    }
  };

  const handleGenerateSceneVoiceover = async (sc: VideoSceneItem) => {
    const line = (sc.voiceoverLine || '').trim();
    if (!line || isGeneratingAudio) return;
    setIsGeneratingAudio(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/generate-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'voiceover',
          text: line,
          voice: audio.voiceName,
          voiceStyle: audio.voiceStyle,
          language: audio.language,
          voiceModel: audio.voiceModel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Scene voiceover failed.');
      updateScene(sc.id, { voiceoverAudioUrl: data.mediaUrl });
      setStatusMsg(`Generated TTS voiceover for ${sc.title}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Voiceover synthesis failed.');
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  const handleGenerateTrackAudio = async (mode: 'voiceover' | 'sfx' | 'music') => {
    if (isGeneratingAudio) return;
    setIsGeneratingAudio(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/generate-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          mode === 'voiceover'
            ? {
                mode: 'voiceover',
                text: audio.voiceScript,
                voice: audio.voiceName,
                voiceStyle: audio.voiceStyle,
                language: audio.language,
                voiceModel: audio.voiceModel,
              }
            : mode === 'music'
              ? {
                  mode: 'music',
                  musicPrompt: audio.musicPrompt,
                  musicModel: 'lyria-3-clip-preview',
                }
              : {
                  mode: 'sfx',
                  sfxPreset: audio.sfxPreset,
                  durationSec: 12,
                }
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Audio generation failed.');
      if (mode === 'voiceover') {
        setAudio((a) => ({ ...a, voiceEnabled: true, voiceAudioUrl: data.mediaUrl }));
        setStatusMsg('Master AI voiceover generated.');
      } else {
        setAudio((a) => ({ ...a, musicEnabled: true, musicAudioUrl: data.mediaUrl }));
        setStatusMsg(`Audio bed ready (${data.modelUsed}).`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Audio generation failed.');
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  const handleExportFinalMp4 = async () => {
    const readyScenes = scenes.filter((s) => Boolean(s.mediaUrl));
    if (readyScenes.length === 0) {
      setErrorMsg('Upload or render at least one scene clip in the timeline before exporting MP4.');
      return;
    }

    setIsExporting(true);
    setErrorMsg(null);
    setStatusMsg('Assembling timeline, transitions & audio tracks with FFmpeg...');

    try {
      const res = await fetch('/api/assemble-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenes: readyScenes.map((s) => ({
            mediaSource: s.mediaUrl!,
            trimStartSec: s.trimStartSec,
            trimEndSec: s.trimEndSec,
            transition: s.transition,
            voiceoverSource: s.voiceoverAudioUrl,
            voiceVolume: audio.voiceVolume,
          })),
          aspectRatio: exportOptions.aspectRatio,
          resolution: exportOptions.resolution,
          fps: exportOptions.fps,
          includeAudio: exportOptions.includeAudio,
          transitionDurationSec: exportOptions.transitionDurationSec,
          globalVoiceSource:
            exportOptions.includeAudio && audio.voiceEnabled ? audio.voiceAudioUrl : undefined,
          voiceVolume: audio.voiceVolume,
          musicSource:
            exportOptions.includeAudio && audio.musicEnabled ? audio.musicAudioUrl : undefined,
          musicVolume: audio.musicVolume,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Export failed.');

      setPreviewVideoUrl(data.mediaUrl);
      setExportMeta({ durationSec: data.durationSec, sizeBytes: data.sizeBytes });
      setStatusMsg(`Exported ${data.durationSec}s MP4 (${(data.sizeBytes / (1024 * 1024)).toFixed(2)} MB)`);

      await onSaveToLibrary({
        id: `export-${Date.now()}`,
        type: 'generated-video',
        title: `${title} (${exportOptions.resolution} ${exportOptions.fps}fps)`,
        createdAt: new Date().toISOString(),
        isFavorite: false,
        mediaUrl: data.mediaUrl,
        mediaMimeType: 'video/mp4',
        durationSec: data.durationSec,
        promptText: readyScenes.map((s) => s.title).join(' → '),
        meta: {
          aspectRatio: exportOptions.aspectRatio,
          resolution: exportOptions.resolution,
          fps: String(exportOptions.fps),
          scenes: String(readyScenes.length),
        },
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to export MP4.');
      setStatusMsg(null);
    } finally {
      setIsExporting(false);
    }
  };

  const readyCount = scenes.filter((s) => Boolean(s.mediaUrl)).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex-1 min-w-[220px]">
          <p className="text-[11px] font-mono tracking-[0.2em] text-amber-700 dark:text-[#e5c585]">
            VIDEO EDITING STUDIO · TIMELINE &amp; MP4 EXPORTER
          </p>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="font-display text-2xl font-bold bg-transparent text-slate-900 dark:text-white focus:outline-none w-full"
          />
        </div>

        <button
          type="button"
          onClick={handleExportFinalMp4}
          disabled={isExporting || readyCount === 0}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl studio-btn-luxury text-white text-sm font-semibold disabled:opacity-45 cursor-pointer"
        >
          {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Film className="w-4 h-4 text-[#f5e3be]" />}
          <span>{isExporting ? 'Rendering Final MP4...' : 'Export Final Video (MP4)'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Top Row: Preview Player + Export Options */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl studio-panel-master p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Timeline Monitor
            </span>
            {previewVideoUrl && (
              <a
                href={previewVideoUrl}
                download={`pixelmind-export-${Date.now()}.mp4`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-xs font-semibold text-cyan-700 dark:text-cyan-200"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download MP4</span>
              </a>
            )}
          </div>

          {previewVideoUrl ? (
            <video src={previewVideoUrl} controls className="w-full rounded-xl bg-black max-h-[340px]" />
          ) : (
            <div className="h-[260px] rounded-xl bg-slate-950/90 border border-white/10 flex flex-col items-center justify-center text-center p-6 text-slate-400 text-xs space-y-2">
              <Scissors className="w-8 h-8 text-[#e5c585]/70" />
              <p>Upload MP4/WebM clips into any timeline slot below or render scenes via Video Generator to preview &amp; export.</p>
            </div>
          )}

          {exportMeta && (
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
              Exported Duration: {exportMeta.durationSec}s · File Size: {(exportMeta.sizeBytes / (1024 * 1024)).toFixed(2)} MB
            </p>
          )}
        </div>

        {/* Export Settings */}
        <div className="lg:col-span-5 rounded-2xl studio-panel-3d p-5 space-y-4">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            MP4 Export Configuration
          </h3>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Aspect Ratio</label>
              <select
                value={exportOptions.aspectRatio}
                onChange={(e) => setExportOptions((o) => ({ ...o, aspectRatio: e.target.value as VideoExportOptions['aspectRatio'] }))}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-2.5 py-2"
              >
                <option value="16:9">16:9 Wide</option>
                <option value="9:16">9:16 Vertical</option>
                <option value="1:1">1:1 Square</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Resolution</label>
              <select
                value={exportOptions.resolution}
                onChange={(e) => setExportOptions((o) => ({ ...o, resolution: e.target.value as VideoExportOptions['resolution'] }))}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-2.5 py-2"
              >
                <option value="360p">360p Fast</option>
                <option value="720p">720p HD</option>
                <option value="1080p">1080p Full HD</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Frame Rate</label>
              <select
                value={exportOptions.fps}
                onChange={(e) => setExportOptions((o) => ({ ...o, fps: Number(e.target.value) === 24 ? 24 : 30 }))}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-2.5 py-2"
              >
                <option value={24}>24 fps Cinema</option>
                <option value={30}>30 fps Standard</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <label className="text-slate-600 dark:text-slate-300 font-medium">Include Audio &amp; Voiceover Mix</label>
            <input
              type="checkbox"
              checked={exportOptions.includeAudio}
              onChange={(e) => setExportOptions((o) => ({ ...o, includeAudio: e.target.checked }))}
              className="accent-cyan-500 w-4 h-4"
            />
          </div>

          {/* Audio Track Mixer */}
          <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-cyan-500" />
                <span>Master Voiceover Track</span>
              </span>
              <input
                type="checkbox"
                checked={audio.voiceEnabled}
                onChange={(e) => setAudio((a) => ({ ...a, voiceEnabled: e.target.checked }))}
                className="accent-cyan-500"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={audio.voiceScript}
                onChange={(e) => setAudio((a) => ({ ...a, voiceScript: e.target.value }))}
                placeholder="Master narration line..."
                className="flex-1 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-2.5 py-1.5"
              />
              <button
                type="button"
                onClick={() => handleGenerateTrackAudio('voiceover')}
                disabled={isGeneratingAudio || !audio.voiceScript.trim()}
                className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-cyan-700 dark:text-cyan-200 font-semibold cursor-pointer disabled:opacity-45"
              >
                TTS
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-500">Vol {Math.round(audio.voiceVolume * 100)}%</span>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={audio.voiceVolume}
                onChange={(e) => setAudio((a) => ({ ...a, voiceVolume: Number(e.target.value) }))}
                className="flex-1 accent-cyan-500"
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-white/10">
              <span className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5 text-violet-400" />
                <span>Music / Ambient Track</span>
              </span>
              <input
                type="checkbox"
                checked={audio.musicEnabled}
                onChange={(e) => setAudio((a) => ({ ...a, musicEnabled: e.target.checked }))}
                className="accent-violet-500"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => handleGenerateTrackAudio('sfx')}
                disabled={isGeneratingAudio}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 font-medium cursor-pointer"
              >
                Free Ambient SFX
              </button>
              <label className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 font-medium cursor-pointer">
                <span>Upload Audio</span>
                <input
                  type="file"
                  accept="audio/wav,audio/mpeg,audio/mp3"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadMusicTrack(f);
                    e.target.value = '';
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => handleGenerateTrackAudio('music')}
                disabled={isGeneratingAudio}
                className="px-2.5 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/35 text-violet-700 dark:text-violet-200 font-medium cursor-pointer"
              >
                Lyria Music (Paid)
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-500">Vol {Math.round(audio.musicVolume * 100)}%</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={audio.musicVolume}
                onChange={(e) => setAudio((a) => ({ ...a, musicVolume: Number(e.target.value) }))}
                className="flex-1 accent-violet-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom: Interactive Scene Timeline Track & Inspector */}
      <div className="rounded-2xl studio-panel-3d p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Scene Timeline ({scenes.length} clips · {readyCount} loaded)
          </h3>
          <button
            type="button"
            onClick={addTimelineSlot}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-xs font-semibold text-cyan-700 dark:text-cyan-200 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Timeline Scene</span>
          </button>
        </div>

        {/* Horizontal Clip Strip */}
        <div className="flex gap-3 overflow-x-auto pb-2">
          {scenes.map((sc, idx) => {
            const active = sc.id === selectedScene?.id;
            return (
              <div
                key={sc.id}
                onClick={() => setSelectedSceneId(sc.id)}
                className={`min-w-[230px] max-w-[250px] rounded-xl border p-3 space-y-2 cursor-pointer transition-all ${
                  active
                    ? 'border-[#e5c585] bg-blue-600/15'
                    : 'border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#060916]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-xs">
                  <span className="font-mono font-bold text-cyan-600 dark:text-[#e5c585]">
                    #{idx + 1} · {sc.durationSec}s
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveScene(idx, -1);
                      }}
                      disabled={idx === 0}
                      className="p-1 rounded hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                      aria-label="Move scene left"
                    >
                      <ArrowLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveScene(idx, 1);
                      }}
                      disabled={idx === scenes.length - 1}
                      className="p-1 rounded hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                      aria-label="Move scene right"
                    >
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <p className="font-display text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {sc.title}
                </p>

                <div className="text-[11px] font-mono">
                  {sc.mediaUrl ? (
                    <span className="text-emerald-500">Clip Ready ({sc.transition})</span>
                  ) : (
                    <span className="text-slate-400">Empty Slot ({sc.transition})</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Clip Inspector */}
        {selectedScene && (
          <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#060916] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="text"
                value={selectedScene.title}
                onChange={(e) => updateScene(selectedScene.id, { title: e.target.value })}
                className="font-display text-sm font-bold bg-transparent text-slate-900 dark:text-white focus:outline-none"
              />
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 cursor-pointer hover:border-cyan-500/40">
                  <Upload className="w-3.5 h-3.5 text-cyan-500" />
                  <span>{selectedScene.mediaUrl ? 'Replace Clip' : 'Upload Clip (MP4/WebM)'}</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadClipToScene(selectedScene.id, f);
                      e.target.value = '';
                    }}
                  />
                </label>

                <button
                  type="button"
                  onClick={() => handleRegenerateSceneWithAi(selectedScene)}
                  disabled={isRegeneratingId === selectedScene.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/15 border border-violet-400/35 text-violet-700 dark:text-violet-200 font-medium cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRegeneratingId === selectedScene.id ? 'animate-spin' : ''}`} />
                  <span>Regenerate Scene (Paid Omni)</span>
                </button>

                {scenes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeScene(selectedScene.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                    aria-label="Delete scene"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-slate-500 mb-1">Trim Start (sec)</label>
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={selectedScene.trimStartSec ?? 0}
                  onChange={(e) => updateScene(selectedScene.id, { trimStartSec: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b1022] px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Trim End (sec)</label>
                <input
                  type="number"
                  min={0.5}
                  step={0.1}
                  value={selectedScene.trimEndSec ?? selectedScene.durationSec}
                  onChange={(e) => updateScene(selectedScene.id, { trimEndSec: Math.max(0.5, Number(e.target.value) || selectedScene.durationSec) })}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b1022] px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Transition</label>
                <select
                  value={selectedScene.transition}
                  onChange={(e) => updateScene(selectedScene.id, { transition: e.target.value as SceneTransitionType })}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b1022] px-2.5 py-1.5"
                >
                  <option value="cut">Hard Cut</option>
                  <option value="crossfade">Crossfade Dissolve</option>
                  <option value="fade">Fade Through Black</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Scene Prompt</label>
                <input
                  type="text"
                  value={selectedScene.prompt}
                  onChange={(e) => updateScene(selectedScene.id, { prompt: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b1022] px-2.5 py-1.5"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="text"
                value={selectedScene.voiceoverLine || ''}
                onChange={(e) => updateScene(selectedScene.id, { voiceoverLine: e.target.value })}
                placeholder="Per-scene voiceover line (optional, synced to this clip's timestamp)..."
                className="flex-1 min-w-[220px] rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b1022] px-2.5 py-1.5"
              />
              <button
                type="button"
                onClick={() => handleGenerateSceneVoiceover(selectedScene)}
                disabled={isGeneratingAudio || !(selectedScene.voiceoverLine || '').trim()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-cyan-700 dark:text-cyan-200 font-semibold cursor-pointer disabled:opacity-45"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Generate Scene Voice</span>
              </button>
              {selectedScene.voiceoverAudioUrl && (
                <audio controls src={selectedScene.voiceoverAudioUrl} className="h-8" />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
