import { GoogleGenAI } from '@google/genai';
import { existsSync } from 'fs';
import type { ProviderModelInfo, ProvidersStatusResponse } from '../src/types';

export const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

export function getGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return key;
}

export function getHfApiToken(): string | null {
  const token = process.env.HF_API_TOKEN?.trim();
  if (!token) return null;
  return token;
}

export function isFfmpegAvailable(): boolean {
  return existsSync('/usr/bin/ffmpeg') || existsSync('/usr/local/bin/ffmpeg');
}

export function createGeminiClient(apiVersion: 'v1' | 'v1beta' = 'v1', timeout = 28000): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion,
    httpOptions: {
      timeout,
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

export async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error('Request timeout while waiting for AI provider response.'));
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function formatAiError(err: unknown): {
  status: number;
  code: string;
  message: string;
} {
  const rawMessage =
    err instanceof Error ? err.message : typeof err === 'string' ? err : 'Unexpected AI service error.';

  if (/API_KEY_INVALID|PERMISSION_DENIED|403|401/i.test(rawMessage)) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      message:
        'API key rejected or lacks permission for this model. Verify GEMINI_API_KEY (or paid tier access) in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota|billing|paid/i.test(rawMessage)) {
    return {
      status: 429,
      code: 'QUOTA_OR_PAID_REQUIRED',
      message:
        'Quota exceeded or paid-tier billing required for this model. Free-tier vision, storyboard, prompt tools, and TTS remain available, or upgrade your API key in Settings > Secrets.',
    };
  }
  if (/NOT_FOUND|404/i.test(rawMessage)) {
    return {
      status: 502,
      code: 'MODEL_NOT_FOUND',
      message: 'The requested AI model endpoint was not found. Please check model selection.',
    };
  }
  if (/service_unavailable|503|high demand|timeout|aborted/i.test(rawMessage)) {
    return {
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message:
        'The AI model is temporarily experiencing high demand or timed out. Please try again in a few moments.',
    };
  }

  return {
    status: 500,
    code: 'AI_ERROR',
    message: rawMessage,
  };
}

export function getProvidersStatus(): ProvidersStatusResponse {
  const geminiKeyConfigured = Boolean(getGeminiApiKey());
  const hfTokenConfigured = Boolean(getHfApiToken());
  const ffmpegAvailable = isFfmpegAvailable();

  const models: ProviderModelInfo[] = [
    {
      id: 'gemini-4-hydrogen',
      name: 'Gemini 4 Hydrogen',
      provider: 'Google Gemini',
      tier: 'free',
      available: geminiKeyConfigured,
      capabilities: ['vision-to-prompt', 'storyboard-director', 'prompt-engineering', 'video-planning', 'assistant'],
      note: 'Fast multimodal vision, storyboard direction, and text model included on standard GEMINI_API_KEY (5 RPM free tier).',
    },
    {
      id: 'gemini-3.5-flash-lite',
      name: 'Gemini 3.5 Flash Lite',
      provider: 'Google Gemini',
      tier: 'free',
      available: geminiKeyConfigured,
      capabilities: ['vision-to-prompt', 'prompt-engineering', 'assistant'],
      note: 'Ultra-lightweight model optimized for low-latency prompt drafting.',
    },
    {
      id: 'gemini-3.8-flash-lite-tts',
      name: 'Gemini 3.8 Flash Lite TTS',
      provider: 'Google Gemini Audio (v1beta)',
      tier: 'free',
      available: geminiKeyConfigured,
      capabilities: ['voiceover', 'tts', 'multilingual-speech'],
      note: 'Low-latency AI voiceover generator (WAV 24kHz) supporting multiple voices & languages on standard GEMINI_API_KEY.',
    },
    {
      id: 'gemini-3.8-flash-tts',
      name: 'Gemini 3.8 Flash TTS (Dialogue)',
      provider: 'Google Gemini Audio (v1beta)',
      tier: 'free',
      available: geminiKeyConfigured,
      capabilities: ['voiceover', 'dual-speaker-dialogue', 'voice-design'],
      note: 'Flagship voice design and dual-speaker screenplay dialogue synthesizer.',
    },
    {
      id: 'black-forest-labs/FLUX.1-schnell',
      name: 'FLUX.1 Schnell (Hugging Face)',
      provider: 'Hugging Face Inference',
      tier: 'byok',
      available: hfTokenConfigured,
      capabilities: ['text-to-image'],
      supportedResolutions: ['1024px'],
      supportedAspectRatios: ['1:1', '16:9', '9:16', '4:5', '3:2'],
      note: hfTokenConfigured
        ? 'Active via server HF_API_TOKEN.'
        : 'Optional free-tier Hugging Face inference: add HF_API_TOKEN to server Secrets.',
    },
    {
      id: 'black-forest-labs/FLUX.1-dev',
      name: 'FLUX.1 Dev (Hugging Face)',
      provider: 'Hugging Face Inference',
      tier: 'byok',
      available: hfTokenConfigured,
      capabilities: ['text-to-image'],
      supportedResolutions: ['1024px'],
      supportedAspectRatios: ['1:1', '16:9', '9:16', '4:5', '3:2'],
      note: hfTokenConfigured
        ? 'Higher-detail FLUX.1-dev active via server HF_API_TOKEN.'
        : 'Optional Hugging Face inference: add HF_API_TOKEN to server Secrets.',
    },
    {
      id: 'gemini-3.1-flash-lite-image',
      name: 'Gemini 3.1 Flash Lite Image',
      provider: 'Google Gemini',
      tier: 'paid',
      available: false,
      capabilities: ['text-to-image', 'image-to-image', 'image-editing'],
      supportedResolutions: ['1K'],
      supportedAspectRatios: ['1:1', '16:9', '9:16', '4:5', '3:2'],
      note: 'Fast image synthesis & image-to-image editing. Requires a billing-enabled Gemini API key.',
    },
    {
      id: 'gemini-nano-banana-3',
      name: 'Nano Banana 3',
      provider: 'Google Gemini',
      tier: 'paid',
      available: false,
      capabilities: ['text-to-image', 'image-to-image', 'image-editing'],
      supportedResolutions: ['1K', '2K', '4K'],
      supportedAspectRatios: ['1:1', '16:9', '9:16', '4:5', '3:2'],
      note: 'High-resolution 1K/2K/4K image synthesis & reference editing. Requires a billing-enabled Gemini API key.',
    },
    {
      id: 'gemini-omni-1.2-flash',
      name: 'Gemini Omni 1.2 Flash',
      provider: 'Google Gemini (v1beta)',
      tier: 'paid',
      available: false,
      capabilities: ['text-to-video', 'image-to-video', 'multi-scene-clip', 'video-extension'],
      supportedResolutions: ['360p', '720p', '1080p'],
      supportedAspectRatios: ['16:9', '9:16'],
      maxClipSeconds: 15,
      note: 'Generates 3s–15s MP4 clips per request; stitched via FFmpeg for 30s–5m videos. Requires a billing-enabled Gemini API key.',
    },
    {
      id: 'lyria-3-clip-preview',
      name: 'Lyria 3 Clip & Pro Music',
      provider: 'Google Gemini (v1beta)',
      tier: 'paid',
      available: false,
      capabilities: ['background-music', 'soundtrack'],
      note: 'Generates 30s or full-length MP3 music tracks. Requires a billing-enabled Gemini API key.',
    },
  ];

  return {
    geminiKeyConfigured,
    hfTokenConfigured,
    ffmpegAvailable,
    models,
  };
}
