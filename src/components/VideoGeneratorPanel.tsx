import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  Clapperboard,
  Download,
  Film,
  ImagePlus,
  Loader2,
  Music,
  Plus,
  RefreshCw,
  Scissors,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Video,
  Volume2,
} from 'lucide-react';
import type {
  AudioTrackConfig,
  ImageToVideoMotionControls,
  LibraryItem,
  SceneTransitionType,
  StoryboardProduction,
  VideoFormatCategory,
  VideoSceneItem,
  VideoTargetDurationSec,
} from '../types';
import { processImageFile } from '../utils/imageHelpers';

interface VideoGeneratorPanelProps {
  onSaveToLibrary: (item: LibraryItem) => Promise<void>;
  seedProduction?: StoryboardProduction | null;
  seedReferenceImage?: {
    dataUrl: string;
    mimeType: string;
    name: string;
    prompt?: string;
  } | null;
  onOpenInEditor: (production: StoryboardProduction) => void;
  onOpenStoryboardStudio: () => void;
}

const FORMAT_MODES: Array<{ id: VideoFormatCategory; label: string }> = [
  { id: 'text-to-video', label: 'Text-to-Video' },
  { id: 'image-to-video', label: 'Image-to-Video' },
  { id: 'reference-to-video', label: 'Reference-to-Video' },
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'product-ad', label: 'Product Ad' },
  { id: 'story', label: 'Story' },
  { id: 'social', label: 'Social' },
  { id: 'promo', label: 'Promo' },
  { id: 'short-film', label: 'Short Film' },
];

const DURATION_OPTIONS: Array<{ sec: VideoTargetDurationSec; label: string }> = [
  { sec: 5, label: '5s' },
  { sec: 10, label: '10s' },
  { sec: 15, label: '15s' },
  { sec: 30, label: '30s' },
  { sec: 60, label: '60s' },
  { sec: 120, label: '2m (120s)' },
  { sec: 300, label: '5m (300s)' },
];

const CAMERA_MOVEMENTS = [
  'Slow Dolly In',
  'Smooth Orbiting Arc',
  'Aerial Drone Reveal',
  'Tracking Side Pan',
  'Tilt Up Reveal',
  'Steady Tripod Shot',
  'Handheld Cinematic Push',
];

const SUBJECT_MOTIONS = [
  'Natural expressive motion',
  'Slow subtle breathing & turn',
  'Walking forward gracefully',
  'Dynamic action movement',
  'Product 360 turntable spin',
];

const BACKGROUND_MOTIONS = [
  'Subtle atmospheric depth drift',
  'Drifting clouds & city lights',
  'Flowing water & reflections',
  'Glowing dust particles',
  'Static locked studio backdrop',
];

const ZOOM_OPTIONS = ['None', 'Slow Push-In Zoom', 'Slow Pull-Out Zoom', 'Dramatic Dolly Zoom'];
const ROTATION_OPTIONS = ['None', 'Gentle Clockwise Roll', 'Counter-Clockwise Orbit', 'Dutch Tilt'];
const ENV_MOTIONS = ['Soft wind & foliage', 'Floating embers & haze', 'Rain streaks & ripples', 'Neon light sweep'];
const LIGHTING_FX = ['Volumetric god rays', 'Pulsing cybernetic rim light', 'Golden hour lens flare', 'Clean studio softbox'];

const VISUAL_STYLES = [
  'Cinematic Film',
  'Photorealistic 4K',
  'Unreal 3D Render',
  'Luxury Commercial',
  'Sci-Fi Neon Atmosphere',
  'Anime Motion',
];

const VOICES: Array<AudioTrackConfig['voiceName']> = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];

const DEFAULT_AUDIO: AudioTrackConfig = {
  voiceEnabled: false,
  voiceModel: 'gemini-3.8-flash-lite-tts',
  voiceStyle: 'Clear cinematic narrator',
  voiceName: 'Kore',
  language: 'en-US',
  voiceScript: '',
  voiceVolume: 1.0,
  musicEnabled: false,
  musicSource: 'procedural-sfx',
  musicPrompt: 'Deep cinematic ambient soundtrack with subtle pulse',
  sfxPreset: 'sub-bass-drone',
  musicVolume: 0.35,
};

