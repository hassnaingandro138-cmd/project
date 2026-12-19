import { execFile } from 'child_process';
import { promises as fs } from 'fs';
import path from 'path';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export const STUDIO_MEDIA_DIR = '/tmp/pixelmind-studio-media';
const SAFE_MEDIA_FILENAME_RE = /^[a-zA-Z0-9._-]+$/;

export async function ensureMediaDir(): Promise<void> {
  await fs.mkdir(STUDIO_MEDIA_DIR, { recursive: true });
}

export async function pruneOldMediaFiles(maxFiles = 80, maxAgeMs = 4 * 60 * 60 * 1000): Promise<void> {
  try {
    await ensureMediaDir();
    const entries = await fs.readdir(STUDIO_MEDIA_DIR);
    const stats = await Promise.all(
      entries.map(async (name) => {
        const full = path.join(STUDIO_MEDIA_DIR, name);
        const st = await fs.stat(full);
        return { name, full, mtimeMs: st.mtimeMs, isFile: st.isFile() };
      })
    );
    const files = stats.filter((s) => s.isFile).sort((a, b) => b.mtimeMs - a.mtimeMs);
    const now = Date.now();
    for (let i = 0; i < files.length; i++) {
      if (i >= maxFiles || now - files[i].mtimeMs > maxAgeMs) {
        await fs.unlink(files[i].full).catch(() => {});
      }
    }
  } catch {
    // Non-fatal cleanup
  }
}

export function isSafeMediaFilename(fileName: string): boolean {
  return SAFE_MEDIA_FILENAME_RE.test(fileName) && !fileName.includes('..');
}

export function resolveSafeMediaPath(fileName: string): string | null {
  if (!isSafeMediaFilename(fileName)) return null;
  const resolved = path.resolve(STUDIO_MEDIA_DIR, fileName);
  if (!resolved.startsWith(path.resolve(STUDIO_MEDIA_DIR) + path.sep)) return null;
  return resolved;
}

export async function saveMediaBuffer(
  buffer: Buffer,
  ext: string,
  prefix = 'asset'
): Promise<{ fileName: string; mediaUrl: string; filePath: string; sizeBytes: number }> {
  await ensureMediaDir();
  const cleanExt = ext.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
  const safePrefix = prefix.replace(/[^a-z0-9_-]/gi, '').slice(0, 24) || 'asset';
  const fileName = `${safePrefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${cleanExt}`;
  const filePath = path.join(STUDIO_MEDIA_DIR, fileName);
  await fs.writeFile(filePath, buffer);
  void pruneOldMediaFiles();
  return {
    fileName,
    mediaUrl: `/api/media/${fileName}`,
    filePath,
    sizeBytes: buffer.length,
  };
}

async function resolveInputMediaToPath(source: string, fallbackExt: string): Promise<{
  filePath: string;
  isTemp: boolean;
}> {
  const trimmed = (source || '').trim();
  if (!trimmed) {
    throw new Error('Missing media source path or filename.');
  }
  if (trimmed.startsWith('/api/media/') || isSafeMediaFilename(trimmed)) {
    const fileName = trimmed.startsWith('/api/media/')
      ? trimmed.slice('/api/media/'.length).split('?')[0]
      : trimmed;
    const resolved = resolveSafeMediaPath(fileName);
    if (!resolved) {
      throw new Error(`Invalid media reference: ${fileName}`);
    }
    await fs.access(resolved);
    return { filePath: resolved, isTemp: false };
  }

  const dataMatch = trimmed.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
  if (dataMatch) {
    const mime = dataMatch[1].toLowerCase();
    const b64 = dataMatch[2];
    const ext = mime.includes('mp4')
      ? 'mp4'
      : mime.includes('webm')
        ? 'webm'
        : mime.includes('wav')
          ? 'wav'
          : mime.includes('mpeg') || mime.includes('mp3')
            ? 'mp3'
            : fallbackExt;
    const saved = await saveMediaBuffer(Buffer.from(b64, 'base64'), ext, 'tmp-input');
    return { filePath: saved.filePath, isTemp: true };
  }

  throw new Error('Media clips must be valid /api/media/ URLs or data URIs.');
}

