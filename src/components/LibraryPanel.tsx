import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Clapperboard,
  Copy,
  Download,
  Film,
  FolderKanban,
  FolderPlus,
  Heart,
  Image as ImageIcon,
  Music,
  Search,
  Sparkles,
  Trash2,
  Video,
} from 'lucide-react';
import type { LibraryItem, LibraryItemType, ProjectCollection } from '../types';

interface LibraryPanelProps {
  mode: 'media-library' | 'projects' | 'history' | 'favorites';
  items: LibraryItem[];
  projects: ProjectCollection[];
  onLoadItem: (item: LibraryItem) => void;
  onUseImageForVideo?: (item: LibraryItem) => void;
  onToggleFavorite: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onClearHistory: () => Promise<void>;
  onAssignProject: (itemId: string, projectName: string) => Promise<void>;
  onCreateProject: (name: string, description: string) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onGoToWorkspace: () => void;
}

const TYPE_FILTERS: Array<{ id: 'all' | LibraryItemType; label: string }> = [
  { id: 'all', label: 'All Assets' },
  { id: 'generated-image', label: 'Generated Images' },
  { id: 'generated-video', label: 'Generated Videos' },
  { id: 'generated-audio', label: 'Audio & Voice' },
  { id: 'storyboard', label: 'Storyboards' },
  { id: 'image-to-prompt', label: 'Image to Prompt' },
  { id: 'edited-image', label: 'Edited Images' },
  { id: 'prompt-studio', label: 'Prompt Studio' },
  { id: 'video-plan', label: 'Video Plans' },
];

const TYPE_LABELS: Record<LibraryItemType, string> = {
  'image-to-prompt': 'Image to Prompt',
  'generated-image': 'Generated Image',
  'generated-video': 'Rendered Video',
  'generated-audio': 'Audio / Voice',
  storyboard: 'Storyboard',
  'edited-image': 'Edited Image',
  'prompt-studio': 'Prompt Studio',
  'video-plan': 'Video Plan',
};

