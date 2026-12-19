import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Database,
  Globe,
  Moon,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import type { AppSettings, PerformanceMode, ProvidersStatusResponse } from '../types';
import {
  clearTemporaryMediaCache,
  estimateStorageStats,
  resolveEffectiveQuality,
} from '../utils/storage';

interface SettingsPanelProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  providers: ProvidersStatusResponse | null;
  onRefreshProviders: () => void;
  onClearAllHistory: () => Promise<void>;
  onReplayIntro: () => void;
}

const PERFORMANCE_OPTIONS: Array<{
  id: PerformanceMode;
  label: string;
  desc: string;
}> = [
  { id: 'auto', label: 'Auto', desc: 'Detects 8GB RAM, Intel GPU & screen size automatically' },
  { id: 'low', label: 'Low', desc: '120 particles, no shadows, 1x DPR for max frame rate' },
  { id: 'balanced', label: 'Medium', desc: '280 particles, balanced lighting & 512px soft shadows' },
  { id: 'high', label: 'High', desc: '500 particles, live mirror floor reflections & 1024px shadows' },
];

const LANGUAGES = ['English', 'Spanish', 'French', 'German', 'Japanese', 'Arabic', 'Hindi'];

export default function SettingsPanel({
  settings,
  onUpdateSettings,
  providers,
  onRefreshProviders,
  onClearAllHistory,
  onReplayIntro,
}: SettingsPanelProps) {
  const [storageStats, setStorageStats] = useState({ itemCount: 0, favoriteCount: 0, approxMb: 0 });
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const effectiveQuality = resolveEffectiveQuality(settings.performanceMode);

  const refreshStats = () => {
    estimateStorageStats().then(setStorageStats).catch(() => {});
  };

  useEffect(() => {
    refreshStats();
  }, []);

  const handleClearTempCache = async () => {
    const count = await clearTemporaryMediaCache();
    refreshStats();
    setCacheNotice(`Cleared cached full-resolution previews from ${count} non-favorite entries.`);
    window.setTimeout(() => setCacheNotice(null), 3500);
  };

  const handleConfirmClearHistory = async () => {
    await onClearAllHistory();
    setConfirmClearAll(false);
    refreshStats();
    setCacheNotice('All saved history and non-favorite projects were cleared.');
    window.setTimeout(() => setCacheNotice(null), 3500);
  };

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Studio Settings & Providers
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Customize theme, hardware performance, language, AI providers, and local storage.
        </p>
      </div>

      {/* Appearance & Animations */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 studio-perspective">
        <div className="rounded-2xl studio-panel-3d p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            {settings.theme === 'dark' ? (
              <Moon className="w-4 h-4 text-cyan-400" />
            ) : (
              <Sun className="w-4 h-4 text-blue-600" />
            )}
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Theme & Motion
            </h3>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-slate-200/70 dark:border-white/10">
            <div>
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">Color Theme</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Switch between futuristic dark and studio light
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10">
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, theme: 'dark' })}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  settings.theme === 'dark'
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/30'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Dark
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, theme: 'light' })}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  settings.theme === 'light'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Light
              </button>
            </div>
          </div>

          <label className="flex items-center justify-between py-2 border-b border-slate-200/70 dark:border-white/10 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                3D Hover & Card Animations
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Smooth perspective tilt and transitions
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.animationsEnabled}
              onChange={(e) =>
                onUpdateSettings({ ...settings, animationsEnabled: e.target.checked })
              }
              className="w-4 h-4 accent-cyan-500 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between py-2 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Background Particle Field
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Lightweight ambient canvas particles
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.backgroundParticles}
              onChange={(e) =>
                onUpdateSettings({ ...settings, backgroundParticles: e.target.checked })
              }
              className="w-4 h-4 accent-cyan-500 cursor-pointer"
            />
          </label>
        </div>

        {/* Language & Dev-Only Intro Preview */}
        <div className="rounded-2xl studio-panel-3d p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Globe className="w-4 h-4 text-violet-500" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Language & Workspace
            </h3>
          </div>

          <div>
            <label
              htmlFor="default-prompt-lang"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
            >
              Default Prompt Output Language
            </label>
            <select
              id="default-prompt-lang"
              value={settings.language}
              onChange={(e) => onUpdateSettings({ ...settings, language: e.target.value })}
              className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>

          {import.meta.env.DEV && import.meta.env.MODE !== 'production' && (
            <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Developer Mode · 120s Intro Preview
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Dev-only replay without erasing <code className="font-mono">pixelmind_intro_completed</code>
                </p>
              </div>
              <button
                type="button"
                onClick={onReplayIntro}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-violet-500/40 bg-violet-500/15 text-xs font-semibold text-violet-700 dark:text-violet-200 hover:bg-violet-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Preview Intro Again</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Hardware Performance Mode */}
      <div className="rounded-2xl studio-panel-3d p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-4 h-4 text-cyan-500" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              3D Graphics & Hardware Quality
            </h3>
          </div>
          <span className="text-xs font-mono text-cyan-600 dark:text-cyan-300">
            Active Tier: {effectiveQuality === 'balanced' ? 'MEDIUM' : effectiveQuality.toUpperCase()}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PERFORMANCE_OPTIONS.map((opt) => {
            const active = settings.performanceMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ ...settings, performanceMode: opt.id })}
                className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                  active
                    ? 'border-cyan-500/60 bg-cyan-500/15 text-slate-900 dark:text-white'
                    : 'border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] text-slate-700 dark:text-slate-300 hover:border-cyan-500/35'
                }`}
              >
                <p className="font-display text-sm font-semibold mb-1">{opt.label}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {opt.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Modular AI Provider Status & Configuration */}
      <div className="rounded-2xl studio-panel-3d p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-blue-500" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Modular AI Providers & API Status
            </h3>
          </div>
          <button
            type="button"
            onClick={onRefreshProviders}
            className="text-xs font-medium text-cyan-600 dark:text-cyan-300 hover:underline cursor-pointer"
          >
            Refresh Status
          </button>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          All API keys are read securely on the server via environment variables (<code className="font-mono text-xs">GEMINI_API_KEY</code> and optional <code className="font-mono text-xs">HF_API_TOKEN</code> in AI Studio <strong>Settings &gt; Secrets</strong> or server environment settings). Keys are never exposed to the browser. Server FFmpeg MP4 Assembly:{' '}
          <strong className={providers?.ffmpegAvailable ? 'text-emerald-500' : 'text-amber-500'}>
            {providers?.ffmpegAvailable ? 'Active' : 'Unavailable'}
          </strong>.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(providers?.models || []).map((m) => (
            <div
              key={m.id}
              className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] p-3.5 flex flex-col justify-between gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {m.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {m.provider} · {m.tier === 'free' ? 'Free Tier Supported' : m.tier === 'byok' ? 'Free BYOK Token' : 'Paid Tier Required'}
                  </p>
                </div>
                {m.available ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Ready
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400 shrink-0">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    {m.tier === 'paid' ? 'Paid Key' : 'Not Configured'}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">{m.note}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Storage & Cache Management */}
      <div className="rounded-2xl studio-panel-3d p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <Database className="w-4 h-4 text-violet-500" />
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            IndexedDB & Local Storage Management
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs sm:text-sm font-mono tabular-nums text-slate-700 dark:text-slate-300">
          <span>Saved Items: {storageStats.itemCount}</span>
          <span>Favorites: {storageStats.favoriteCount}</span>
          <span>IndexedDB Media: ~{storageStats.approxMb} MB</span>
        </div>

        {cacheNotice && (
          <p className="text-xs font-medium text-cyan-600 dark:text-cyan-300">{cacheNotice}</p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleClearTempCache}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-500/50 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Clear Temporary Cache</span>
          </button>

          {!confirmClearAll ? (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-xs sm:text-sm font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear History</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleConfirmClearHistory}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Clear All History
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