async function probeMediaInfo(filePath: string): Promise<{ durationSec: number; hasAudio: boolean }> {
  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration:stream=codec_type',
        '-of',
        'json',
        filePath,
      ],
      { timeout: 15000 }
    );
    const parsed = JSON.parse(stdout || '{}');
    const dur = Number(parsed?.format?.duration) || 3;
    const streams = Array.isArray(parsed?.streams) ? parsed.streams : [];
    const hasAudio = streams.some((s: { codec_type?: string }) => s.codec_type === 'audio');
    return { durationSec: dur, hasAudio };
  } catch {
    return { durationSec: 3, hasAudio: false };
  }
}

export interface TimelineSceneAssemblyInput {
  mediaSource?: string;
  fileName?: string;
  trimStartSec?: number;
  trimEndSec?: number;
  transition?: 'cut' | 'crossfade' | 'fade';
  voiceoverSource?: string;
  voiceVolume?: number;
}

export interface AssembleVideoRequest {
  scenes: TimelineSceneAssemblyInput[];
  aspectRatio?: '16:9' | '9:16' | '1:1';
  resolution?: '360p' | '720p' | '1080p';
  fps?: 24 | 30;
  includeAudio?: boolean;
  transitionDurationSec?: number;
  globalVoiceSource?: string;
  voiceoverFileName?: string;
  voiceVolume?: number;
  musicSource?: string;
  musicFileName?: string;
  musicVolume?: number;
}

function getTargetDimensions(
  aspectRatio: '16:9' | '9:16' | '1:1',
  resolution: '360p' | '720p' | '1080p'
): { width: number; height: number } {
  const heightMap: Record<'360p' | '720p' | '1080p', number> = {
    '360p': 360,
    '720p': 720,
    '1080p': 1080,
  };
  const base = heightMap[resolution] || 720;
  if (aspectRatio === '9:16') {
    const w = Math.round((base * 9) / 16 / 2) * 2;
    return { width: w, height: base };
  }
  if (aspectRatio === '1:1') {
    return { width: base, height: base };
  }
  const w = Math.round((base * 16) / 9 / 2) * 2;
  return { width: w, height: base };
}

