export type NavSection =
  | 'dashboard'
  | 'image-to-prompt'
  | 'image-generator'
  | 'storyboard-studio'
  | 'video-generator'
  | 'video-editor'
  | 'image-editor'
  | 'prompt-enhancer'
  | 'background-remover'
  | 'ai-assistant'
  | 'media-library'
  | 'projects'
  | 'history'
  | 'favorites'
  | 'settings';

export type ThemeMode = 'dark' | 'light';

export type PerformanceMode = 'auto' | 'balanced' | 'high' | 'low';

export type FocusMode =
  | 'balanced'
  | 'photorealistic'
  | 'cinematic'
  | '3d-render'
  | 'artistic'
  | 'minimal';

export type PromptLength = 'compact' | 'standard' | 'ultra-detailed';

export type RealismLevel = 'natural' | 'photorealistic' | 'hyper-realistic' | 'stylized';

export interface ImageToPromptOptions {
  language: string;
  promptLength: PromptLength;
  realismLevel: RealismLevel;
  photographyStyle: string;
  artisticStyle: string;
  cameraPreference: string;
  lightingPreference: string;
}

export interface PromptAnalysis {
  detailedPrompt: string;
  shortPrompt: string;
  photorealisticPrompt: string;
  cinematicPrompt: string;
  render3DPrompt: string;
  artisticPrompt: string;
  negativePrompt: string;
  photographyStyle: string;
  cameraSettings: string;
  imageDescription: string;
}

export interface UploadedImageInfo {
  id: string;
  dataUrl: string;
  base64: string;
  mimeType: string;
  fileName: string;
  fileSize: number;
  width: number;
  height: number;
}

export type LibraryItemType =
  | 'image-to-prompt'
  | 'generated-image'
  | 'generated-video'
  | 'generated-audio'
  | 'storyboard'
  | 'edited-image'
  | 'prompt-studio'
  | 'video-plan';

export interface LibraryItem {
  id: string;
  type: LibraryItemType;
  title: string;
  createdAt: string;
  isFavorite: boolean;
  projectTag?: string;
  thumbnailDataUrl?: string;
  fullMediaDataUrl?: string;
  mediaUrl?: string;
  mediaMimeType?: string;
  width?: number;
  height?: number;
  durationSec?: number;
  focusMode?: FocusMode;
  promptText?: string;
  negativePrompt?: string;
  analysis?: PromptAnalysis;
  storyboardData?: StoryboardProduction;
  meta?: Record<string, string>;
}

export interface ProjectCollection {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  itemIds: string[];
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  suggestedPrompt?: string;
  timestamp: string;
}

export interface AppSettings {
  theme: ThemeMode;
  performanceMode: PerformanceMode;
  animationsEnabled: boolean;
  backgroundParticles: boolean;
  language: string;
  preferredTextProvider: 'gemini';
  preferredImageProvider: 'gemini-image' | 'huggingface';
  preferredVideoProvider: 'gemini-video';
}

export interface ProviderModelInfo {
  id: string;
  name: string;
  provider: string;
  tier: 'free' | 'paid' | 'byok';
  available: boolean;
  capabilities: string[];
  supportedResolutions?: string[];
  supportedAspectRatios?: string[];
  maxClipSeconds?: number;
  note: string;
}

export interface ProvidersStatusResponse {
  geminiKeyConfigured: boolean;
  hfTokenConfigured: boolean;
  ffmpegAvailable: boolean;
  models: ProviderModelInfo[];
}

export type VideoFormatCategory =
  | 'text-to-video'
  | 'image-to-video'
  | 'reference-to-video'
  | 'cinematic'
  | 'product-ad'
  | 'story'
  | 'social'
  | 'promo'
  | 'short-film';

export type VideoTargetDurationSec = 5 | 10 | 15 | 30 | 60 | 120 | 300;

export type SceneTransitionType = 'cut' | 'crossfade' | 'fade';

export interface ImageToVideoMotionControls {
  cameraMovement: string;
  subjectMovement: string;
  backgroundAnimation: string;
  cinematicZoom: string;
  cameraRotation: string;
  environmentalMotion: string;
  lightingEffects: string;
  animationIntensity: 'subtle' | 'moderate' | 'dynamic' | 'dramatic';
}

export interface VideoSceneItem {
  id: string;
  title: string;
  prompt: string;
  cameraAngle?: string;
  cameraMovement: string;
  motionIntensity: 'subtle' | 'moderate' | 'dynamic' | 'dramatic';
  lighting: string;
  transition: SceneTransitionType;
  voiceoverLine?: string;
  voiceoverAudioUrl?: string;
  durationSec: number;
  trimStartSec?: number;
  trimEndSec?: number;
  mediaUrl?: string;
  clipStatus?: 'pending' | 'generating' | 'ready' | 'error';
  clipError?: string;
  referenceImageDataUrl?: string;
}

export interface AudioTrackConfig {
  voiceEnabled: boolean;
  voiceModel: 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts';
  voiceStyle: string;
  voiceName: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  language: string;
  voiceScript: string;
  voiceAudioUrl?: string;
  voiceVolume: number;
  musicEnabled: boolean;
  musicSource: 'lyria-clip' | 'lyria-pro' | 'procedural-sfx';
  musicPrompt: string;
  sfxPreset: 'rain' | 'wind' | 'sub-bass-drone' | 'ocean-waves' | 'cyber-hum' | 'whoosh';
  musicAudioUrl?: string;
  musicVolume: number;
}

export interface StoryboardProduction {
  id: string;
  title: string;
  idea: string;
  format: VideoFormatCategory;
  visualStyle: string;
  aspectRatio: '16:9' | '9:16' | '1:1';
  targetDurationSec: VideoTargetDurationSec;
  storyConcept: string;
  characterBible: string;
  locationBible: string;
  musicSuggestion: string;
  voiceoverScript: string;
  scenes: VideoSceneItem[];
  audio: AudioTrackConfig;
  exportedVideoUrl?: string;
  updatedAt: string;
}

export interface VideoExportOptions {
  aspectRatio: '16:9' | '9:16' | '1:1';
  resolution: '360p' | '720p' | '1080p';
  fps: 24 | 30;
  includeAudio: boolean;
  transitionDurationSec: number;
}

export interface AppNotification {
  id: string;
  title: string;
  detail: string;
  time: string;
  read: boolean;
}
