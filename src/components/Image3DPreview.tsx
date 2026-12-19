import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  ImagePlus,
  Layers,
  Maximize2,
  Plus,
  RefreshCw,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import type { UploadedImageInfo } from '../types';
import { formatBytes } from '../utils/imageHelpers';

interface Image3DPreviewProps {
  queue: UploadedImageInfo[];
  activeImageId: string | null;
  onSelectImage: (id: string) => void;
  onFilesSelected: (files: File[]) => void;
  onRemoveImage: (id: string) => void;
  isAnalyzing: boolean;
  analysisStage: string;
  uploadError: string | null;
  animationsEnabled: boolean;
}

type PreviewAngle = 'stage' | 'isometric' | 'flat';

export default function Image3DPreview({
  queue,
  activeImageId,
  onSelectImage,
  onFilesSelected,
  onRemoveImage,
  isAnalyzing,
  analysisStage,
  uploadError,
  animationsEnabled,
}: Image3DPreviewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [angleMode, setAngleMode] = useState<PreviewAngle>('stage');
  const [tilt, setTilt] = useState<{ rx: number; ry: number; gx: number; gy: number }>({
    rx: 2,
    ry: -3,
    gx: 50,
    gy: 35,
  });

  const activeImage = queue.find((q) => q.id === activeImageId) ?? queue[0] ?? null;

  // Support Ctrl+V image pasting inside the workspace
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const files: File[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const f = items[i].getAsFile();
          if (f) files.push(f);
        }
      }
      if (files.length > 0) {
        e.preventDefault();
        onFilesSelected(files);
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [onFilesSelected]);

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (fileList && fileList.length > 0) {
      onFilesSelected(Array.from(fileList));
    }
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const fileList = e.dataTransfer.files;
    if (fileList && fileList.length > 0) {
      onFilesSelected(Array.from(fileList));
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!animationsEnabled || angleMode !== 'stage' || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-ny * 11).toFixed(2)),
      ry: Number((nx * 13).toFixed(2)),
      gx: Number(((nx + 0.5) * 100).toFixed(1)),
      gy: Number(((ny + 0.5) * 100).toFixed(1)),
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 2, ry: -3, gx: 50, gy: 35 });
  };

  const getTransformStyle = (): string => {
    if (!animationsEnabled || angleMode === 'flat') {
      return 'perspective(1200px) rotateX(0deg) rotateY(0deg) scale(1)';
    }
    if (angleMode === 'isometric') {
      return 'perspective(1200px) rotateX(9deg) rotateY(-14deg) rotateZ(1.2deg) scale(0.96)';
    }
    return `perspective(1200px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(1.01)`;
  };

  const formatLabel = activeImage
    ? activeImage.mimeType.replace('image/', '').toUpperCase()
    : '';

  return (
    <div className="flex flex-col gap-4">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Browse Image File"
      />

      {!activeImage ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={openFilePicker}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openFilePicker();
            }
          }}
          className={`group relative flex flex-col items-center justify-center min-h-[360px] sm:min-h-[410px] rounded-2xl border border-dashed p-7 sm:p-10 text-center transition-all duration-200 cursor-pointer overflow-hidden studio-panel-master ${
            isDragging
              ? 'border-[#e5c585] ring-2 ring-[#e5c585]/35 shadow-[0_0_48px_rgba(229,197,133,0.18)]'
              : 'border-slate-300/80 dark:border-[#e5c585]/30 hover:border-[#e5c585]/65'
          }`}
        >
          {/* Ambient Luxury Illumination Glow */}
          <div
            className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-40 rounded-full opacity-25 blur-3xl bg-gradient-to-r from-[#e5c585]/40 via-blue-500/35 to-violet-500/35 animate-border-glow"
            aria-hidden="true"
          />

          <div className="relative z-10 flex flex-col items-center max-w-md">
            <div className="mb-5 flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#e5c585]/20 via-blue-500/15 to-slate-200/10 border border-[#e5c585]/45 text-amber-700 dark:text-[#f3dbb0] transition-transform duration-200 group-hover:-translate-y-1 group-hover:scale-105 shadow-[0_14px_34px_rgba(2,6,23,0.28)]">
              <UploadCloud className="w-8 h-8" />
            </div>

            <h3 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white mb-2">
              Drop Your Image Here
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300/90 leading-relaxed mb-6">
              Drag and drop your image into the 3D studio frame, paste from clipboard, or select from your device.
            </p>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openFilePicker();
              }}
              className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl studio-btn-luxury text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
            >
              <ImagePlus className="w-4 h-4 text-[#f5e3be]" />
              <span>Browse Image File</span>
            </button>

            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400 font-mono">
              PNG · JPG · JPEG · WEBP · Multi-Image Queue
            </p>
          </div>
        </div>
      ) : (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`relative rounded-2xl transition-colors p-4 sm:p-5 studio-panel-master ${
            isDragging ? 'ring-2 ring-[#e5c585]/50' : ''
          }`}
        >
          {/* Stage Top Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10">
              <button
                type="button"
                onClick={() => setAngleMode('stage')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  angleMode === 'stage'
                    ? 'bg-white dark:bg-blue-600/25 text-slate-900 dark:text-white shadow-sm border border-slate-200/80 dark:border-[#e5c585]/35'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                }`}
              >
                <Box className="w-3.5 h-3.5 text-blue-500 dark:text-[#e5c585]" />
                <span>3D Stage</span>
              </button>
              <button
                type="button"
                onClick={() => setAngleMode('isometric')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  angleMode === 'isometric'
                    ? 'bg-white dark:bg-blue-600/25 text-slate-900 dark:text-white shadow-sm border border-slate-200/80 dark:border-[#e5c585]/35'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-blue-500 dark:text-[#e5c585]" />
                <span>Isometric</span>
              </button>
              <button
                type="button"
                onClick={() => setAngleMode('flat')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  angleMode === 'flat'
                    ? 'bg-white dark:bg-blue-600/25 text-slate-900 dark:text-white shadow-sm border border-slate-200/80 dark:border-[#e5c585]/35'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                }`}
              >
                <Maximize2 className="w-3.5 h-3.5 text-blue-500 dark:text-[#e5c585]" />
                <span>Flat</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openFilePicker}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl studio-btn-silver text-xs font-medium text-slate-800 dark:text-slate-100 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Replace Image</span>
              </button>
              <button
                type="button"
                onClick={() => onRemoveImage(activeImage.id)}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-rose-300/60 dark:border-rose-500/30 bg-rose-50/80 dark:bg-rose-500/10 text-rose-700 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-500/20 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove Image</span>
              </button>
            </div>
          </div>

          {/* 3D Interactive Display Stage */}
          <div
            ref={stageRef}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            className="relative flex items-center justify-center min-h-[280px] sm:min-h-[340px] rounded-xl p-4 sm:p-6 overflow-hidden bg-slate-100/90 dark:bg-[#050814] border border-slate-200/80 dark:border-white/10"
            style={{
              backgroundImage:
                'radial-gradient(circle at 50% 42%, rgba(56,189,248,0.12), rgba(229,197,133,0.08) 45%, transparent 75%)',
            }}
          >
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-28 opacity-20 dark:opacity-30"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(229,197,133,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.22) 1px, transparent 1px)',
                backgroundSize: '30px 30px',
                transform: 'perspective(380px) rotateX(62deg)',
                transformOrigin: 'bottom center',
              }}
              aria-hidden="true"
            />

            <div
              className="relative transition-transform duration-200 ease-out will-change-transform max-w-full"
              style={{
                transform: getTransformStyle(),
                transformStyle: 'preserve-3d',
              }}
            >
              <div
                className="pointer-events-none absolute -inset-2 rounded-2xl bg-gradient-to-tr from-[#e5c585]/20 via-blue-500/20 to-violet-500/20 blur-xl"
                style={{ transform: 'translateZ(-24px)' }}
                aria-hidden="true"
              />

              <div className="relative rounded-xl overflow-hidden border border-white/40 dark:border-[#e5c585]/35 shadow-[0_26px_60px_rgba(2,6,23,0.5)] bg-slate-950">
                <img
                  src={activeImage.dataUrl}
                  alt={`Uploaded preview: ${activeImage.fileName}`}
                  referrerPolicy="no-referrer"
                  className="block max-h-[300px] sm:max-h-[340px] w-auto max-w-full object-contain select-none"
                />

                {animationsEnabled && angleMode !== 'flat' && (
                  <div
                    className="pointer-events-none absolute inset-0 mix-blend-overlay opacity-40 transition-opacity duration-200"
                    style={{
                      background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.48), transparent 60%)`,
                    }}
                    aria-hidden="true"
                  />
                )}

                {isAnalyzing && (
                  <div className="absolute inset-0 bg-slate-950/65 flex flex-col justify-between p-4">
                    <div
                      className="pointer-events-none absolute inset-x-0 h-16 bg-gradient-to-b from-transparent via-blue-400/35 to-transparent border-b border-[#e5c585]/80 animate-scanline"
                      aria-hidden="true"
                    />
                    <div className="relative z-10 flex items-center justify-between text-xs font-mono text-[#f3dbb0]">
                      <span>GEMINI VISION SCAN ACTIVE</span>
                      <span>LIVE</span>
                    </div>
                    <div className="relative z-10 bg-slate-950/90 border border-[#e5c585]/35 rounded-xl p-3">
                      <p className="text-xs font-medium text-white truncate">
                        {analysisStage || 'Analyzing image with Gemini Vision...'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Multi-Image Batch Queue Strip */}
          {queue.length > 0 && (
            <div className="mt-4 pt-3 border-t border-slate-200/80 dark:border-white/10">
              <div className="flex items-center justify-between mb-2 text-xs text-slate-500 dark:text-slate-400">
                <span>Staged Images ({queue.length})</span>
                <button
                  type="button"
                  onClick={openFilePicker}
                  className="inline-flex items-center gap-1 text-blue-600 dark:text-[#e5c585] hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Another Image</span>
                </button>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {queue.map((item) => {
                  const selected = item.id === activeImage.id;
                  return (
                    <div
                      key={item.id}
                      className={`relative group shrink-0 rounded-lg overflow-hidden border transition-all ${
                        selected
                          ? 'border-[#e5c585] ring-2 ring-[#e5c585]/30'
                          : 'border-slate-200 dark:border-white/10 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectImage(item.id)}
                        className="block w-14 h-14 cursor-pointer"
                      >
                        <img
                          src={item.dataUrl}
                          alt={item.fileName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveImage(item.id)}
                        aria-label={`Remove ${item.fileName}`}
                        className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/75 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Metadata Strip */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[230px]">
              {activeImage.fileName}
            </span>
            <div className="flex items-center gap-2 font-mono tabular-nums">
              <span>
                {activeImage.width} × {activeImage.height}
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatBytes(activeImage.fileSize)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatLabel}</span>
            </div>
          </div>
        </div>
      )}

      {uploadError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-xs sm:text-sm text-rose-700 dark:text-rose-200"
        >
          {uploadError}
        </div>
      )}
    </div>
  );
}
