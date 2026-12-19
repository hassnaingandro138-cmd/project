import React from 'react';
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock,
  Eraser,
  Film,
  FolderKanban,
  Heart,
  ImagePlus,
  LayoutDashboard,
  ScanEye,
  Scissors,
  Settings,
  Sliders,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import type { NavSection } from '../types';

interface StudioSidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  historyCount: number;
  favoritesCount: number;
  projectsCount: number;
}

interface NavItemConfig {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'create' | 'library' | 'system';
  countKey?: 'history' | 'favorites' | 'projects';
}

const NAV_ITEMS: NavItemConfig[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'create' },
  { id: 'image-to-prompt', label: 'Image to Prompt', icon: ScanEye, group: 'create' },
  { id: 'image-generator', label: 'AI Image Generator', icon: ImagePlus, group: 'create' },
  { id: 'storyboard-studio', label: 'Storyboard Studio', icon: Clapperboard, group: 'create' },
  { id: 'video-generator', label: 'AI Video Generator', icon: Video, group: 'create' },
  { id: 'video-editor', label: 'Video Editor', icon: Scissors, group: 'create' },
  { id: 'image-editor', label: 'Image Editor', icon: Sliders, group: 'create' },
  { id: 'prompt-enhancer', label: 'Prompt Enhancer', icon: Sparkles, group: 'create' },
  { id: 'background-remover', label: 'Background Remover', icon: Eraser, group: 'create' },
  { id: 'ai-assistant', label: 'AI Assistant', icon: Bot, group: 'create' },
  { id: 'media-library', label: 'Media Library', icon: Film, group: 'library' },
  { id: 'projects', label: 'My Projects', icon: FolderKanban, group: 'library', countKey: 'projects' },
  { id: 'history', label: 'History', icon: Clock, group: 'library', countKey: 'history' },
  { id: 'favorites', label: 'Favorites', icon: Heart, group: 'library', countKey: 'favorites' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'system' },
];

export default function StudioSidebar({
  activeSection,
  onSelectSection,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  historyCount,
  favoritesCount,
  projectsCount,
}: StudioSidebarProps) {
  const counts = {
    history: historyCount,
    favorites: favoritesCount,
    projects: projectsCount,
  };

  const renderGroup = (group: NavItemConfig['group'], title: string) => {
    const items = NAV_ITEMS.filter((i) => i.group === group);
    return (
      <div className="space-y-1">
        {!collapsed && (
          <p className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-slate-400 dark:text-slate-500">
            {title}
          </p>
        )}
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          const count = item.countKey ? counts[item.countKey] : undefined;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSection(item.id);
                onCloseMobile();
              }}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-[#e5c585]/20 via-blue-600/20 to-violet-600/18 text-slate-900 dark:text-white border border-[#e5c585]/45 shadow-[0_8px_22px_rgba(37,99,235,0.2),inset_0_1px_0_rgba(245,225,181,0.25)] translate-x-0.5'
                  : 'text-slate-600 dark:text-slate-300/85 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-white/[0.06] hover:translate-x-0.5 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-blue-600 dark:text-[#e5c585]' : ''
                  }`}
                />
                {!collapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
              </span>
              {!collapsed && typeof count === 'number' && count > 0 && (
                <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-400 shrink-0">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  const sidebarContent = (
    <div className="flex flex-col h-full studio-panel-3d lg:rounded-2xl overflow-hidden">
      {/* Brand Lockup */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200/80 dark:border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectSection('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#e5c585] via-blue-600 to-violet-700 flex items-center justify-center shadow-lg shadow-blue-700/25 border border-white/25 shrink-0">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.2">
              <polygon points="12 2 21 8.5 21 15.5 12 22 3 15.5 3 8.5 12 2" />
              <circle cx="12" cy="12" r="2.5" />
            </svg>
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white truncate">
                PIXELMIND AI
              </div>
              <div className="text-[10px] font-mono tracking-widest text-amber-700 dark:text-[#e5c585] truncate">
                IMAGINE. CREATE. TRANSFORM.
              </div>
            </div>
          )}
        </button>

        {/* Desktop collapse toggle */}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>

        {/* Mobile close button */}
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation drawer"
          className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Studio tools" className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {renderGroup('create', '3D Creative Lab')}
        {renderGroup('library', 'Vault & Projects')}
        {renderGroup('system', 'System')}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop Floating Spatial Navigation Frame */}
      <aside
        className={`hidden lg:block shrink-0 p-3 pr-0 transition-[width] duration-200 ${
          collapsed ? 'w-[86px]' : 'w-[272px]'
        }`}
      >
        <div className="sticky top-3 h-[calc(100vh-1.5rem)]">{sidebarContent}</div>
      </aside>

      {/* Mobile / Tablet Slide-over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
