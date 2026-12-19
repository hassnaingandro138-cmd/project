import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { createReadStream, promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  ALLOWED_IMAGE_MIMES,
  createGeminiClient,
  formatAiError,
  getHfApiToken,
  getProvidersStatus,
  isFfmpegAvailable,
  withTimeout,
} from './server/aiService.ts';
import {
  assembleVideoTimeline,
  resolveSafeMediaPath,
  saveMediaBuffer,
  synthesizeProceduralAmbientWav,
} from './server/videoAssembler.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Module-scope client cache so v1 and v1beta clients are reused across requests
const geminiClientCache = new Map<string, NonNullable<ReturnType<typeof createGeminiClient>>>();
function getCachedGeminiClient(
  apiVersion: 'v1' | 'v1beta' = 'v1',
  timeout = 30000
): ReturnType<typeof createGeminiClient> {
  const key = `${apiVersion}:${timeout}:${process.env.GEMINI_API_KEY || ''}`;
  const cached = geminiClientCache.get(key);
  if (cached) return cached;
  const fresh = createGeminiClient(apiVersion, timeout);
  if (fresh) {
    geminiClientCache.set(key, fresh);
  }
  return fresh;
}

const BCP47_MAP: Record<string, string> = {
  english: 'en-US',
  en: 'en-US',
  spanish: 'es-ES',
  es: 'es-ES',
  french: 'fr-FR',
  fr: 'fr-FR',
  german: 'de-DE',
  de: 'de-DE',
  italian: 'it-IT',
  it: 'it-IT',
  portuguese: 'pt-BR',
  pt: 'pt-BR',
  japanese: 'ja-JP',
  ja: 'ja-JP',
  korean: 'ko-KR',
  ko: 'ko-KR',
  chinese: 'zh-CN',
  mandarin: 'zh-CN',
  zh: 'zh-CN',
  hindi: 'hi-IN',
  hi: 'hi-IN',
  arabic: 'ar-EG',
  ar: 'ar-EG',
};

function normalizeBcp47Language(lang: unknown): string {
  const raw = String(lang || 'en-US').trim();
  if (!raw) return 'en-US';
  if (/^[a-z]{2,3}-[A-Z]{2}$/.test(raw)) return raw;
  const mapped = BCP47_MAP[raw.toLowerCase()];
  if (mapped) return mapped;
  return 'en-US';
}

