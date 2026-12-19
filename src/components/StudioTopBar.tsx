import React, { useMemo, useState } from 'react';
import {
  Bell,
  Cpu,
  Menu,
  Moon,
  Play,
  Search,
  Sun,
  User,
} from 'lucide-react';
import type {
  AppNotification,
  LibraryItem,
  NavSection,
  ProvidersStatusResponse,
  ThemeMode,
} from '../types';

interface StudioTopBarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onOpenMobileSidebar: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  providers: ProvidersStatusResponse | null;
  libraryItems: LibraryItem[];
  onLoadLibraryItem: (item: LibraryItem) => void;
  notifications: AppNotification[];
  onMarkNotificationsRead: () => void;
  effectiveQuality?: 'low' | 'balanced' | 'high';
  onPreviewIntro?: () => void;
}

const SECTION_LABELS: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  'image-to-prompt': 'Image to Prompt',
  'image-generator': 'AI Image Generator',
  'storyboard-studio': 'AI Storyboard Studio',
  'video-generator': 'AI Video Generator',
  'video-editor': 'Video Editing Studio',
  'image-editor': 'Image Editor',
  'prompt-enhancer': 'Prompt Engineering Studio',
  'background-remover': 'Background Remover',
  'ai-assistant': 'AI Creative Assistant',
  'media-library': 'Generated Media Library',
  projects: 'My Projects',
  history: 'History',
  favorites: 'Favorites',
  settings: 'Settings',
};

const QUICK_TOOL_LINKS: Array<{ id: NavSection; label: string; keywords: string }> = [
  { id: 'image-to-prompt', label: 'Image to Prompt Generator', keywords: 'vision analyze upload prompt' },
  { id: 'image-generator', label: 'AI Image Generator', keywords: 'text to image generate flux variations' },
  { id: 'storyboard-studio', label: 'AI Storyboard Studio', keywords: 'storyboard continuity script scenes' },
  { id: 'video-generator', label: 'AI Video Studio', keywords: 'video scene motion mp4 voiceover' },
  { id: 'video-editor', label: 'Video Editing Studio', keywords: 'timeline trim merge export mp4' },
  { id: 'image-editor', label: 'AI Image Editor', keywords: 'relight color effects restore' },
  { id: 'background-remover', label: 'Background Remover', keywords: 'cutout transparent png' },
  { id: 'prompt-enhancer', label: 'Prompt Engineering Studio', keywords: 'enhance rewrite negative 3d portrait' },
  { id: 'ai-assistant', label: 'AI Creative Assistant', keywords: 'chat helper guide' },
  { id: 'media-library', label: 'Generated Media Library', keywords: 'videos images audio downloads' },
  { id: 'projects', label: 'My Projects', keywords: 'collections saved' },
  { id: 'settings', label: 'Studio Settings', keywords: 'performance theme providers cache' },
];