export async function assembleVideoTimeline(req: AssembleVideoRequest): Promise<{
  fileName: string;
  mediaUrl: string;
  durationSec: number;
  sizeBytes: number;
  sceneCount: number;
}> {
  if (!Array.isArray(req.scenes) || req.scenes.length === 0) {
    throw new Error('At least one video scene clip is required to export an MP4.');
  }
  if (req.scenes.length > 40) {
    throw new Error('Maximum 40 scenes per assembly batch.');
  }

  await ensureMediaDir();
  const aspectRatio = req.aspectRatio || '16:9';
  const resolution = req.resolution || '720p';
  const fps = req.fps === 24 ? 24 : 30;
  const includeAudio = req.includeAudio !== false;
  const transDur = Math.max(0.25, Math.min(1.0, Number(req.transitionDurationSec) || 0.4));
  const { width, height } = getTargetDimensions(aspectRatio, resolution);

  const tempPathsToDelete: string[] = [];
  const normalizedClips: Array<{
    path: string;
    durationSec: number;
    transition: 'cut' | 'crossfade' | 'fade';
    voiceOffsetSec: number;
    voicePath?: string;
    voiceVolume: number;
  }> = [];

  try {
    let runningOffset = 0;

    // 1. Normalize each clip individually so concatenating/xfade never mismatches codec, fps, or SAR
    for (let i = 0; i < req.scenes.length; i++) {
      const sc = req.scenes[i];
      const rawSource = sc.mediaSource || sc.fileName || '';
      const src = await resolveInputMediaToPath(rawSource, 'mp4');
      if (src.isTemp) tempPathsToDelete.push(src.filePath);

      const probed = await probeMediaInfo(src.filePath);
      const trimStart = Math.max(0, Number(sc.trimStartSec) || 0);
      const rawEnd =
        typeof sc.trimEndSec === 'number' && sc.trimEndSec > trimStart + 0.3
          ? Math.min(sc.trimEndSec, probed.durationSec)
          : probed.durationSec;
      const clipDuration = Math.max(0.5, rawEnd - trimStart);

      const normFileName = `norm-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}.mp4`;
      const normPath = path.join(STUDIO_MEDIA_DIR, normFileName);
      tempPathsToDelete.push(normPath);

      const transition = sc.transition || 'cut';
      const fadeFilter =
        transition === 'fade' && clipDuration > 1.0
          ? `,fade=t=in:st=0:d=0.35,fade=t=out:st=${(clipDuration - 0.35).toFixed(2)}:d=0.35`
          : '';

      const vf = `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1,fps=${fps},format=yuv420p${fadeFilter}`;

      const args: string[] = ['-y'];
      if (trimStart > 0) {
        args.push('-ss', trimStart.toFixed(3));
      }
      args.push('-t', clipDuration.toFixed(3), '-i', src.filePath);

      if (!probed.hasAudio) {
        args.push('-f', 'lavfi', '-t', clipDuration.toFixed(3), '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100');
        args.push('-map', '0:v:0', '-map', '1:a:0');
      } else {
        args.push('-map', '0:v:0', '-map', '0:a:0');
      }

      args.push(
        '-vf',
        vf,
        '-af',
        'aresample=44100,aformat=channel_layouts=stereo',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '22',
        '-c:a',
        'aac',
        '-b:a',
        '160k',
        '-shortest',
        normPath
      );

      await execFileAsync('ffmpeg', args, { timeout: 90000 });

      let voicePath: string | undefined;
      if (includeAudio && sc.voiceoverSource) {
        const vSrc = await resolveInputMediaToPath(sc.voiceoverSource, 'wav');
        if (vSrc.isTemp) tempPathsToDelete.push(vSrc.filePath);
        voicePath = vSrc.filePath;
      }

      normalizedClips.push({
        path: normPath,
        durationSec: clipDuration,
        transition,
        voiceOffsetSec: runningOffset,
        voicePath,
        voiceVolume: typeof sc.voiceVolume === 'number' ? sc.voiceVolume : 1.0,
      });

      const overlap =
        i > 0 && transition === 'crossfade' && clipDuration > transDur * 1.5 ? transDur : 0;
      runningOffset += Math.max(0.4, clipDuration - overlap);
    }

    // 2. Concatenate normalized clips (supports xfade when requested, or fast concat demuxer/filter)
    const stitchedPath = path.join(
      STUDIO_MEDIA_DIR,
      `stitched-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.mp4`
    );
    tempPathsToDelete.push(stitchedPath);

    const anyCrossfade =
      normalizedClips.length > 1 &&
      normalizedClips.slice(1).some((c) => c.transition === 'crossfade' && c.durationSec > transDur * 2);

    if (normalizedClips.length === 1) {
      await fs.copyFile(normalizedClips[0].path, stitchedPath);
    } else if (!anyCrossfade || normalizedClips.length > 16) {
      // Clean concat list for arbitrary scene counts (1..40) without complex memory pressure
      const listPath = path.join(
        STUDIO_MEDIA_DIR,
        `concat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.txt`
      );
      tempPathsToDelete.push(listPath);
      const listBody = normalizedClips
        .map((c) => `file '${c.path.replace(/'/g, "'\\''")}'`)
        .join('\n');
      await fs.writeFile(listPath, listBody, 'utf-8');
      await execFileAsync(
        'ffmpeg',
        ['-y', '-f', 'concat', '-safe', '0', '-i', listPath, '-c', 'copy', stitchedPath],
        { timeout: 90000 }
      );
    } else {
      // Filter graph xfade / acrossfade for <=16 scenes when crossfade is enabled
      const inputArgs: string[] = ['-y'];
      normalizedClips.forEach((c) => {
        inputArgs.push('-i', c.path);
      });

      const filterParts: string[] = [];
      let vPrev = '[0:v]';
      let aPrev = '[0:a]';
      let accOffset = normalizedClips[0].durationSec;

      for (let i = 1; i < normalizedClips.length; i++) {
        const cur = normalizedClips[i];
        const useXfade = cur.transition === 'crossfade' && cur.durationSec > transDur * 2;
        const d = useXfade ? transDur : 0.04;
        const offset = Math.max(0.1, accOffset - d);
        const vOut = i === normalizedClips.length - 1 ? '[vout]' : `[vx${i}]`;
        const aOut = i === normalizedClips.length - 1 ? '[aout]' : `[ax${i}]`;

        filterParts.push(
          `${vPrev}[${i}:v]xfade=transition=${useXfade ? 'fade' : 'fade'}:duration=${d.toFixed(2)}:offset=${offset.toFixed(3)}${vOut}`
        );
        filterParts.push(
          `${aPrev}[${i}:a]acrossfade=d=${d.toFixed(2)}${aOut}`
        );
        vPrev = vOut;
        aPrev = aOut;
        accOffset = offset + cur.durationSec;
      }

      inputArgs.push(
        '-filter_complex',
        filterParts.join(';'),
        '-map',
        '[vout]',
        '-map',
        '[aout]',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '22',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        '160k',
        stitchedPath
      );

      await execFileAsync('ffmpeg', inputArgs, { timeout: 120000 });
    }

    const stitchedInfo = await probeMediaInfo(stitchedPath);
    const totalDur = stitchedInfo.durationSec;

    // 3. Mix optional audio tracks (per-scene voiceover, global voiceover, background music/SFX)
    const extraAudioInputs: Array<{ path: string; delayMs: number; volume: number; loop: boolean }> = [];

    if (includeAudio) {
      for (const clip of normalizedClips) {
        if (clip.voicePath) {
          extraAudioInputs.push({
            path: clip.voicePath,
            delayMs: Math.round(clip.voiceOffsetSec * 1000),
            volume: clip.voiceVolume,
            loop: false,
          });
        }
      }
      const globalVoice = req.globalVoiceSource || req.voiceoverFileName;
      if (globalVoice) {
        const gv = await resolveInputMediaToPath(globalVoice, 'wav');
        if (gv.isTemp) tempPathsToDelete.push(gv.filePath);
        extraAudioInputs.push({
          path: gv.filePath,
          delayMs: 0,
          volume: typeof req.voiceVolume === 'number' ? req.voiceVolume : 1.0,
          loop: false,
        });
      }
      const bgMusic = req.musicSource || req.musicFileName;
      if (bgMusic) {
        const mv = await resolveInputMediaToPath(bgMusic, 'mp3');
        if (mv.isTemp) tempPathsToDelete.push(mv.filePath);
        extraAudioInputs.push({
          path: mv.filePath,
          delayMs: 0,
          volume: typeof req.musicVolume === 'number' ? req.musicVolume : 0.4,
          loop: true,
        });
      }
    }

    const finalFileName = `pixelmind-export-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.mp4`;
    const finalPath = path.join(STUDIO_MEDIA_DIR, finalFileName);

    if (!includeAudio) {
      await execFileAsync(
        'ffmpeg',
        ['-y', '-i', stitchedPath, '-c:v', 'copy', '-an', '-movflags', '+faststart', finalPath],
        { timeout: 60000 }
      );
    } else if (extraAudioInputs.length === 0) {
      await execFileAsync(
        'ffmpeg',
        ['-y', '-i', stitchedPath, '-c', 'copy', '-movflags', '+faststart', finalPath],
        { timeout: 60000 }
      );
    } else {
      const mixArgs: string[] = ['-y', '-i', stitchedPath];
      extraAudioInputs.forEach((au) => {
        if (au.loop) {
          mixArgs.push('-stream_loop', '-1');
        }
        mixArgs.push('-i', au.path);
      });

      const aFilters: string[] = ['[0:a]volume=0.85[basea]'];
      const mixRefs: string[] = ['[basea]'];

      extraAudioInputs.forEach((au, idx) => {
        const inputIdx = idx + 1;
        const label = `[aud${idx}]`;
        const delayPart = au.delayMs > 0 ? `adelay=${au.delayMs}|${au.delayMs},` : '';
        aFilters.push(
          `[${inputIdx}:a]aresample=44100,aformat=channel_layouts=stereo,${delayPart}volume=${au.volume.toFixed(2)}${label}`
        );
        mixRefs.push(label);
      });

      aFilters.push(
        `${mixRefs.join('')}amix=inputs=${mixRefs.length}:duration=first:dropout_transition=2,alimiter=limit=0.95[mixa]`
      );

      mixArgs.push(
        '-filter_complex',
        aFilters.join(';'),
        '-map',
        '0:v:0',
        '-map',
        '[mixa]',
        '-t',
        totalDur.toFixed(3),
        '-c:v',
        'copy',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-movflags',
        '+faststart',
        finalPath
      );

      await execFileAsync('ffmpeg', mixArgs, { timeout: 90000 });
    }

    const st = await fs.stat(finalPath);
    void pruneOldMediaFiles();

    return {
      fileName: finalFileName,
      mediaUrl: `/api/media/${finalFileName}`,
      durationSec: Number(totalDur.toFixed(2)),
      sizeBytes: st.size,
      sceneCount: normalizedClips.length,
    };
  } finally {
    await Promise.all(tempPathsToDelete.map((p) => fs.unlink(p).catch(() => {})));
  }
}