async function runTextInteractionWithFallback(
  ai: NonNullable<ReturnType<typeof createGeminiClient>>,
  preferredModel: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite',
  payloadBuilder: (model: string) => Record<string, unknown>,
  timeoutMs: number
): Promise<{ interaction: { output_text?: string }; modelUsed: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite' }> {
  try {
    const res = await withTimeout(
      ai.interactions.create({
        ...payloadBuilder(preferredModel),
        stream: false,
      } as unknown as Parameters<typeof ai.interactions.create>[0]),
      timeoutMs
    );
    return {
      interaction: res as { output_text?: string },
      modelUsed: preferredModel,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const shouldFallback =
      preferredModel === 'gemini-4-hydrogen' &&
      /503|high demand|429|RESOURCE_EXHAUSTED|timeout|UNAVAILABLE/i.test(msg);
    if (!shouldFallback) throw err;
    const res = await withTimeout(
      ai.interactions.create({
        ...payloadBuilder('gemini-3.5-flash-lite'),
        stream: false,
      } as unknown as Parameters<typeof ai.interactions.create>[0]),
      timeoutMs
    );
    return {
      interaction: res as { output_text?: string },
      modelUsed: 'gemini-3.5-flash-lite',
    };
  }
}

const MIME_BY_EXT: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '50mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const status = getProvidersStatus();
    res.json({
      ok: true,
      apiKeyConfigured: status.geminiKeyConfigured,
      hfTokenConfigured: status.hfTokenConfigured,
      ffmpegAvailable: status.ffmpegAvailable,
    });
  });

  app.get('/api/providers', (_req: Request, res: Response) => {
    res.json(getProvidersStatus());
  });

  // Safe Range-capable media streaming endpoint for server-stored MP4, WAV, MP3, PNG assets
  app.get('/api/media/:fileName', async (req: Request, res: Response) => {
    const fileName = String(req.params.fileName || '');
    const resolved = resolveSafeMediaPath(fileName);
    if (!resolved) {
      res.status(400).json({ code: 'INVALID_MEDIA_NAME', error: 'Invalid media filename.' });
      return;
    }

    try {
      const stat = await fs.stat(resolved);
      if (!stat.isFile()) {
        res.status(404).json({ code: 'NOT_FOUND', error: 'Media file not found.' });
        return;
      }

      const ext = path.extname(fileName).toLowerCase();
      const contentType = MIME_BY_EXT[ext] || 'application/octet-stream';
      const total = stat.size;
      const range = req.headers.range;

      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'private, max-age=3600');

      if (range) {
        const match = range.match(/bytes=(\d*)-(\d*)/);
        const start = match?.[1] ? Math.min(Number(match[1]), total - 1) : 0;
        const end = match?.[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
        if (start > end || Number.isNaN(start) || Number.isNaN(end)) {
          res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
          return;
        }
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(end - start + 1));
        createReadStream(resolved, { start, end }).pipe(res);
      } else {
        res.setHeader('Content-Length', String(total));
        createReadStream(resolved).pipe(res);
      }
    } catch {
      res.status(404).json({ code: 'NOT_FOUND', error: 'Media asset expired or not found.' });
    }
  });

  // Upload user local video/audio clip to server temp cache for Video Editor assembly
  app.post(
    '/api/upload-clip',
    express.raw({ type: ['video/mp4', 'video/webm', 'audio/wav', 'audio/mpeg', 'application/octet-stream'], limit: '60mb' }),
    async (req: Request, res: Response) => {
      const buf = Buffer.isBuffer(req.body) ? req.body : null;
      if (!buf || buf.length === 0) {
        res.status(400).json({ code: 'EMPTY_UPLOAD', error: 'Uploaded clip payload is empty.' });
        return;
      }
      const ctype = String(req.headers['content-type'] || '').toLowerCase();
      const ext = ctype.includes('webm')
        ? 'webm'
        : ctype.includes('wav')
          ? 'wav'
          : ctype.includes('mpeg') || ctype.includes('mp3')
            ? 'mp3'
            : 'mp4';
      try {
        const saved = await saveMediaBuffer(buf, ext, 'user-clip');
        res.json({
          mediaUrl: saved.mediaUrl,
          fileName: saved.fileName,
          sizeBytes: saved.sizeBytes,
        });
      } catch (err) {
        res.status(500).json({
          code: 'UPLOAD_FAILED',
          error: err instanceof Error ? err.message : 'Failed to store uploaded clip.',
        });
      }
    }
  );

  // 1. Vision Image-to-Prompt Analysis (16 visual dimensions -> 7 prompt formats)
  app.post('/api/analyze-image', async (req: Request, res: Response) => {
    const ai = getCachedGeminiClient('v1', 30000);
    if (!ai) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error:
          'GEMINI_API_KEY is not configured. Open Settings > Secrets in AI Studio and add a valid GEMINI_API_KEY to enable AI vision analysis.',
      });
      return;
    }

    const {
      imageBase64,
      mimeType,
      focusMode = 'balanced',
      variation = false,
      model = 'gemini-4-hydrogen',
      options = {},
    } = req.body ?? {};

    if (typeof imageBase64 !== 'string' || imageBase64.trim().length < 16) {
      res.status(400).json({
        code: 'INVALID_IMAGE',
        error: 'Please upload a valid image before requesting analysis.',
      });
      return;
    }

    const normalizedMime =
      typeof mimeType === 'string' && mimeType.toLowerCase() === 'image/jpg'
        ? 'image/jpeg'
        : String(mimeType || '').toLowerCase();

    if (!ALLOWED_IMAGE_MIMES.has(normalizedMime)) {
      res.status(400).json({
        code: 'UNSUPPORTED_FORMAT',
        error: 'Unsupported image format. Please use PNG, JPG, JPEG, or WEBP.',
      });
      return;
    }

    const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
    const selectedModel =
      model === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash-lite' : 'gemini-4-hydrogen';

    const language = String(options?.language || 'English');
    const promptLength = String(options?.promptLength || 'standard');
    const realismLevel = String(options?.realismLevel || 'photorealistic');
    const photographyPref = String(options?.photographyStyle || 'Auto-detect from image');
    const artisticPref = String(options?.artisticStyle || 'Auto-detect from image');
    const cameraPref = String(options?.cameraPreference || 'Auto-detect from image');
    const lightingPref = String(options?.lightingPreference || 'Auto-detect from image');

    const lengthInstruction =
      promptLength === 'compact'
        ? 'Keep detailedPrompt around 55-85 words.'
        : promptLength === 'ultra-detailed'
          ? 'Make detailedPrompt richly expansive at 170-240 words.'
          : 'Make detailedPrompt 100-165 words.';

    const regenDirective = variation
      ? 'This is a regeneration pass: stay 100% faithful to the actual visual content while using fresh phrasing and refined compositional nuance.'
      : '';

    const systemInstruction = `You are PIXELMIND AI, an elite visual analyst and prompt architect.
Examine the uploaded image carefully and strictly describe ONLY what is genuinely visible in the image. Never hallucinate subjects or details absent from the image.
Analyze all 16 visual dimensions accurately:
1. Main subject 2. Subject appearance 3. Environment 4. Background 5. Lighting 6. Camera angle 7. Camera lens 8. Photography style 9. Composition 10. Color grading 11. Textures 12. Materials 13. Shadows 14. Depth of field 15. Artistic details 16. Overall atmosphere.

User Preferences:
- Output Language: ${language}
- Focus Mode: ${focusMode}
- Realism Level: ${realismLevel}
- Photography Style Preference: ${photographyPref}
- Artistic Style Preference: ${artisticPref}
- Camera Settings Preference: ${cameraPref}
- Lighting Preference: ${lightingPref}
- ${lengthInstruction}
${regenDirective}
Return strictly valid JSON matching the schema.`;

    try {
      const { interaction, modelUsed } = await runTextInteractionWithFallback(
        ai,
        selectedModel,
        (activeModel) => ({
          model: activeModel,
          system_instruction: systemInstruction,
          generation_config:
            activeModel === 'gemini-4-hydrogen' ? { thinking_level: 'medium' } : undefined,
          input: [
            {
              type: 'image',
              mime_type: normalizedMime,
              data: cleanBase64,
            },
            {
              type: 'text',
              text: 'Analyze this image across all 16 visual dimensions and produce all structured prompt variations.',
            },
          ],
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                detailedPrompt: { type: 'string' },
                shortPrompt: { type: 'string' },
                photorealisticPrompt: { type: 'string' },
                cinematicPrompt: { type: 'string' },
                render3DPrompt: { type: 'string' },
                artisticPrompt: { type: 'string' },
                negativePrompt: { type: 'string' },
                photographyStyle: { type: 'string' },
                cameraSettings: { type: 'string' },
                imageDescription: { type: 'string' },
              },
              required: [
                'detailedPrompt',
                'shortPrompt',
                'photorealisticPrompt',
                'cinematicPrompt',
                'render3DPrompt',
                'artisticPrompt',
                'negativePrompt',
                'photographyStyle',
                'cameraSettings',
                'imageDescription',
              ],
            },
          },
        }),
        32000
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          code: 'EMPTY_RESPONSE',
          error: 'Vision model returned an empty response. Please try again.',
        });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({ analysis: parsed, modelUsed });
    } catch (err) {
      const formatted = formatAiError(err);
      res.status(formatted.status).json({
        code: formatted.code,
        error: formatted.message,
      });
    }
  });

  // 2. Prompt Enhancer
  app.post('/api/enhance-prompt', async (req: Request, res: Response) => {
    const ai = getCachedGeminiClient('v1', 25000);
    if (!ai) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets.',
      });
      return;
    }

    const { prompt, style = 'balanced', language = 'English' } = req.body ?? {};
    if (typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ code: 'INVALID_PROMPT', error: 'Provide a prompt to enhance.' });
      return;
    }

    try {
      const { interaction } = await runTextInteractionWithFallback(
        ai,
        'gemini-4-hydrogen',
        (activeModel) => ({
          model: activeModel,
          system_instruction: `You are PIXELMIND AI Prompt Enhancer. Elevate the user's prompt with rich lighting, camera optics, material textures, and compositional clarity while preserving the core subject. Output in ${language}. Style focus: ${style}. Return valid JSON.`,
          generation_config: activeModel === 'gemini-4-hydrogen' ? { thinking_level: 'low' } : undefined,
          input: prompt.trim(),
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                enhancedPrompt: { type: 'string' },
                negativePrompt: { type: 'string' },
                notes: { type: 'string' },
              },
              required: ['enhancedPrompt', 'negativePrompt', 'notes'],
            },
          },
        }),
        25000
      );

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json(parsed);
    } catch (err) {
      const formatted = formatAiError(err);
      res.status(formatted.status).json({ code: formatted.code, error: formatted.message });
    }
  });

  // 3. Advanced Prompt Engineering Studio (10 specialized tools)
  app.post('/api/prompt-studio', async (req: Request, res: Response) => {
    const ai = getCachedGeminiClient('v1', 28000);
    if (!ai) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets.',
      });
      return;
    }

    const {
      tool = 'enhancer',
      subject,
      tone = 'cinematic',
      language = 'English',
      details = '',
    } = req.body ?? {};

    if (typeof subject !== 'string' || !subject.trim()) {
      res.status(400).json({ code: 'INVALID_INPUT', error: 'Please enter a concept or base prompt.' });
      return;
    }

    const toolInstructions: Record<string, string> = {
      enhancer: 'Enhance and expand this prompt with vivid sensory, lighting, material, and compositional detail.',
      rewriter: 'Rewrite this prompt into 3 distinct creative interpretations plus one master unified prompt.',
      negative: 'Craft a precision negative prompt preventing anatomical, lighting, artifact, and framing flaws tailored to the concept.',
      cinematic: 'Engineer a cinematic film-still prompt specifying aspect feel, anamorphic/spherical lens, color grading, and dramatic lighting.',
      '3d-render': 'Engineer a physically-based 3D render prompt specifying Octane/Unreal/Blender style shaders, subsurface scattering, rim light, and geometry.',
      product: 'Engineer a luxury commercial product photography prompt specifying studio softboxes, surface materials, reflections, and macro lens specs.',
      portrait: 'Engineer an editorial portrait prompt specifying 85mm/50mm optics, catchlights, skin micro-texture, wardrobe, and depth of field.',
      architecture: 'Engineer an architectural visualization prompt specifying tilt-shift perspective, golden/blue hour lighting, structural materials, and scale.',
      'video-scene': 'Engineer a dynamic AI video scene prompt describing temporal motion, camera tracking, subject action, and environmental movement.',
      character: 'Engineer a cohesive character design sheet / concept prompt detailing silhouette, attire, materials, facial features, and pose.',
    };

    const directive = toolInstructions[String(tool)] ?? toolInstructions.enhancer;

    try {
      const { interaction } = await runTextInteractionWithFallback(
        ai,
        'gemini-4-hydrogen',
        (activeModel) => ({
          model: activeModel,
          system_instruction: `You are PIXELMIND AI Prompt Engineering Studio. ${directive} Tone: ${tone}. Language: ${language}. Return valid JSON.`,
          generation_config: activeModel === 'gemini-4-hydrogen' ? { thinking_level: 'low' } : undefined,
          input: `Concept / Base Input:\n${subject.trim()}\n\nAdditional Notes:\n${String(details || 'None')}`,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                primaryPrompt: { type: 'string' },
                variations: {
                  type: 'array',
                  items: { type: 'string' },
                },
                negativePrompt: { type: 'string' },
                technicalNotes: { type: 'string' },
              },
              required: ['primaryPrompt', 'variations', 'negativePrompt', 'technicalNotes'],
            },
          },
        }),
        28000
      );

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json(parsed);
    } catch (err) {
      const formatted = formatAiError(err);
      res.status(formatted.status).json({ code: formatted.code, error: formatted.message });
    }
  });

  // 4. Video Prompt Enhancer & Scene Sequence Builder (Free tier Gemini Text/Vision)
  app.post('/api/video-scene-plan', async (req: Request, res: Response) => {
    const ai = getCachedGeminiClient('v1', 28000);
    if (!ai) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets.',
      });
      return;
    }

    const {
      idea,
      visualStyle = 'Cinematic',
      cameraMovement = 'Slow Dolly In',
      motionIntensity = 'moderate',
      aspectRatio = '16:9',
      referenceImageBase64,
      referenceMimeType,
    } = req.body ?? {};

    if (typeof idea !== 'string' || !idea.trim()) {
      res.status(400).json({ code: 'INVALID_IDEA', error: 'Describe your video scene idea first.' });
      return;
    }

    const inputParts: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
    > = [];

    if (
      typeof referenceImageBase64 === 'string' &&
      referenceImageBase64.length > 20 &&
      typeof referenceMimeType === 'string' &&
      ALLOWED_IMAGE_MIMES.has(referenceMimeType.toLowerCase())
    ) {
      inputParts.push({
        type: 'image',
        mime_type: referenceMimeType.toLowerCase() === 'image/jpg' ? 'image/jpeg' : referenceMimeType.toLowerCase(),
        data: referenceImageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, ''),
      });
    }

    inputParts.push({
      type: 'text',
      text: `Transform this concept into a polished AI video generation prompt and 3-beat scene storyboard:
Concept: ${idea.trim()}
Visual Style: ${visualStyle}
Camera Movement: ${cameraMovement}
Motion Intensity: ${motionIntensity}
Aspect Ratio: ${aspectRatio}`,
    });

    try {
      const { interaction } = await runTextInteractionWithFallback(
        ai,
        'gemini-4-hydrogen',
        (activeModel) => ({
          model: activeModel,
          system_instruction:
            'You are PIXELMIND AI Video Director. Craft production-grade video prompts describing motion, camera choreography, lighting transitions, and atmospheric continuity. Return strictly valid JSON.',
          generation_config: activeModel === 'gemini-4-hydrogen' ? { thinking_level: 'low' } : undefined,
          input: inputParts,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                enhancedVideoPrompt: { type: 'string' },
                motionDescription: { type: 'string' },
                lightingNotes: { type: 'string' },
                scenes: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      title: { type: 'string' },
                      prompt: { type: 'string' },
                      cameraMovement: { type: 'string' },
                      lighting: { type: 'string' },
                      durationSec: { type: 'number' },
                    },
                    required: ['title', 'prompt', 'cameraMovement', 'lighting', 'durationSec'],
                  },
                },
              },
              required: ['enhancedVideoPrompt', 'motionDescription', 'lightingNotes', 'scenes'],
            },
          },
        }),
        28000
      );

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json(parsed);
    } catch (err) {
      const formatted = formatAiError(err);
      res.status(formatted.status).json({ code: formatted.code, error: formatted.message });
    }
  });

  // 4B. AI Storyboard & Long-Video Continuity Director (Free-tier Gemini)
  app.post('/api/storyboard', async (req: Request, res: Response) => {
    const ai = getCachedGeminiClient('v1', 42000);
    if (!ai) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to run the AI Storyboard Director.',
      });
      return;
    }

    const {
      idea,
      targetDurationSec = 30,
      format = 'cinematic',
      visualStyle = 'Cinematic Film',
      aspectRatio = '16:9',
      language = 'English',
      referenceImageBase64,
      referenceMimeType,
    } = req.body ?? {};

    if (typeof idea !== 'string' || !idea.trim()) {
      res.status(400).json({ code: 'INVALID_IDEA', error: 'Enter a story idea or video concept first.' });
      return;
    }

    const targetSec = Math.max(5, Math.min(300, Number(targetDurationSec) || 30));
    // Divide target duration into clips that respect native 5s-15s clip synthesis constraints
    const sceneConfigByTarget: Array<{ maxTarget: number; count: number; clipSec: number }> = [
      { maxTarget: 5, count: 1, clipSec: 5 },
      { maxTarget: 10, count: 2, clipSec: 5 },
      { maxTarget: 15, count: 2, clipSec: 8 },
      { maxTarget: 30, count: 4, clipSec: 8 },
      { maxTarget: 60, count: 6, clipSec: 10 },
      { maxTarget: 120, count: 12, clipSec: 10 },
      { maxTarget: 300, count: 24, clipSec: 13 },
    ];
    const planRule =
      sceneConfigByTarget.find((r) => targetSec <= r.maxTarget) ||
      sceneConfigByTarget[sceneConfigByTarget.length - 1];

    const inputParts: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
    > = [];

    if (
      typeof referenceImageBase64 === 'string' &&
      referenceImageBase64.length > 20 &&
      typeof referenceMimeType === 'string' &&
      ALLOWED_IMAGE_MIMES.has(referenceMimeType.toLowerCase())
    ) {
      inputParts.push({
        type: 'image',
        mime_type: referenceMimeType.toLowerCase() === 'image/jpg' ? 'image/jpeg' : referenceMimeType.toLowerCase(),
        data: referenceImageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, ''),
      });
    }

    inputParts.push({
      type: 'text',
      text: `Create a cohesive production storyboard for a ${targetSec}-second video divided into EXACTLY ${planRule.count} sequential scenes (about ${planRule.clipSec}s per scene).
Concept: ${idea.trim()}
Format Mode: ${format}
Visual Style: ${visualStyle}
Aspect Ratio: ${aspectRatio}
Language for Voiceover & Titles: ${language}

IMPORTANT CONTINUITY RULES:
- Define a concrete Character/Subject Bible (hair, face, clothing colors, props) and Location Bible (architecture, time of day, weather, color palette) and carry those exact visual descriptors consistently into every scene prompt so separate generated clips match visually.
- Each scene's \`prompt\` must be self-contained for video generation (mentioning subject appearance, action, setting, lighting, and camera motion).`,
    });

    try {
      const { interaction, modelUsed } = await runTextInteractionWithFallback(
        ai,
        'gemini-4-hydrogen',
        (activeModel) => ({
          model: activeModel,
          system_instruction:
            'You are PIXELMIND AI Master Storyboard & Film Director. Output strictly valid JSON designing multi-scene productions with seamless visual continuity, camera choreography, lighting direction, transitions, music cues, and synchronized voiceover script.',
          generation_config: activeModel === 'gemini-4-hydrogen' ? { thinking_level: 'low' } : undefined,
          input: inputParts,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                storyConcept: { type: 'string' },
                characterBible: { type: 'string' },
                locationBible: { type: 'string' },
                musicSuggestion: { type: 'string' },
                voiceoverScript: { type: 'string' },
                scenes: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      title: { type: 'string' },
                      prompt: { type: 'string' },
                      cameraAngle: { type: 'string' },
                      cameraMovement: { type: 'string' },
                      lighting: { type: 'string' },
                      transition: { type: 'string', enum: ['cut', 'crossfade', 'fade'] },
                      voiceoverLine: { type: 'string' },
                      durationSec: { type: 'number' },
                    },
                    required: [
                      'title',
                      'prompt',
                      'cameraAngle',
                      'cameraMovement',
                      'lighting',
                      'transition',
                      'voiceoverLine',
                      'durationSec',
                    ],
                  },
                },
              },
              required: [
                'title',
                'storyConcept',
                'characterBible',
                'locationBible',
                'musicSuggestion',
                'voiceoverScript',
                'scenes',
              ],
            },
          },
        }),
        42000
      );

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json({
        ...parsed,
        targetDurationSec: targetSec,
        recommendedClipSec: planRule.clipSec,
        modelUsed,
      });
    } catch (err) {
      const formatted = formatAiError(err);
      res.status(formatted.status).json({ code: formatted.code, error: formatted.message });
    }
  });

  // 5. Real Image Generation Endpoint (Supports 1-4 variations, Text-to-Image & Image-to-Image, HF Free BYOK OR Paid Gemini Image)
  app.post('/api/generate-image', async (req: Request, res: Response) => {
    const {
      prompt,
      negativePrompt = '',
      style = 'Photorealistic',
      aspectRatio = '1:1',
      resolution = '1K',
      quality = 'high',
      count = 1,
      provider = 'gemini-image',
      model = 'gemini-3.1-flash-lite-image',
      referenceImageBase64,
      referenceMimeType,
    } = req.body ?? {};

    if (typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ code: 'INVALID_PROMPT', error: 'Please enter a prompt to generate an image.' });
      return;
    }

    const variationCount = Math.max(1, Math.min(4, Number(count) || 1));
    const qualitySuffix =
      quality === 'ultra'
        ? ', ultra-detailed, masterpiece optics, sharp focus, studio grade finishing'
        : quality === 'high'
          ? ', high detail, crisp lighting, clean textures'
          : '';
    const baseFullPrompt = `${style} style: ${prompt.trim()}${qualitySuffix}${negativePrompt.trim() ? `. Avoid: ${negativePrompt.trim()}` : ''}`;

    const variationDirectives = [
      '',
      ' (subtle compositional variation, alternate lighting balance)',
      ' (alternate framing perspective, rich depth nuance)',
      ' (expressive color grading variation, refined focal emphasis)',
    ];

    // Option A: Hugging Face Free Inference API (FLUX.1-schnell or FLUX.1-dev)
    if (provider === 'huggingface') {
      const hfToken = getHfApiToken();
      if (!hfToken) {
        res.status(503).json({
          code: 'HF_TOKEN_MISSING',
          error:
            'HF_API_TOKEN is not configured on the server. Add a free Hugging Face token to HF_API_TOKEN in environment Secrets, or configure a paid Gemini API key.',
        });
        return;
      }

      const hfModelId =
        model === 'black-forest-labs/FLUX.1-dev'
          ? 'black-forest-labs/FLUX.1-dev'
          : 'black-forest-labs/FLUX.1-schnell';

      const ratioDims: Record<string, { width: number; height: number }> = {
        '1:1': { width: 1024, height: 1024 },
        '16:9': { width: 1024, height: 576 },
        '9:16': { width: 576, height: 1024 },
        '4:5': { width: 832, height: 1024 },
        '3:2': { width: 1024, height: 680 },
      };
      const dims = ratioDims[String(aspectRatio)] || ratioDims['1:1'];
      const steps = hfModelId.includes('dev') ? (quality === 'ultra' ? 24 : 18) : quality === 'ultra' ? 6 : 4;

      try {
        const images: Array<{ id: string; imageDataUrl: string; providerUsed: string }> = [];
        for (let i = 0; i < variationCount; i++) {
          const variedPrompt = `${baseFullPrompt}${variationDirectives[i] || ''}`;
          const hfRes = await withTimeout(
            fetch(`https://router.huggingface.co/hf-inference/models/${hfModelId}`, {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${hfToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                inputs: variedPrompt,
                parameters: {
                  width: dims.width,
                  height: dims.height,
                  num_inference_steps: steps,
                },
              }),
            }),
            50000
          );

          if (!hfRes.ok) {
            const errText = await hfRes.text();
            res.status(hfRes.status).json({
              code: 'HF_ERROR',
              error: `Hugging Face Inference returned HTTP ${hfRes.status}: ${errText.slice(0, 220)}`,
            });
            return;
          }

          const contentType = hfRes.headers.get('content-type') || 'image/jpeg';
          const arrayBuf = await hfRes.arrayBuffer();
          const b64 = Buffer.from(arrayBuf).toString('base64');
          images.push({
            id: `${Date.now()}-${i}`,
            imageDataUrl: `data:${contentType};base64,${b64}`,
            providerUsed: `Hugging Face (${hfModelId.split('/')[1]})`,
          });
        }

        res.json({
          imageDataUrl: images[0].imageDataUrl,
          providerUsed: images[0].providerUsed,
          images,
        });
        return;
      } catch (err) {
        const formatted = formatAiError(err);
        res.status(formatted.status).json({ code: formatted.code, error: formatted.message });
        return;
      }
    }

    // Option B: Google Gemini Image Model (Requires billing-enabled GEMINI_API_KEY)
    const ai = getCachedGeminiClient('v1', 75000);
    if (!ai) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error:
          'GEMINI_API_KEY is not configured. Please set a billing-enabled GEMINI_API_KEY in Settings > Secrets to generate images with Gemini.',
      });
      return;
    }

    const chosenModel =
      model === 'gemini-nano-banana-3'
        ? 'gemini-nano-banana-3'
        : model === 'gemini-3-pro-image'
          ? 'gemini-3-pro-image'
          : 'gemini-3.1-flash-lite-image';

    const hasRefImage =
      typeof referenceImageBase64 === 'string' &&
      referenceImageBase64.length > 20 &&
      typeof referenceMimeType === 'string' &&
      ALLOWED_IMAGE_MIMES.has(referenceMimeType.toLowerCase());

    try {
      const responseFormat: Record<string, string> = {
        type: 'image',
        aspect_ratio: String(aspectRatio || '1:1'),
      };
      if (chosenModel === 'gemini-nano-banana-3' || chosenModel === 'gemini-3-pro-image') {
        responseFormat.image_size = ['1K', '2K', '4K'].includes(String(resolution))
          ? String(resolution)
          : '1K';
      }

      const images: Array<{ id: string; imageDataUrl: string; providerUsed: string }> = [];

      for (let i = 0; i < variationCount; i++) {
        const variedPrompt = `${baseFullPrompt}${variationDirectives[i] || ''}`;
        const inputPayload:
          | string
          | Array<{ type: 'image'; data: string; mime_type: string } | { type: 'text'; text: string }> =
          hasRefImage
            ? [
                {
                  type: 'image',
                  data: String(referenceImageBase64).replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, ''),
                  mime_type:
                    String(referenceMimeType).toLowerCase() === 'image/jpg'
                      ? 'image/jpeg'
                      : String(referenceMimeType).toLowerCase(),
                },
                { type: 'text', text: variedPrompt },
              ]
            : variedPrompt;

        const interaction = await withTimeout(
          ai.interactions.create({
            model: chosenModel,
            input: inputPayload,
            response_format: responseFormat as unknown as { type: 'image' },
            store: false,
          }),
          60000
        );

        const outImg = interaction.output_image;
        if (outImg?.data) {
          images.push({
            id: `${Date.now()}-${i}`,
            imageDataUrl: `data:${outImg.mime_type || 'image/png'};base64,${outImg.data}`,
            providerUsed: chosenModel,
          });
        }
      }

      if (images.length === 0) {
        res.status(502).json({
          code: 'NO_IMAGE_RETURNED',
          error: 'The image model did not return image bytes. Ensure a billing-enabled GEMINI_API_KEY is active.',
        });
        return;
      }

      res.json({
        imageDataUrl: images[0].imageDataUrl,
        providerUsed: chosenModel,
        images,
      });
    } catch (err) {
      const formatted = formatAiError(err);
      res.status(formatted.status).json({
        code: formatted.code,
        error: `${formatted.message} (Note: ${chosenModel} requires a billing-enabled Gemini API key.)`,
      });
    }
  });

  // 6. Generative Image Editing Endpoint (Requires billing-enabled Gemini key)
  app.post('/api/edit-image', async (req: Request, res: Response) => {
    const ai = getCachedGeminiClient('v1', 60000);
    if (!ai) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error:
          'GEMINI_API_KEY is not configured. Generative AI image editing requires a billing-enabled GEMINI_API_KEY.',
      });
      return;
    }

    const { imageBase64, mimeType, instruction } = req.body ?? {};
    if (typeof imageBase64 !== 'string' || typeof instruction !== 'string' || !instruction.trim()) {
      res.status(400).json({ code: 'INVALID_EDIT_REQUEST', error: 'Image and editing instruction are required.' });
      return;
    }

    const normalizedMime =
      String(mimeType || '').toLowerCase() === 'image/jpg'
        ? 'image/jpeg'
        : String(mimeType || 'image/png').toLowerCase();

    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model: 'gemini-3.1-flash-lite-image',
          input: [
            {
              type: 'image',
              data: imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, ''),
              mime_type: normalizedMime,
            },
            {
              type: 'text',
              text: instruction.trim(),
            },
          ],
          response_format: { type: 'image' },
          store: false,
        }),
        60000
      );

      const edited = interaction.output_image;
      if (!edited?.data) {
        res.status(502).json({
          code: 'NO_IMAGE_RETURNED',
          error: 'No edited image was returned. Generative editing requires a billing-enabled Gemini API key.',
        });
        return;
      }

      res.json({
        imageDataUrl: `data:${edited.mime_type || 'image/png'};base64,${edited.data}`,
      });
    } catch (err) {
      const formatted = formatAiError(err);
      res.status(formatted.status).json({
        code: formatted.code,
        error: `${formatted.message} (Generative editing via gemini-3.1-flash-lite-image requires a paid Gemini API key.)`,
      });
    }
  });

  // 7. Real Video Generation Endpoint (gemini-omni-1.2-flash on v1beta, requires paid Gemini key)
  app.post('/api/generate-video', async (req: Request, res: Response) => {
    const mediaBetaAi = getCachedGeminiClient('v1beta', 240000);
    if (!mediaBetaAi) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error:
          'GEMINI_API_KEY is not configured. Video synthesis with gemini-omni-1.2-flash requires a billing-enabled GEMINI_API_KEY.',
      });
      return;
    }

    const {
      prompt,
      aspectRatio = '16:9',
      durationSec = 6,
      resolution = '720p',
      referenceImageBase64,
      referenceMimeType,
      motionControls,
    } = req.body ?? {};

    if (typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ code: 'INVALID_PROMPT', error: 'Enter a video prompt first.' });
      return;
    }

    const clampedSec = Math.max(3, Math.min(15, Number(durationSec) || 6));
    const safeDuration = `${clampedSec}s`;
    const safeResolution = ['360p', '720p', '1080p'].includes(String(resolution))
      ? String(resolution)
      : '720p';
    const safeAspect = aspectRatio === '9:16' ? '9:16' : '16:9';

    // Fold structured Image-to-Video motion directives cleanly into the prompt
    const motionParts: string[] = [];
    if (motionControls && typeof motionControls === 'object') {
      const mc = motionControls as Record<string, string>;
      if (mc.cameraMovement) motionParts.push(`Camera movement: ${mc.cameraMovement}`);
      if (mc.subjectMovement) motionParts.push(`Subject motion: ${mc.subjectMovement}`);
      if (mc.backgroundAnimation) motionParts.push(`Background animation: ${mc.backgroundAnimation}`);
      if (mc.cinematicZoom && mc.cinematicZoom !== 'None') motionParts.push(`Zoom: ${mc.cinematicZoom}`);
      if (mc.cameraRotation && mc.cameraRotation !== 'None') motionParts.push(`Rotation: ${mc.cameraRotation}`);
      if (mc.environmentalMotion) motionParts.push(`Environment motion: ${mc.environmentalMotion}`);
      if (mc.lightingEffects) motionParts.push(`Lighting effects: ${mc.lightingEffects}`);
      if (mc.animationIntensity) motionParts.push(`Motion intensity: ${mc.animationIntensity}`);
    }

    const directedPrompt =
      motionParts.length > 0 ? `${prompt.trim()}\n[Motion Direction: ${motionParts.join('; ')}]` : prompt.trim();

    const inputPayload =
      typeof referenceImageBase64 === 'string' &&
      referenceImageBase64.length > 20 &&
      typeof referenceMimeType === 'string' &&
      ALLOWED_IMAGE_MIMES.has(referenceMimeType.toLowerCase())
        ? [
            {
              type: 'image' as const,
              mime_type:
                referenceMimeType.toLowerCase() === 'image/jpg'
                  ? 'image/jpeg'
                  : referenceMimeType.toLowerCase(),
              data: referenceImageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, ''),
            },
            { type: 'text' as const, text: directedPrompt },
          ]
        : directedPrompt;

    try {
      const interaction = await withTimeout(
        mediaBetaAi.interactions.create(
          {
            model: 'gemini-omni-1.2-flash',
            input: inputPayload,
            background: false,
            store: false,
            stream: false,
            response_format: {
              type: 'video',
              aspect_ratio: safeAspect,
              duration: safeDuration,
              resolution: safeResolution,
            } as unknown as { type: 'video' },
          },
          { timeout: 240000 }
        ),
        240000
      );

      const videoPart = interaction.output_video;
      let videoBuffer: Buffer | null = null;
      if (videoPart?.data) {
        videoBuffer = Buffer.from(videoPart.data, 'base64');
      } else if (videoPart?.uri) {
        const parsedUri = new URL(videoPart.uri);
        if (
          parsedUri.protocol === 'https:' &&
          parsedUri.hostname === 'generativelanguage.googleapis.com'
        ) {
          const upstream = await fetch(parsedUri, {
            headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY ?? '' },
          });
          if (upstream.ok) {
            videoBuffer = Buffer.from(await upstream.arrayBuffer());
          }
        }
      }

      if (!videoBuffer || videoBuffer.length === 0) {
        res.status(502).json({
          code: 'NO_VIDEO_RETURNED',
          error: 'No video output was returned. Ensure a billing-enabled Gemini API key is configured.',
        });
        return;
      }

      // Save to server temp media store so multi-scene pipelines never choke browser JS memory
      const saved = await saveMediaBuffer(videoBuffer, 'mp4', 'scene-clip');
      res.json({
        mediaUrl: saved.mediaUrl,
        fileName: saved.fileName,
        sizeBytes: saved.sizeBytes,
        durationSec: clampedSec,
        modelUsed: 'gemini-omni-1.2-flash',
      });
    } catch (err) {
      const formatted = formatAiError(err);
      res.status(formatted.status).json({
        code: formatted.code,
        error: `${formatted.message} (Real MP4 synthesis via gemini-omni-1.2-flash requires a paid Gemini API key.)`,
      });
    }
  });

  // 7B. Audio & Voice Generation (Gemini 3.8 TTS Free-Tier, Lyria Music Paid, Procedural SFX WAV)
  app.post('/api/generate-audio', async (req: Request, res: Response) => {
    const {
      mode = 'voiceover',
      text = '',
      voice = 'Kore',
      voiceStyle = 'Cinematic, expressive narrator',
      language = 'en-US',
      voiceModel = 'gemini-3.8-flash-lite-tts',
      dialogueLines = [],
      musicPrompt = '',
      musicModel = 'lyria-3-clip-preview',
      sfxPreset = 'cyber-hum',
      durationSec = 8,
    } = req.body ?? {};

    // Mode C: Explicit Procedural DSP Ambient / SFX Synthesis (clearly labeled, offline & free)
    if (mode === 'sfx') {
      const allowedPresets = new Set([
        'rain',
        'wind',
        'sub-bass-drone',
        'ocean-waves',
        'cyber-hum',
        'whoosh',
      ]);
      const chosen = allowedPresets.has(String(sfxPreset))
        ? (String(sfxPreset) as 'rain' | 'wind' | 'sub-bass-drone' | 'ocean-waves' | 'cyber-hum' | 'whoosh')
        : 'cyber-hum';
      const wavBuf = synthesizeProceduralAmbientWav(chosen, Number(durationSec) || 8);
      const saved = await saveMediaBuffer(wavBuf, 'wav', `sfx-${chosen}`);
      res.json({
        mediaUrl: saved.mediaUrl,
        fileName: saved.fileName,
        mimeType: 'audio/wav',
        sizeBytes: saved.sizeBytes,
        modelUsed: `Procedural DSP SFX (${chosen})`,
        isProceduralSfx: true,
      });
      return;
    }

    // Mode B: AI Music Generation via Lyria (v1beta, Paid Gemini API key required)
    if (mode === 'music') {
      const mediaBetaAi = getCachedGeminiClient('v1beta', 180000);
      if (!mediaBetaAi) {
        res.status(503).json({
          code: 'MISSING_API_KEY',
          error: 'GEMINI_API_KEY is not configured. Lyria AI music requires a billing-enabled GEMINI_API_KEY.',
        });
        return;
      }
      if (typeof musicPrompt !== 'string' || !musicPrompt.trim()) {
        res.status(400).json({ code: 'INVALID_PROMPT', error: 'Provide a music mood or instrumentation description.' });
        return;
      }

      const chosenMusicModel =
        musicModel === 'lyria-3-pro-preview' ? 'lyria-3-pro-preview' : 'lyria-3-clip-preview';

      try {
        const stream = await withTimeout(
          mediaBetaAi.models.generateContentStream({
            model: chosenMusicModel,
            contents: musicPrompt.trim(),
          }),
          120000
        );

        const audioChunks: Buffer[] = [];
        let lyrics = '';
        let mimeType = 'audio/mpeg';

        for await (const chunk of stream) {
          const parts = chunk.candidates?.[0]?.content?.parts;
          if (!parts) continue;
          for (const part of parts) {
            if (part.inlineData?.data) {
              if (audioChunks.length === 0 && part.inlineData.mimeType) {
                mimeType = part.inlineData.mimeType;
              }
              audioChunks.push(Buffer.from(part.inlineData.data, 'base64'));
            }
            if (part.text) {
              lyrics += part.text;
            }
          }
        }

        if (audioChunks.length === 0) {
          res.status(502).json({
            code: 'NO_MUSIC_RETURNED',
            error: 'Lyria returned no audio stream. A billing-enabled Gemini API key is required for Lyria music.',
          });
          return;
        }

        const ext = mimeType.includes('wav') ? 'wav' : 'mp3';
        const saved = await saveMediaBuffer(Buffer.concat(audioChunks), ext, 'lyria-music');
        res.json({
          mediaUrl: saved.mediaUrl,
          fileName: saved.fileName,
          mimeType,
          lyrics: lyrics.trim(),
          sizeBytes: saved.sizeBytes,
          modelUsed: chosenMusicModel,
        });
        return;
      } catch (err) {
        const formatted = formatAiError(err);
        res.status(formatted.status).json({
          code: formatted.code,
          error: `${formatted.message} (Lyria music requires a paid Gemini key; use Procedural Ambient SFX for free sound beds.)`,
        });
        return;
      }
    }

    // Mode A: Real AI Voiceover / Dialogue via Gemini 3.8 TTS (v1beta, works on standard GEMINI_API_KEY)
    const audioAi = getCachedGeminiClient('v1beta', 45000);
    if (!audioAi) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to generate AI voiceovers.',
      });
      return;
    }

    const allowedVoices = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
    const chosenVoice = allowedVoices.has(String(voice)) ? String(voice) : 'Kore';

    try {
      if (mode === 'dialogue' && Array.isArray(dialogueLines) && dialogueLines.length >= 2) {
        const speakers = [
          { speaker: 'Speaker A', voice: chosenVoice },
          { speaker: 'Speaker B', voice: chosenVoice === 'Puck' ? 'Kore' : 'Puck' },
        ];
        const inputBlocks = dialogueLines.slice(0, 8).map((line: { speaker?: string; text?: string; style?: string }, idx: number) => ({
          type: 'text' as const,
          text: String(line.text || '').trim(),
          annotations: [
            {
              type: 'speech_metadata' as const,
              speaker: idx % 2 === 0 ? 'Speaker A' : 'Speaker B',
              style: String(line.style || voiceStyle),
            },
          ],
        }));

        const interaction = await withTimeout(
          audioAi.interactions.create({
            model: 'gemini-3.8-flash-tts',
            input: inputBlocks,
            response_format: { type: 'audio' },
            generation_config: {
              speech_config: { speakers },
            },
            store: false,
          }),
          45000
        );

        const audio = interaction.output_audio;
        if (!audio?.data) {
          res.status(502).json({ code: 'NO_AUDIO_RETURNED', error: 'TTS returned empty audio.' });
          return;
        }
        const wavBuffer = Buffer.from(audio.data, 'base64');
        const saved = await saveMediaBuffer(wavBuffer, 'wav', 'dialogue');
        res.json({
          mediaUrl: saved.mediaUrl,
          fileName: saved.fileName,
          mimeType: 'audio/wav',
          sizeBytes: saved.sizeBytes,
          modelUsed: 'gemini-3.8-flash-tts',
        });
        return;
      }

      if (typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ code: 'INVALID_TEXT', error: 'Enter narration or voiceover text first.' });
        return;
      }

      const chosenTtsModel =
        voiceModel === 'gemini-3.8-flash-tts' ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts';
      const bcp47Lang = normalizeBcp47Language(language);

      const interaction = await withTimeout(
        audioAi.interactions.create({
          model: chosenTtsModel,
          input: [
            {
              type: 'text',
              text: text.trim().slice(0, 2200),
              annotations: [
                {
                  type: 'speech_metadata',
                  style: String(voiceStyle || 'Clear cinematic voiceover'),
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [
              {
                language: bcp47Lang,
                voice: chosenVoice,
              },
            ],
          },
          store: false,
        }),
        45000
      );

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ code: 'NO_AUDIO_RETURNED', error: 'TTS returned empty audio.' });
        return;
      }

      const wavBuffer = Buffer.from(audio.data, 'base64');
      const saved = await saveMediaBuffer(wavBuffer, 'wav', 'voiceover');
      res.json({
        mediaUrl: saved.mediaUrl,
        fileName: saved.fileName,
        mimeType: 'audio/wav',
        sizeBytes: saved.sizeBytes,
        modelUsed: chosenTtsModel,
      });
    } catch (err) {
      const formatted = formatAiError(err);
      res.status(formatted.status).json({ code: formatted.code, error: formatted.message });
    }
  });

  // 7C. Server-Side Multi-Scene Video Assembly & MP4 Export (FFmpeg)
  app.post('/api/assemble-video', async (req: Request, res: Response) => {
    if (!isFfmpegAvailable()) {
      res.status(503).json({
        code: 'FFMPEG_UNAVAILABLE',
        error: 'FFmpeg binary is unavailable on the server for MP4 video assembly.',
      });
      return;
    }

    try {
      const result = await assembleVideoTimeline(req.body ?? {});
      res.json(result);
    } catch (err) {
      res.status(400).json({
        code: 'ASSEMBLY_FAILED',
        error: err instanceof Error ? err.message : 'Failed to assemble MP4 timeline.',
      });
    }
  });

  // 8. AI Creative Assistant (Free-tier Gemini)
  app.post('/api/assistant', async (req: Request, res: Response) => {
    const ai = getCachedGeminiClient('v1', 25000);
    if (!ai) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error:
          'GEMINI_API_KEY is not configured. Open Settings > Secrets in AI Studio and add a valid GEMINI_API_KEY to use the AI Assistant.',
      });
      return;
    }

    const { message, history = [], currentContext = null, activeSection = 'dashboard' } = req.body ?? {};
    if (typeof message !== 'string' || !message.trim()) {
      res.status(400).json({
        code: 'INVALID_MESSAGE',
        error: 'Please enter a message for the AI Assistant.',
      });
      return;
    }

    const contextBlock = currentContext
      ? `Active Workspace Image Analysis:
- Detailed Prompt: ${currentContext.detailedPrompt}
- Short Prompt: ${currentContext.shortPrompt}
- Negative Prompt: ${currentContext.negativePrompt}
- Photography Style: ${currentContext.photographyStyle}
- Camera Settings: ${currentContext.cameraSettings}
- Description: ${currentContext.imageDescription}`
      : `User is currently viewing: ${activeSection}.`;

    const conversationTranscript = Array.isArray(history)
      ? history
          .slice(-8)
          .map(
            (m: { role?: string; content?: string }) =>
              `${m.role === 'user' ? 'User' : 'Assistant'}: ${String(m.content || '')}`
          )
          .join('\n')
      : '';

    const fullInput = [
      contextBlock,
      conversationTranscript ? `Recent Conversation:\n${conversationTranscript}` : '',
      `User Request: ${message.trim()}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const { interaction } = await runTextInteractionWithFallback(
        ai,
        'gemini-4-hydrogen',
        (activeModel) => ({
          model: activeModel,
          system_instruction: `You are the PIXELMIND AI Creative Assistant—an expert visual prompt engineer, cinematographer, art director, and platform guide.
PIXELMIND AI features: Image-to-Prompt Generator (7 prompt styles, 16 visual dimensions, multi-image queue), AI Image Generator (multi-variation synthesis via paid Gemini Image or free BYOK Hugging Face FLUX), AI Storyboard Studio (multi-scene planning up to 5 minutes with continuity bibles), AI Video Studio & Timeline Editor (multi-scene clip sequencing, Gemini 3.8 TTS voiceovers, procedural SFX, Lyria music, FFmpeg MP4 export), Interactive Canvas Image Editor & Background Remover, Advanced 10-tool Prompt Engineering Studio, and IndexedDB Media Library.
Give clear, helpful, honest answers. Whenever the user asks to write, improve, stylize, or adapt a prompt, populate \`suggestedPrompt\` with the ready-to-use prompt string (otherwise return empty string). Return valid JSON.`,
          generation_config: activeModel === 'gemini-4-hydrogen' ? { thinking_level: 'low' } : undefined,
          input: fullInput,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                reply: { type: 'string' },
                suggestedPrompt: { type: 'string' },
              },
              required: ['reply', 'suggestedPrompt'],
            },
          },
        }),
        25000
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          code: 'EMPTY_RESPONSE',
          error: 'Assistant returned an empty response. Please try again.',
        });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({
        reply: parsed.reply || '',
        suggestedPrompt: parsed.suggestedPrompt || '',
      });
    } catch (err) {
      const formatted = formatAiError(err);
      res.status(formatted.status).json({
        code: formatted.code,
        error: formatted.message,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`PIXELMIND AI Creative Studio server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PIXELMIND AI server:', err);
  process.exit(1);
});