export default function VideoGeneratorPanel({
  onSaveToLibrary,
  seedProduction,
  seedReferenceImage,
  onOpenInEditor,
  onOpenStoryboardStudio,
}: VideoGeneratorPanelProps) {
  const refInputRef = useRef<HTMLInputElement | null>(null);
  const cancelBatchRef = useRef(false);

  const [format, setFormat] = useState<VideoFormatCategory>('text-to-video');
  const [idea, setIdea] = useState('');
  const [visualStyle, setVisualStyle] = useState('Cinematic Film');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [targetDurationSec, setTargetDurationSec] = useState<VideoTargetDurationSec>(10);
  const [resolution, setResolution] = useState<'360p' | '720p' | '1080p'>('720p');

  const [motionControls, setMotionControls] = useState<ImageToVideoMotionControls>({
    cameraMovement: 'Slow Dolly In',
    subjectMovement: 'Natural expressive motion',
    backgroundAnimation: 'Subtle atmospheric depth drift',
    cinematicZoom: 'Slow Push-In Zoom',
    cameraRotation: 'None',
    environmentalMotion: 'Floating embers & haze',
    lightingEffects: 'Volumetric god rays',
    animationIntensity: 'moderate',
  });

  const [refImage, setRefImage] = useState<{ dataUrl: string; base64: string; mimeType: string; name: string } | null>(null);

  const [storyConcept, setStoryConcept] = useState('');
  const [characterBible, setCharacterBible] = useState('');
  const [locationBible, setLocationBible] = useState('');

  const [scenes, setScenes] = useState<VideoSceneItem[]>([
    {
      id: 'scene-1',
      title: 'Scene 1 · Opening Shot',
      prompt: '',
      cameraMovement: 'Slow Dolly In',
      motionIntensity: 'moderate',
      lighting: 'Volumetric rim light with soft atmospheric haze',
      transition: 'crossfade',
      durationSec: 5,
      clipStatus: 'pending',
    },
  ]);

  const [audio, setAudio] = useState<AudioTrackConfig>(DEFAULT_AUDIO);

  const [isPlanning, setIsPlanning] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  const [isBatchGenerating, setIsBatchGenerating] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number; label: string } | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);

  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [isAssembling, setIsAssembling] = useState(false);
  const [assembledVideoUrl, setAssembledVideoUrl] = useState<string | null>(null);
  const [savedFlag, setSavedFlag] = useState(false);

  // Hydrate when handed a storyboard production
  useEffect(() => {
    if (!seedProduction) return;
    setFormat(seedProduction.format);
    setIdea(seedProduction.idea);
    setVisualStyle(seedProduction.visualStyle);
    setAspectRatio(seedProduction.aspectRatio === '9:16' ? '9:16' : '16:9');
    setTargetDurationSec(seedProduction.targetDurationSec);
    setStoryConcept(seedProduction.storyConcept);
    setCharacterBible(seedProduction.characterBible);
    setLocationBible(seedProduction.locationBible);
    setScenes(seedProduction.scenes);
    setAudio(seedProduction.audio);
    if (seedProduction.exportedVideoUrl) {
      setAssembledVideoUrl(seedProduction.exportedVideoUrl);
    }
  }, [seedProduction]);

  // Hydrate when handed a generated image as Video Reference
  useEffect(() => {
    if (!seedReferenceImage) return;
    const b64 = seedReferenceImage.dataUrl.split(',')[1] || '';
    setRefImage({
      dataUrl: seedReferenceImage.dataUrl,
      base64: b64,
      mimeType: seedReferenceImage.mimeType || 'image/png',
      name: seedReferenceImage.name || 'generated-reference.png',
    });
    setFormat('image-to-video');
    if (seedReferenceImage.prompt && !idea.trim()) {
      setIdea(seedReferenceImage.prompt);
    }
  }, [seedReferenceImage]); // eslint-disable-line react-hooks/exhaustive-deps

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
      if (format === 'text-to-video') setFormat('image-to-video');
    } catch (err) {
      setPlanError(err instanceof Error ? err.message : 'Failed to load reference image.');
    }
    e.target.value = '';
  };

  const handleBuildMultiScenePlan = async () => {
    if (!idea.trim() || isPlanning) return;
    setIsPlanning(true);
    setPlanError(null);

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
          referenceImageBase64: refImage?.base64,
          referenceMimeType: refImage?.mimeType,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to build video scene plan.');

      setStoryConcept(data.storyConcept || '');
      setCharacterBible(data.characterBible || '');
      setLocationBible(data.locationBible || '');
      if (data.voiceoverScript) {
        setAudio((prev) => ({
          ...prev,
          voiceScript: data.voiceoverScript,
          musicPrompt: data.musicSuggestion || prev.musicPrompt,
        }));
      }

      if (Array.isArray(data.scenes) && data.scenes.length > 0) {
        setScenes(
          data.scenes.map((sc: Record<string, unknown>, i: number) => ({
            id: `scene-${Date.now()}-${i}`,
            title: String(sc.title || `Scene ${i + 1}`),
            prompt: String(sc.prompt || ''),
            cameraAngle: String(sc.cameraAngle || 'Medium Wide'),
            cameraMovement: String(sc.cameraMovement || motionControls.cameraMovement),
            motionIntensity: motionControls.animationIntensity,
            lighting: String(sc.lighting || motionControls.lightingEffects),
            transition: (['cut', 'crossfade', 'fade'].includes(String(sc.transition))
              ? String(sc.transition)
              : 'crossfade') as SceneTransitionType,
            voiceoverLine: String(sc.voiceoverLine || ''),
            durationSec: Math.max(3, Math.min(15, Number(sc.durationSec) || 8)),
            clipStatus: 'pending',
          }))
        );
      }
    } catch (err) {
      setPlanError(err instanceof Error ? err.message : 'Unable to reach Video Scene Planner.');
    } finally {
      setIsPlanning(false);
    }
  };

  const generateSingleSceneClip = async (scene: VideoSceneItem, sceneIndex: number): Promise<string> => {
    setScenes((prev) =>
      prev.map((s) => (s.id === scene.id ? { ...s, clipStatus: 'generating', clipError: undefined } : s))
    );

    const continuityHeader = [
      characterBible ? `Character Continuity: ${characterBible}` : '',
      locationBible ? `Location Continuity: ${locationBible}` : '',
      `Visual Style: ${visualStyle}`,
    ]
      .filter(Boolean)
      .join(' | ');

    const effectivePrompt = `${continuityHeader ? continuityHeader + '\n' : ''}${scene.prompt.trim() || idea.trim()}`;

    const useRefOnThisScene =
      refImage && (sceneIndex === 0 || format === 'image-to-video' || format === 'reference-to-video');

    const res = await fetch('/api/generate-video', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: effectivePrompt,
        aspectRatio,
        durationSec: Math.max(3, Math.min(15, scene.durationSec || 6)),
        resolution,
        referenceImageBase64: useRefOnThisScene ? refImage?.base64 : undefined,
        referenceMimeType: useRefOnThisScene ? refImage?.mimeType : undefined,
        motionControls: {
          ...motionControls,
          cameraMovement: scene.cameraMovement || motionControls.cameraMovement,
          lightingEffects: scene.lighting || motionControls.lightingEffects,
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      const errTxt = data?.error || 'Scene video synthesis failed.';
      setScenes((prev) =>
        prev.map((s) => (s.id === scene.id ? { ...s, clipStatus: 'error', clipError: errTxt } : s))
      );
      throw new Error(errTxt);
    }

    setScenes((prev) =>
      prev.map((s) =>
        s.id === scene.id ? { ...s, mediaUrl: data.mediaUrl, clipStatus: 'ready', clipError: undefined } : s
      )
    );
    return data.mediaUrl as string;
  };

  const handleGenerateAllScenes = async () => {
    if (isBatchGenerating) return;
    if (scenes.length === 1 && !scenes[0].prompt.trim() && !idea.trim()) {
      setVideoError('Enter a video concept or scene prompt first.');
      return;
    }

    cancelBatchRef.current = false;
    setIsBatchGenerating(true);
    setVideoError(null);

    const updatedUrls: Record<string, string> = {};
    for (let i = 0; i < scenes.length; i++) {
      if (cancelBatchRef.current) break;
      const sc = scenes[i];
      setBatchProgress({
        current: i + 1,
        total: scenes.length,
        label: `Rendering Scene ${i + 1} of ${scenes.length}: ${sc.title}`,
      });
      try {
        const url = await generateSingleSceneClip(sc, i);
        updatedUrls[sc.id] = url;
      } catch (err) {
        setVideoError(err instanceof Error ? err.message : 'Scene rendering stopped.');
        break;
      }
    }

    setIsBatchGenerating(false);
    setBatchProgress(null);

    // If multiple scenes are ready, automatically stitch via server FFmpeg
    const readyList = scenes
      .map((s) => ({ ...s, mediaUrl: updatedUrls[s.id] || s.mediaUrl }))
      .filter((s) => Boolean(s.mediaUrl));

    if (readyList.length > 0 && !cancelBatchRef.current) {
      await handleAssembleFinalVideo(readyList);
    }
  };

  const handleUploadSceneClip = async (sceneId: string, file: File) => {
    setVideoError(null);
    try {
      const res = await fetch('/api/upload-clip', {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'video/mp4' },
        body: file,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Clip upload failed.');
      setScenes((prev) =>
        prev.map((s) =>
          s.id === sceneId ? { ...s, mediaUrl: data.mediaUrl, clipStatus: 'ready', clipError: undefined } : s
        )
      );
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Failed to upload scene clip.');
    }
  };

  const handleGenerateAudioTrack = async (kind: 'voiceover' | 'music' | 'sfx') => {
    if (isGeneratingAudio) return;
    setIsGeneratingAudio(true);
    setVideoError(null);
    try {
      const payload =
        kind === 'voiceover'
          ? {
              mode: 'voiceover',
              text: audio.voiceScript.trim() || idea.trim(),
              voice: audio.voiceName,
              voiceStyle: audio.voiceStyle,
              language: audio.language,
              voiceModel: audio.voiceModel,
            }
          : kind === 'music'
            ? {
                mode: 'music',
                musicPrompt: audio.musicPrompt,
                musicModel: audio.musicSource === 'lyria-pro' ? 'lyria-3-pro-preview' : 'lyria-3-clip-preview',
              }
            : {
                mode: 'sfx',
                sfxPreset: audio.sfxPreset,
                durationSec: Math.min(30, Math.max(5, targetDurationSec)),
              };

      const res = await fetch('/api/generate-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Audio generation failed.');

      if (kind === 'voiceover') {
        setAudio((prev) => ({ ...prev, voiceEnabled: true, voiceAudioUrl: data.mediaUrl }));
      } else {
        setAudio((prev) => ({ ...prev, musicEnabled: true, musicAudioUrl: data.mediaUrl }));
      }
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Audio generation error.');
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  const handleAssembleFinalVideo = async (overrideScenes?: VideoSceneItem[]) => {
    const sourceScenes = (overrideScenes || scenes).filter((s) => Boolean(s.mediaUrl));
    if (sourceScenes.length === 0 || isAssembling) return;

    setIsAssembling(true);
    setVideoError(null);
    try {
      const res = await fetch('/api/assemble-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenes: sourceScenes.map((s) => ({
            mediaSource: s.mediaUrl!,
            trimStartSec: s.trimStartSec,
            trimEndSec: s.trimEndSec,
            transition: s.transition,
            voiceoverSource: s.voiceoverAudioUrl,
            voiceVolume: audio.voiceVolume,
          })),
          aspectRatio,
          resolution,
          fps: 30,
          includeAudio: audio.voiceEnabled || audio.musicEnabled,
          globalVoiceSource: audio.voiceEnabled ? audio.voiceAudioUrl : undefined,
          voiceVolume: audio.voiceVolume,
          musicSource: audio.musicEnabled ? audio.musicAudioUrl : undefined,
          musicVolume: audio.musicVolume,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'FFmpeg assembly failed.');

      setAssembledVideoUrl(data.mediaUrl);
      await onSaveToLibrary({
        id: `vid-mp4-${Date.now()}`,
        type: 'generated-video',
        title: `${visualStyle}: ${(idea || scenes[0]?.title || 'Rendered Video').slice(0, 42)}`,
        createdAt: new Date().toISOString(),
        isFavorite: false,
        mediaUrl: data.mediaUrl,
        mediaMimeType: 'video/mp4',
        durationSec: data.durationSec,
        promptText: idea || scenes.map((s) => s.prompt).join('\n'),
        meta: {
          aspectRatio,
          resolution,
          scenes: String(sourceScenes.length),
        },
      });
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Unable to assemble MP4 timeline.');
    } finally {
      setIsAssembling(false);
    }
  };

  const buildCurrentProductionObject = (): StoryboardProduction => ({
    id: seedProduction?.id || `prod-${Date.now()}`,
    title: seedProduction?.title || idea.trim().slice(0, 48) || 'PIXELMIND Video Production',
    idea: idea.trim(),
    format,
    visualStyle,
    aspectRatio,
    targetDurationSec,
    storyConcept,
    characterBible,
    locationBible,
    musicSuggestion: audio.musicPrompt,
    voiceoverScript: audio.voiceScript,
    scenes,
    audio,
    exportedVideoUrl: assembledVideoUrl || undefined,
    updatedAt: new Date().toISOString(),
  });

  const addScene = () => {
    setScenes((prev) => [
      ...prev,
      {
        id: `scene-${Date.now()}`,
        title: `Scene ${prev.length + 1}`,
        prompt: '',
        cameraMovement: motionControls.cameraMovement,
        motionIntensity: motionControls.animationIntensity,
        lighting: motionControls.lightingEffects,
        transition: 'crossfade',
        durationSec: 6,
        clipStatus: 'pending',
      },
    ]);
  };

  const updateScene = (id: string, patch: Partial<VideoSceneItem>) => {
    setScenes((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const removeScene = (id: string) => {
    setScenes((prev) => (prev.length > 1 ? prev.filter((s) => s.id !== id) : prev));
  };

  const handleSaveProduction = async () => {
    const prod = buildCurrentProductionObject();
    await onSaveToLibrary({
      id: `vid-plan-${Date.now()}`,
      type: 'storyboard',
      title: prod.title,
      createdAt: new Date().toISOString(),
      isFavorite: true,
      promptText: scenes.map((s) => `${s.title}: ${s.prompt}`).join('\n'),
      storyboardData: prod,
      mediaUrl: assembledVideoUrl || undefined,
      meta: {
        visualStyle,
        aspectRatio,
        duration: `${targetDurationSec}s`,
        sceneCount: String(scenes.length),
      },
    });
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 2000);
  };

  const readyClipCount = scenes.filter((s) => Boolean(s.mediaUrl)).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            AI Video Generator &amp; Multi-Scene Engine
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Text-to-Video, Image-to-Video motion director, 5s–5m multi-scene synthesis with character continuity, Gemini 3.8 TTS audio, and FFmpeg MP4 stitching.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenStoryboardStudio}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl studio-btn-silver text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
          >
            <Clapperboard className="w-3.5 h-3.5 text-[#e5c585]" />
            <span>Storyboard Studio</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenInEditor(buildCurrentProductionObject())}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600/20 border border-blue-500/40 text-xs font-semibold text-blue-700 dark:text-blue-200 cursor-pointer"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>Open in Video Editor →</span>
          </button>
        </div>
      </div>

      {/* Honest Provider Status Banner */}
      <div className="rounded-2xl border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-100">
        <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold">Video, Audio &amp; Multi-Scene Capability Status</p>
          <p className="text-amber-800 dark:text-amber-200/90 leading-relaxed">
            <strong>Active on Free Key:</strong> Multi-Scene Storyboard Continuity Planner (<code className="font-mono text-xs">gemini-4-hydrogen</code>),{' '}
            <strong>AI Voiceover</strong> (<code className="font-mono text-xs">gemini-3.8-flash-lite-tts</code>), Procedural Ambient SFX, and Server <strong>FFmpeg MP4 Assembly</strong>.{' '}
            <strong>Paid Tier Required:</strong> Native AI video clip rendering (<code className="font-mono text-xs">gemini-omni-1.2-flash</code>, 3s–15s per clip stitched up to 5m) and Lyria music require a billing-enabled Gemini API key. You can also upload local MP4/WebM clips per scene to test FFmpeg stitching &amp; voiceover mixing directly!
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Mode, Duration, Motion Controls & Audio */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl studio-panel-3d p-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Video Creation Mode
              </label>
              <div className="flex flex-wrap gap-1.5">
                {FORMAT_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setFormat(m.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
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
                Video Concept / Prompt
              </label>
              <textarea
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
                rows={3}
                placeholder="Describe your video concept, subject, camera action, and mood..."
                className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              />
            </div>

            {/* Target Video Duration (5s to 5 minutes) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Target Video Duration
                </label>
                <span className="text-[11px] font-mono text-cyan-600 dark:text-cyan-300">
                  {targetDurationSec > 15 ? 'Multi-Scene Stitch Mode' : 'Single / Dual Clip'}
                </span>
              </div>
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

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">Style</label>
                <select
                  value={visualStyle}
                  onChange={(e) => setVisualStyle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-2 py-2 text-slate-900 dark:text-slate-100"
                >
                  {VISUAL_STYLES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">Aspect</label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as '16:9' | '9:16')}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-2 py-2 text-slate-900 dark:text-slate-100"
                >
                  <option value="16:9">16:9</option>
                  <option value="9:16">9:16</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">Quality</label>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as '360p' | '720p' | '1080p')}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-2 py-2 text-slate-900 dark:text-slate-100"
                >
                  <option value="360p">360p</option>
                  <option value="720p">720p</option>
                  <option value="1080p">1080p</option>
                </select>
              </div>
            </div>

            {/* Reference Image Upload for Image-to-Video */}
            <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 space-y-2 text-xs">
              <input
                ref={refInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleRefUpload}
                className="hidden"
              />
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300 font-medium">
                  Image-to-Video Reference Frame
                </span>
                {refImage ? (
                  <div className="flex items-center gap-2">
                    <span className="text-cyan-500 truncate max-w-[140px]">{refImage.name}</span>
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
              {refImage && (
                <img
                  src={refImage.dataUrl}
                  alt={refImage.name}
                  className="h-24 w-full object-cover rounded-xl border border-slate-200 dark:border-white/10"
                />
              )}
            </div>

            {/* Image-to-Video Motion Controls */}
            <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 space-y-3 text-xs">
              <p className="font-semibold text-slate-700 dark:text-slate-200">
                Motion &amp; Camera Direction Controls
              </p>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-500 mb-1">Camera Movement</label>
                  <select
                    value={motionControls.cameraMovement}
                    onChange={(e) => setMotionControls((m) => ({ ...m, cameraMovement: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-2 py-1.5 text-slate-900 dark:text-slate-100"
                  >
                    {CAMERA_MOVEMENTS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">Subject Movement</label>
                  <select
                    value={motionControls.subjectMovement}
                    onChange={(e) => setMotionControls((m) => ({ ...m, subjectMovement: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-2 py-1.5 text-slate-900 dark:text-slate-100"
                  >
                    {SUBJECT_MOTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">Background Animation</label>
                  <select
                    value={motionControls.backgroundAnimation}
                    onChange={(e) => setMotionControls((m) => ({ ...m, backgroundAnimation: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-2 py-1.5 text-slate-900 dark:text-slate-100"
                  >
                    {BACKGROUND_MOTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">Cinematic Zoom</label>
                  <select
                    value={motionControls.cinematicZoom}
                    onChange={(e) => setMotionControls((m) => ({ ...m, cinematicZoom: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-2 py-1.5 text-slate-900 dark:text-slate-100"
                  >
                    {ZOOM_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">Camera Rotation</label>
                  <select
                    value={motionControls.cameraRotation}
                    onChange={(e) => setMotionControls((m) => ({ ...m, cameraRotation: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-2 py-1.5 text-slate-900 dark:text-slate-100"
                  >
                    {ROTATION_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">Environmental Motion</label>
                  <select
                    value={motionControls.environmentalMotion}
                    onChange={(e) => setMotionControls((m) => ({ ...m, environmentalMotion: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-2 py-1.5 text-slate-900 dark:text-slate-100"
                  >
                    {ENV_MOTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Lighting Effects</label>
                <select
                  value={motionControls.lightingEffects}
                  onChange={(e) => setMotionControls((m) => ({ ...m, lightingEffects: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-2.5 py-1.5 text-slate-900 dark:text-slate-100"
                >
                  {LIGHTING_FX.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Animation Intensity</label>
                <div className="flex gap-1.5">
                  {(['subtle', 'moderate', 'dynamic', 'dramatic'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setMotionControls((m) => ({ ...m, animationIntensity: lvl }))}
                      className={`flex-1 py-1.5 rounded-lg capitalize border cursor-pointer ${
                        motionControls.animationIntensity === lvl
                          ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-700 dark:text-cyan-200 font-semibold'
                          : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={handleBuildMultiScenePlan}
                disabled={!idea.trim() || isPlanning}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl studio-btn-luxury text-white text-sm font-semibold disabled:opacity-45 cursor-pointer"
              >
                {isPlanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#f5e3be]" />}
                <span>{isPlanning ? 'Planning Multi-Scene Sequence...' : `Plan ${targetDurationSec}s Scene Breakdown`}</span>
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleGenerateAllScenes}
                  disabled={isBatchGenerating}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-violet-400/40 bg-violet-500/15 text-violet-800 dark:text-violet-100 text-xs sm:text-sm font-semibold hover:bg-violet-500/25 disabled:opacity-45 cursor-pointer"
                >
                  {isBatchGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />}
                  <span>{isBatchGenerating ? 'Rendering Scenes...' : 'Generate Scenes & Stitch MP4 (Paid Omni)'}</span>
                </button>
                {isBatchGenerating && (
                  <button
                    type="button"
                    onClick={() => { cancelBatchRef.current = true; }}
                    className="px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Stop</span>
                  </button>
                )}
              </div>
            </div>

            {planError && (
              <div className="rounded-xl border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{planError}</span>
              </div>
            )}
          </div>

          {/* Audio & Voiceover Studio Module */}
          <div className="rounded-2xl studio-panel-3d p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-cyan-500" />
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Audio, Voiceover &amp; Sound Track
              </h3>
            </div>

            {/* AI Voiceover */}
            <div className="space-y-2 text-xs">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  AI Voiceover Narration (Gemini 3.8 TTS)
                </span>
                <input
                  type="checkbox"
                  checked={audio.voiceEnabled}
                  onChange={(e) => setAudio((a) => ({ ...a, voiceEnabled: e.target.checked }))}
                  className="accent-cyan-500"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={audio.voiceName}
                  onChange={(e) => setAudio((a) => ({ ...a, voiceName: e.target.value as AudioTrackConfig['voiceName'] }))}
                  className="rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-2 py-1.5"
                >
                  {VOICES.map((v) => <option key={v} value={v}>Voice: {v}</option>)}
                </select>
                <input
                  type="text"
                  value={audio.language}
                  onChange={(e) => setAudio((a) => ({ ...a, language: e.target.value }))}
                  placeholder="en-US"
                  className="rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-2 py-1.5"
                />
              </div>

              <textarea
                value={audio.voiceScript}
                onChange={(e) => setAudio((a) => ({ ...a, voiceScript: e.target.value }))}
                rows={2}
                placeholder="Enter voiceover script or narration..."
                className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-2.5 py-1.5"
              />

              <div className="flex items-center justify-between gap-3">
                <label className="text-[11px] text-slate-500">
                  Vol {Math.round(audio.voiceVolume * 100)}%
                </label>
                <input
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={audio.voiceVolume}
                  onChange={(e) => setAudio((a) => ({ ...a, voiceVolume: Number(e.target.value) }))}
                  className="flex-1 accent-cyan-500"
                />
                <button
                  type="button"
                  onClick={() => handleGenerateAudioTrack('voiceover')}
                  disabled={isGeneratingAudio || (!audio.voiceScript.trim() && !idea.trim())}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/40 text-cyan-700 dark:text-cyan-200 font-semibold cursor-pointer disabled:opacity-45"
                >
                  Generate Voice
                </button>
              </div>
              {audio.voiceAudioUrl && <audio controls src={audio.voiceAudioUrl} className="w-full h-9" />}
            </div>

            {/* Music / Ambient Sound */}
            <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 space-y-2 text-xs">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Music className="w-3.5 h-3.5 text-violet-400" />
                  <span>Background Music / Ambient SFX</span>
                </span>
                <input
                  type="checkbox"
                  checked={audio.musicEnabled}
                  onChange={(e) => setAudio((a) => ({ ...a, musicEnabled: e.target.checked }))}
                  className="accent-cyan-500"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={audio.sfxPreset}
                  onChange={(e) => setAudio((a) => ({ ...a, sfxPreset: e.target.value as AudioTrackConfig['sfxPreset'] }))}
                  className="rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-2 py-1.5"
                >
                  <option value="sub-bass-drone">Sub-Bass Ambient (Free SFX)</option>
                  <option value="cyber-hum">Cyber Lab Hum (Free SFX)</option>
                  <option value="rain">Rainfall Ambience (Free SFX)</option>
                  <option value="wind">Cinematic Wind (Free SFX)</option>
                  <option value="ocean-waves">Ocean Swell (Free SFX)</option>
                  <option value="whoosh">Cinematic Whoosh (Free SFX)</option>
                </select>
                <button
                  type="button"
                  onClick={() => handleGenerateAudioTrack('sfx')}
                  disabled={isGeneratingAudio}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 font-medium cursor-pointer"
                >
                  Synthesize Free SFX
                </button>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={audio.musicPrompt}
                  onChange={(e) => setAudio((a) => ({ ...a, musicPrompt: e.target.value }))}
                  placeholder="Lyria music mood prompt..."
                  className="flex-1 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-2.5 py-1.5"
                />
                <button
                  type="button"
                  onClick={() => handleGenerateAudioTrack('music')}
                  disabled={isGeneratingAudio}
                  className="px-2.5 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/40 text-violet-700 dark:text-violet-200 font-medium cursor-pointer whitespace-nowrap"
                >
                  Lyria AI (Paid)
                </button>
              </div>

              <div className="flex items-center gap-3">
                <label className="text-[11px] text-slate-500">
                  Track Vol {Math.round(audio.musicVolume * 100)}%
                </label>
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

              {audio.musicAudioUrl && <audio controls src={audio.musicAudioUrl} className="w-full h-9" />}
            </div>
          </div>
        </div>

        {/* Right: Multi-Scene Continuity Timeline, Progress & Final MP4 Output */}
        <div className="lg:col-span-7 space-y-5">
          {batchProgress && (
            <div className="rounded-2xl studio-panel-master p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-cyan-700 dark:text-[#f3dbb0]">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{batchProgress.label}</span>
                </span>
                <span className="font-mono">
                  {Math.round((batchProgress.current / batchProgress.total) * 100)}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#e5c585] via-blue-500 to-violet-500 transition-all"
                  style={{ width: `${Math.round((batchProgress.current / batchProgress.total) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {videoError && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{videoError}</span>
            </div>
          )}

          {assembledVideoUrl && (
            <div className="rounded-2xl studio-panel-master p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Final Stitched MP4 Preview
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenInEditor(buildCurrentProductionObject())}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium cursor-pointer"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>Edit Timeline</span>
                  </button>
                  <a
                    href={assembledVideoUrl}
                    download={`pixelmind-video-${Date.now()}.mp4`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-700 dark:text-cyan-200 text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download MP4</span>
                  </a>
                </div>
              </div>
              <video src={assembledVideoUrl} controls className="w-full rounded-xl bg-black max-h-[360px]" />
            </div>
          )}

          {/* Continuity Bible Summary (Editable) */}
          {(characterBible || locationBible) && (
            <div className="rounded-2xl studio-panel-3d p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-cyan-700 dark:text-[#e5c585] mb-1">
                  Locked Character Continuity
                </label>
                <textarea
                  value={characterBible}
                  onChange={(e) => setCharacterBible(e.target.value)}
                  rows={2}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-semibold text-violet-700 dark:text-violet-300 mb-1">
                  Locked Location Continuity
                </label>
                <textarea
                  value={locationBible}
                  onChange={(e) => setLocationBible(e.target.value)}
                  rows={2}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-2.5 py-1.5"
                />
              </div>
            </div>
          )}

          {/* Sequential Scene Engine Cards */}
          <div className="rounded-2xl studio-panel-3d p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Film className="w-4 h-4 text-cyan-500" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Scene Sequence ({scenes.length} scenes · {readyClipCount} clips ready)
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {readyClipCount > 0 && (
                  <button
                    type="button"
                    onClick={() => handleAssembleFinalVideo()}
                    disabled={isAssembling}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-xs font-semibold text-emerald-700 dark:text-emerald-200 cursor-pointer"
                  >
                    {isAssembling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Film className="w-3.5 h-3.5" />}
                    <span>{isAssembling ? 'Stitching MP4...' : 'Stitch Ready Clips (FFmpeg)'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveProduction}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>{savedFlag ? 'Saved!' : 'Save'}</span>
                </button>
                <button
                  type="button"
                  onClick={addScene}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-xs font-semibold text-cyan-700 dark:text-cyan-200 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Scene</span>
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {scenes.map((sc, idx) => (
                <div
                  key={sc.id}
                  className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#060916] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                      <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-600 dark:text-[#e5c585] font-mono text-xs font-bold">
                        #{idx + 1}
                      </span>
                      <input
                        type="text"
                        value={sc.title}
                        onChange={(e) => updateScene(sc.id, { title: e.target.value })}
                        className="font-display text-sm font-semibold bg-transparent text-slate-900 dark:text-white focus:outline-none flex-1"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <input
                        type="number"
                        min={3}
                        max={15}
                        value={sc.durationSec}
                        onChange={(e) => updateScene(sc.id, { durationSec: Math.max(3, Math.min(15, Number(e.target.value) || 5)) })}
                        className="w-12 rounded border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b1022] px-1.5 py-0.5 text-center font-mono"
                        title="Clip seconds (3-15s)"
                      />
                      <select
                        value={sc.transition}
                        onChange={(e) => updateScene(sc.id, { transition: e.target.value as SceneTransitionType })}
                        className="rounded border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b1022] px-1.5 py-0.5"
                      >
                        <option value="cut">Cut</option>
                        <option value="crossfade">Crossfade</option>
                        <option value="fade">Fade</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => generateSingleSceneClip(sc, idx).catch((err) => setVideoError(err.message))}
                        disabled={sc.clipStatus === 'generating'}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-violet-500/15 border border-violet-400/35 text-violet-700 dark:text-violet-200 font-medium cursor-pointer"
                        title="Render or regenerate this scene via paid Omni Video"
                      >
                        <RefreshCw className={`w-3 h-3 ${sc.clipStatus === 'generating' ? 'animate-spin' : ''}`} />
                        <span>{sc.mediaUrl ? 'Regenerate' : 'Render Clip'}</span>
                      </button>

                      <label className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 cursor-pointer hover:border-cyan-500/40">
                        <Upload className="w-3 h-3" />
                        <span>Replace MP4</span>
                        <input
                          type="file"
                          accept="video/mp4,video/webm"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleUploadSceneClip(sc.id, f);
                            e.target.value = '';
                          }}
                        />
                      </label>

                      {scenes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeScene(sc.id)}
                          aria-label={`Remove scene ${idx + 1}`}
                          className="text-slate-400 hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <textarea
                    value={sc.prompt}
                    onChange={(e) => updateScene(sc.id, { prompt: e.target.value })}
                    rows={2}
                    placeholder="Describe action, subject movement, and environment for this scene..."
                    className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b1022] px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-100"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <input
                      type="text"
                      value={sc.cameraMovement}
                      onChange={(e) => updateScene(sc.id, { cameraMovement: e.target.value })}
                      placeholder="Camera movement"
                      className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b1022] px-2.5 py-1.5"
                    />
                    <input
                      type="text"
                      value={sc.lighting}
                      onChange={(e) => updateScene(sc.id, { lighting: e.target.value })}
                      placeholder="Lighting description"
                      className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b1022] px-2.5 py-1.5"
                    />
                  </div>

                  {sc.clipError && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-300">{sc.clipError}</p>
                  )}

                  {sc.mediaUrl && (
                    <video
                      src={sc.mediaUrl}
                      controls
                      className="w-full rounded-lg bg-black max-h-44 border border-white/10"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