/**
 * Generates an explicit procedural PCM WAV sound effect or ambient soundscape.
 * Clearly labeled as procedural DSP synthesis (never presented as AI music).
 */
export function synthesizeProceduralAmbientWav(
  preset: 'rain' | 'wind' | 'sub-bass-drone' | 'ocean-waves' | 'cyber-hum' | 'whoosh',
  durationSec = 8
): Buffer {
  const sampleRate = 24000;
  const clampedSec = Math.max(2, Math.min(30, Number(durationSec) || 8));
  const numSamples = Math.floor(sampleRate * clampedSec);
  const dataBytes = numSamples * 2;
  const buf = Buffer.alloc(44 + dataBytes);

  // Standard 44-byte RIFF/WAV PCM header
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  let lp1 = 0;
  let lp2 = 0;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const fadeEnv =
      Math.min(1, t / 0.35) * Math.min(1, Math.max(0, (clampedSec - t) / 0.45));
    const white = Math.random() * 2 - 1;
    let sample = 0;

    if (preset === 'rain') {
      lp1 = lp1 * 0.82 + white * 0.18;
      const drop = Math.random() < 0.002 ? (Math.random() - 0.5) * 0.65 : 0;
      sample = (lp1 * 0.55 + drop) * 0.55;
    } else if (preset === 'wind') {
      lp1 = lp1 * 0.96 + white * 0.04;
      const gust = 0.45 + 0.55 * Math.sin(2 * Math.PI * 0.18 * t);
      sample = lp1 * gust * 1.4;
    } else if (preset === 'ocean-waves') {
      lp1 = lp1 * 0.94 + white * 0.06;
      const swell = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(2 * Math.PI * 0.14 * t), 2);
      sample = lp1 * swell * 1.3;
    } else if (preset === 'sub-bass-drone') {
      const f1 = 55;
      const f2 = 82.41;
      const mod = 0.7 + 0.3 * Math.sin(2 * Math.PI * 0.25 * t);
      sample =
        (Math.sin(2 * Math.PI * f1 * t) * 0.45 +
          Math.sin(2 * Math.PI * f2 * t) * 0.25 +
          Math.sin(2 * Math.PI * 110 * t) * 0.12) *
        mod;
    } else if (preset === 'cyber-hum') {
      lp2 = lp2 * 0.9 + white * 0.1;
      sample =
        Math.sin(2 * Math.PI * 64 * t) * 0.35 +
        Math.sin(2 * Math.PI * 128 * t) * 0.18 +
        Math.sin(2 * Math.PI * 192 * t) * 0.08 * Math.sin(2 * Math.PI * 1.2 * t) +
        lp2 * 0.15;
    } else {
      // whoosh
      lp1 = lp1 * 0.88 + white * 0.12;
      const peak = Math.sin(Math.PI * (t / clampedSec));
      sample = lp1 * Math.pow(peak, 1.5) * 1.6 + Math.sin(2 * Math.PI * (70 + peak * 90) * t) * 0.2 * peak;
    }

    const clamped = Math.max(-0.98, Math.min(0.98, sample * fadeEnv));
    buf.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }

  return buf;
}