export default function StudioTopBar({
  activeSection,
  onSelectSection,
  onOpenMobileSidebar,
  theme,
  onToggleTheme,
  providers,
  libraryItems,
  onLoadLibraryItem,
  notifications,
  onMarkNotificationsRead,
  effectiveQuality = 'balanced',
  onPreviewIntro,
}: StudioTopBarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { tools: [], items: [] };
    const tools = QUICK_TOOL_LINKS.filter(
      (t) => t.label.toLowerCase().includes(q) || t.keywords.includes(q)
    ).slice(0, 4);
    const items = libraryItems
      .filter(
        (it) =>
          it.title.toLowerCase().includes(q) ||
          (it.promptText || '').toLowerCase().includes(q)
      )
      .slice(0, 4);
    return { tools, items };
  }, [searchQuery, libraryItems]);

  const freeModelsCount =
    providers?.models.filter((m) => m.available).length ?? 0;

  const qualityTag = effectiveQuality === 'balanced' ? 'MED' : effectiveQuality.toUpperCase();

  return (
    <header className="sticky top-3 z-30 mx-3 sm:mx-6 mt-3 h-16 rounded-2xl studio-panel-3d px-4 sm:px-6 flex items-center justify-between gap-4">
      {/* Left: Mobile Menu + Active Workspace Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open navigation menu"
          className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <span className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white truncate block">
            {SECTION_LABELS[activeSection]}
          </span>
        </div>
      </div>

      {/* Center: Global Search */}
      <div className="relative flex-1 max-w-md hidden sm:block">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
          placeholder="Search tools, saved prompts, or projects..."
          className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0b1022] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
        />

        {searchFocused && searchQuery.trim().length > 0 && (
          <div className="absolute left-0 right-0 mt-2 rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0b1022] shadow-2xl p-2 z-50">
            {searchResults.tools.length === 0 && searchResults.items.length === 0 ? (
              <p className="px-3 py-2 text-xs text-slate-500 dark:text-slate-400">
                No matching tools or library items found.
              </p>
            ) : (
              <div className="space-y-1">
                {searchResults.tools.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      onSelectSection(t.id);
                      setSearchQuery('');
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-cyan-500/15 hover:text-cyan-600 dark:hover:text-cyan-200 transition-colors cursor-pointer"
                  >
                    Tool · {t.label}
                  </button>
                ))}
                {searchResults.items.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => {
                      onLoadLibraryItem(it);
                      setSearchQuery('');
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs text-slate-700 dark:text-slate-200 hover:bg-cyan-500/15 truncate transition-colors cursor-pointer"
                  >
                    Saved · {it.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: Dev-Only Intro Preview, Quality/Models, Theme, Notifications, Profile */}
      <div className="flex items-center gap-2 shrink-0">
        {import.meta.env.DEV && import.meta.env.MODE !== 'production' && onPreviewIntro && (
          <button
            type="button"
            onClick={onPreviewIntro}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-violet-400/40 bg-violet-500/15 text-xs font-mono font-semibold text-violet-700 dark:text-violet-200 hover:bg-violet-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Development-only 120s intro preview (preserves localStorage)"
          >
            <Play className="w-3 h-3" />
            <span>Preview Intro Again</span>
          </button>
        )}

        {/* Active Models + 3D Graphics Tier Indicator */}
        <button
          type="button"
          onClick={() => onSelectSection('settings')}
          className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl studio-btn-silver text-xs font-mono tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Cpu className="w-3.5 h-3.5 text-blue-500 dark:text-[#e5c585]" />
          <span>{freeModelsCount} AI · 3D {qualityTag}</span>
        </button>

        {/* Theme Switch */}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          className="inline-flex items-center justify-center w-9 h-9 rounded-xl studio-btn-silver text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-[#e5c585]" />
          ) : (
            <Moon className="w-4 h-4 text-blue-600" />
          )}
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowNotifications((p) => !p);
              setShowProfile(false);
              onMarkNotificationsRead();
            }}
            aria-label="Notifications"
            className="relative inline-flex items-center justify-center w-9 h-9 rounded-xl studio-btn-silver text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-blue-600 border border-[#e5c585]/60 text-[10px] font-mono font-bold text-white flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0b1022] shadow-2xl p-4 z-50">
              <div className="flex items-center justify-between mb-3">
                <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Studio Activity
                </span>
                <button
                  type="button"
                  onClick={() => setShowNotifications(false)}
                  className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  Close
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No recent notifications.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-64 overflow-y-auto">
                  {notifications.slice(0, 6).map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 p-2.5"
                    >
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {n.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        {n.detail}
                      </p>
                      <p className="text-[10px] font-mono text-slate-400 mt-1">{n.time}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* User Profile & Tier Info */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowProfile((p) => !p);
              setShowNotifications(false);
            }}
            aria-label="User profile and API status"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-[#e5c585]/25 via-blue-600/20 to-violet-600/25 border border-[#e5c585]/45 text-amber-800 dark:text-[#f3dbb0] hover:brightness-110 transition-all cursor-pointer"
          >
            <User className="w-4 h-4" />
          </button>

          {showProfile && (
            <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0b1022] shadow-2xl p-4 z-50 space-y-3">
              <div>
                <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  PIXELMIND Studio Workspace
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Local Browser Profile · IndexedDB Active
                </p>
              </div>
              <div className="border-t border-slate-200 dark:border-white/10 pt-2.5 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Gemini Vision/Text</span>
                  <span className={providers?.geminiKeyConfigured ? 'text-emerald-500 font-medium' : 'text-amber-500 font-medium'}>
                    {providers?.geminiKeyConfigured ? 'Configured' : 'Key Required'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">HF Image Inference</span>
                  <span className={providers?.hfTokenConfigured ? 'text-emerald-500 font-medium' : 'text-slate-400'}>
                    {providers?.hfTokenConfigured ? 'Configured' : 'Optional BYOK'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Saved Creations</span>
                  <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                    {libraryItems.length}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowProfile(false);
                  onSelectSection('settings');
                }}
                className="w-full py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-xs font-semibold text-cyan-700 dark:text-cyan-200 transition-colors cursor-pointer"
              >
                Open Provider & Studio Settings
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