export default function LibraryPanel({
  mode,
  items,
  projects,
  onLoadItem,
  onUseImageForVideo,
  onToggleFavorite,
  onDeleteItem,
  onClearHistory,
  onAssignProject,
  onCreateProject,
  onDeleteProject,
  onGoToWorkspace,
}: LibraryPanelProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | LibraryItemType>('all');
  const [selectedProjectFilter, setSelectedProjectFilter] = useState<string>('all');
  const [confirmClear, setConfirmClear] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [showNewProject, setShowNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');

  const baseItems = useMemo(() => {
    if (mode === 'favorites') {
      return items.filter((item) => item.isFavorite);
    }
    if (mode === 'media-library') {
      return items.filter((item) =>
        ['generated-image', 'generated-video', 'generated-audio', 'storyboard', 'edited-image'].includes(
          item.type
        )
      );
    }
    return items;
  }, [items, mode]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return baseItems.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (
        mode === 'projects' &&
        selectedProjectFilter !== 'all' &&
        (item.projectTag || '') !== selectedProjectFilter
      ) {
        return false;
      }
      if (!q) return true;
      const hay = [
        item.title,
        item.promptText || '',
        item.analysis?.detailedPrompt || '',
        item.analysis?.photographyStyle || '',
        item.projectTag || '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [baseItems, query, typeFilter, mode, selectedProjectFilter]);

  const handleCopyPrompt = async (item: LibraryItem) => {
    const text = item.promptText || item.analysis?.detailedPrompt || item.title;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadMedia = (item: LibraryItem) => {
    const media = item.mediaUrl || item.fullMediaDataUrl || item.thumbnailDataUrl;
    if (!media) return;
    const link = document.createElement('a');
    link.href = media;
    const safeName = item.title.replace(/[^a-z0-9-_]+/gi, '_').toLowerCase() || 'pixelmind_asset';
    const ext =
      item.type === 'generated-video'
        ? 'mp4'
        : item.type === 'generated-audio'
          ? 'wav'
          : 'png';
    link.download = `${safeName}.${ext}`;
    link.click();
  };

  const handleSubmitProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newProjectName.trim();
    if (!trimmed) return;
    await onCreateProject(trimmed, newProjectDesc.trim());
    setNewProjectName('');
    setNewProjectDesc('');
    setShowNewProject(false);
    setSelectedProjectFilter(trimmed);
  };

  const headerTitle =
    mode === 'media-library'
      ? 'Generated Media Library'
      : mode === 'projects'
        ? 'My Projects'
        : mode === 'favorites'
          ? 'Favorite Creations'
          : 'Studio History';

  const headerSub =
    mode === 'media-library'
      ? `Preview, download, or reuse generated images, rendered videos, audio tracks, and storyboards · ${baseItems.length} media assets`
      : mode === 'projects'
        ? `Organize prompts, images, videos, edits, and storyboards across custom collections · ${projects.length} projects`
        : mode === 'favorites'
          ? `Pinned creative outputs protected from automatic cache cleanup · ${baseItems.length} saved`
          : `Stored locally in IndexedDB · ${baseItems.length} ${baseItems.length === 1 ? 'entry' : 'entries'}`;

  return (
    <section className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {headerTitle}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">{headerSub}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {baseItems.length > 0 && (
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search titles, prompts..."
                className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0b1022] text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 w-56"
              />
            </div>
          )}

          {mode === 'projects' && (
            <button
              type="button"
              onClick={() => setShowNewProject((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 text-white text-xs sm:text-sm font-semibold hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <FolderPlus className="w-4 h-4" />
              <span>New Project</span>
            </button>
          )}

          {mode === 'history' && baseItems.length > 0 && !confirmClear && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-medium hover:bg-rose-100 dark:hover:bg-rose-500/20 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear History</span>
            </button>
          )}

          {mode === 'history' && confirmClear && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onClearHistory();
                  setConfirmClear(false);
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Confirm Delete Non-Favorites
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Inline New Project Form */}
      {mode === 'projects' && showNewProject && (
        <form
          onSubmit={handleSubmitProject}
          className="rounded-2xl border border-cyan-500/35 bg-white/90 dark:bg-[#0b1022]/90 p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Project Name
            </label>
            <input
              type="text"
              required
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              placeholder="e.g. Cybernetic Short Film"
              className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Description (Optional)
            </label>
            <input
              type="text"
              value={newProjectDesc}
              onChange={(e) => setNewProjectDesc(e.target.value)}
              placeholder="Lighting & aesthetic notes..."
              className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-sm font-semibold hover:brightness-110 cursor-pointer"
            >
              Create Project
            </button>
            <button
              type="button"
              onClick={() => setShowNewProject(false)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Projects Collection Strip */}
      {mode === 'projects' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => setSelectedProjectFilter('all')}
            className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
              selectedProjectFilter === 'all'
                ? 'border-cyan-500/50 bg-cyan-500/10'
                : 'border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0b1022]/80 hover:border-cyan-500/35'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <FolderKanban className="w-4 h-4 text-cyan-500" />
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {items.length}
              </span>
            </div>
            <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
              All Studio Assets
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Unified collection view
            </p>
          </button>

          {projects.map((proj) => {
            const count = items.filter((i) => i.projectTag === proj.name).length;
            const active = selectedProjectFilter === proj.name;
            return (
              <div
                key={proj.id}
                className={`rounded-2xl border p-4 transition-all flex flex-col justify-between ${
                  active
                    ? 'border-cyan-500/50 bg-cyan-500/10'
                    : 'border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0b1022]/80 hover:border-cyan-500/35'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedProjectFilter(proj.name)}
                  className="text-left w-full cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <FolderKanban className="w-4 h-4 text-violet-400" />
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {count}
                    </span>
                  </div>
                  <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                    {proj.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {proj.description || 'Custom collection'}
                  </p>
                </button>
                <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-white/10 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedProjectFilter === proj.name) {
                        setSelectedProjectFilter('all');
                      }
                      onDeleteProject(proj.id);
                    }}
                    className="text-[11px] text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                  >
                    Remove folder
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Content-Type Filter Bar */}
      {baseItems.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {TYPE_FILTERS.map((f) => {
            const active = typeFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setTypeFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                    : 'border-slate-200 dark:border-white/10 bg-white/75 dark:bg-[#0b1022]/75 text-slate-600 dark:text-slate-300 hover:border-cyan-500/35'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Empty or Filtered Grid */}
      {baseItems.length === 0 ? (
        <div className="rounded-2xl studio-panel-3d p-10 text-center">
          <div className="mx-auto mb-4 w-12 h-12 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-400">
            {mode === 'favorites' ? (
              <Heart className="w-6 h-6" />
            ) : (
              <ImageIcon className="w-6 h-6" />
            )}
          </div>
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-1.5">
            {mode === 'favorites'
              ? 'No Favorite Creations Yet'
              : mode === 'media-library'
                ? 'Generated Media Library Is Empty'
                : 'Your Studio Library Is Empty'}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto mb-5">
            {mode === 'favorites'
              ? 'Heart any prompt, generated image, video, canvas edit, or storyboard to pin it permanently here.'
              : 'Generate images, render videos, synthesize voiceovers, build storyboards, or analyze visuals to populate your media vault.'}
          </p>
          <button
            type="button"
            onClick={onGoToWorkspace}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 text-white text-sm font-semibold hover:brightness-110 transition-all cursor-pointer"
          >
            <span>Open Studio Workspace</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0b1022]/80 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          No items match your active filters or search query.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 studio-perspective">
          {filteredItems.map((item) => {
            const formattedDate = new Date(item.createdAt).toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });
            const previewText =
              item.promptText || item.analysis?.detailedPrompt || item.analysis?.imageDescription || '';
            const previewMedia = item.fullMediaDataUrl || item.thumbnailDataUrl;
            const isImageAsset = Boolean(previewMedia) && item.type !== 'generated-video' && item.type !== 'generated-audio';

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl studio-panel-3d studio-card-3d overflow-hidden"
              >
                <div>
                  <div className="relative h-44 bg-slate-100 dark:bg-[#060916] overflow-hidden">
                    {item.type === 'generated-video' && item.mediaUrl ? (
                      <video
                        src={item.mediaUrl}
                        controls
                        className="w-full h-full object-cover bg-black"
                      />
                    ) : item.type === 'generated-audio' && item.mediaUrl ? (
                      <div className="w-full h-full flex flex-col items-center justify-center p-4 gap-3 bg-[#080d1d]">
                        <Music className="w-8 h-8 text-cyan-400" />
                        <audio controls src={item.mediaUrl} className="w-full h-9" />
                      </div>
                    ) : previewMedia ? (
                      <img
                        src={previewMedia}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-slate-400">
                        {item.type === 'storyboard' ? (
                          <Clapperboard className="w-8 h-8 text-[#e5c585]" />
                        ) : item.type === 'video-plan' ? (
                          <Video className="w-8 h-8 text-violet-400" />
                        ) : (
                          <Sparkles className="w-8 h-8 text-cyan-400" />
                        )}
                        <span className="text-xs font-medium">{TYPE_LABELS[item.type]}</span>
                      </div>
                    )}

                    <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-slate-950/75 border border-white/15 text-[11px] font-medium text-cyan-200 pointer-events-none">
                      {TYPE_LABELS[item.type]}
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(item.id)}
                      aria-label={item.isFavorite ? 'Remove from favorites' : 'Save to favorites'}
                      className={`absolute top-2.5 right-2.5 p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        item.isFavorite
                          ? 'bg-rose-500/90 border-rose-400 text-white'
                          : 'bg-slate-950/75 border-white/15 text-slate-300 hover:text-rose-400'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${item.isFavorite ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <div className="p-4 space-y-2.5">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                        {formattedDate}
                        {item.durationSec ? ` · ${item.durationSec}s` : ''}
                        {item.width && item.height ? ` · ${item.width}×${item.height}` : ''}
                        {item.focusMode ? ` · ${item.focusMode}` : ''}
                      </p>
                    </div>

                    {previewText && (
                      <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 line-clamp-3 leading-relaxed">
                        {previewText}
                      </p>
                    )}

                    {projects.length > 0 && (
                      <div className="pt-1">
                        <select
                          aria-label={`Assign ${item.title} to project`}
                          value={item.projectTag || ''}
                          onChange={(e) => onAssignProject(item.id, e.target.value)}
                          className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
                        >
                          <option value="">No project folder</option>
                          {projects.map((p) => (
                            <option key={p.id} value={p.name}>
                              Project: {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onLoadItem(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-700 dark:text-cyan-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Open</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>

                    {isImageAsset && onUseImageForVideo && (
                      <button
                        type="button"
                        onClick={() => onUseImageForVideo(item)}
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-violet-500/15 text-violet-700 dark:text-violet-200 text-xs font-medium cursor-pointer"
                        title="Send image directly to Image-to-Video"
                      >
                        <Film className="w-3.5 h-3.5" />
                        <span>To Video</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(previewMedia || item.mediaUrl) && (
                      <button
                        type="button"
                        onClick={() => handleDownloadMedia(item)}
                        aria-label={`Download ${item.title}`}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:text-cyan-500 transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCopyPrompt(item)}
                      aria-label={`Copy prompt for ${item.title}`}
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors cursor-pointer"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === item.id ? 'Copied' : 'Copy'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      aria-label={`Delete ${item.title}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
