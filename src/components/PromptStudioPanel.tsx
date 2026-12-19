import React, { useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  Copy,
  Download,
  Sparkles,
} from 'lucide-react';
import type { LibraryItem } from '../types';

interface PromptStudioPanelProps {
  defaultLanguage: string;
  onSaveToLibrary: (item: LibraryItem) => Promise<void>;
  onSendToImageGen?: (prompt: string, negative: string) => void;
}

const STUDIO_TOOLS = [
  { id: 'enhancer', label: 'Prompt Enhancer', placeholder: 'e.g. A cybernetic owl perched on a neon streetlamp in rain' },
  { id: 'rewriter', label: 'Prompt Rewriter', placeholder: 'Paste any rough prompt to rewrite into polished variations' },
  { id: 'negative', label: 'Negative Prompt Generator', placeholder: 'Describe your scene or style to craft tailored negative terms' },
  { id: 'cinematic', label: 'Cinematic Prompt', placeholder: 'e.g. Lone astronaut approaching an obsidian monolith at twilight' },
  { id: '3d-render', label: '3D Render Prompt', placeholder: 'e.g. Translucent holographic crystal speaker on dark slate' },
  { id: 'product', label: 'Product Photography', placeholder: 'e.g. Matte titanium luxury chronograph watch with water droplets' },
  { id: 'portrait', label: 'Portrait Prompt', placeholder: 'e.g. Editorial studio portrait of a violinist in dramatic rim light' },
  { id: 'architecture', label: 'Architecture Prompt', placeholder: 'e.g. Brutalist cantilevered glass villa overlooking misty fjords' },
  { id: 'video-scene', label: 'Video Scene Prompt', placeholder: 'e.g. Slow drone reveal over bioluminescent coastal cliffs at night' },
  { id: 'character', label: 'Character Description', placeholder: 'e.g. Clockwork navigator with brass astrolabe visor and velvet cloak' },
];

export default function PromptStudioPanel({
  defaultLanguage,
  onSaveToLibrary,
  onSendToImageGen,
}: PromptStudioPanelProps) {
  const [selectedTool, setSelectedTool] = useState('enhancer');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [tone, setTone] = useState('Cinematic & Detailed');
  const [language, setLanguage] = useState(defaultLanguage);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<{
    primaryPrompt: string;
    variations: string[];
    negativePrompt: string;
    technicalNotes: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savedFlag, setSavedFlag] = useState(false);

  const activeTool = STUDIO_TOOLS.find((t) => t.id === selectedTool) ?? STUDIO_TOOLS[0];

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || isLoading) return;
    setIsLoading(true);
    setErrorMsg(null);
    setSavedFlag(false);

    try {
      const res = await fetch('/api/prompt-studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tool: selectedTool,
          subject: subject.trim(),
          details: details.trim(),
          tone,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Prompt generation failed.');
      }
      setResult({
        primaryPrompt: data.primaryPrompt || '',
        variations: Array.isArray(data.variations) ? data.variations : [],
        negativePrompt: data.negativePrompt || '',
        technicalNotes: data.technicalNotes || '',
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach Prompt Studio API.');
    } finally {
      setIsLoading(false);
    }
  };

  const copyText = async (text: string, key: string) => {
    if (!text) return;
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleSave = async () => {
    if (!result) return;
    await onSaveToLibrary({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type: 'prompt-studio',
      title: `${activeTool.label}: ${subject.slice(0, 40)}`,
      createdAt: new Date().toISOString(),
      isFavorite: true,
      promptText: result.primaryPrompt,
      negativePrompt: result.negativePrompt,
      meta: {
        tool: activeTool.label,
        tone,
        language,
      },
    });
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 2200);
  };

  const handleDownload = () => {
    if (!result) return;
    const txt = [
      `PIXELMIND AI — ${activeTool.label.toUpperCase()}`,
      `Concept: ${subject}`,
      ``,
      `=== PRIMARY PROMPT ===`,
      result.primaryPrompt,
      ``,
      `=== VARIATIONS ===`,
      ...result.variations.map((v, i) => `${i + 1}. ${v}`),
      ``,
      `=== NEGATIVE PROMPT ===`,
      result.negativePrompt,
      ``,
      `=== TECHNICAL NOTES ===`,
      result.technicalNotes,
    ].join('\n');
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pixelmind-${selectedTool}-prompt.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Advanced Prompt Engineering Studio
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Ten specialized AI prompt generators powered by Gemini—edit, compare variations, download, or save directly to Favorites.
        </p>
      </div>

      {/* 10 Specialized Tool Selector */}
      <div className="flex flex-wrap gap-2">
        {STUDIO_TOOLS.map((tool) => {
          const active = tool.id === selectedTool;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => setSelectedTool(tool.id)}
              className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-cyan-500/20 to-violet-500/20 border-cyan-500/50 text-cyan-700 dark:text-cyan-200'
                  : 'border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0b1022]/80 text-slate-600 dark:text-slate-300 hover:border-cyan-500/40'
              }`}
            >
              {tool.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Input Form */}
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-5 rounded-2xl studio-panel-3d p-5 space-y-4 h-fit"
        >
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {activeTool.label}
          </h3>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Base Concept or Rough Prompt
            </label>
            <textarea
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              rows={4}
              placeholder={activeTool.placeholder}
              className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Optional Constraints / Camera / Mood
            </label>
            <input
              type="text"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="e.g. 85mm f/1.4, moody cyan rim light, no text"
              className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Tone
              </label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
              >
                <option>Cinematic & Detailed</option>
                <option>Photorealistic Studio</option>
                <option>Clean & Minimal</option>
                <option>Hyper-Stylized Fantasy</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#060916] px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
              >
                {['English', 'Spanish', 'French', 'German', 'Japanese', 'Arabic', 'Hindi'].map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={!subject.trim() || isLoading}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 text-white text-sm font-semibold hover:brightness-110 disabled:opacity-45 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isLoading ? 'Engineering Prompt...' : `Run ${activeTool.label}`}</span>
          </button>

          {errorMsg && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
        </form>

        {/* Editable Output Area */}
        <div className="lg:col-span-7 space-y-4">
          {!result ? (
            <div className="rounded-2xl studio-panel-3d p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Select any of the 10 engineering modes, describe your visual concept, and generate editable master prompts, variations, and negative prompts.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl studio-panel-3d p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Master Engineered Prompt
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyText(result.primaryPrompt, 'primary')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      {copiedKey === 'primary' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'primary' ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>TXT</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSave}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-xs font-medium text-cyan-700 dark:text-cyan-200 cursor-pointer"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      <span>{savedFlag ? 'Saved!' : 'Save'}</span>
                    </button>
                    {onSendToImageGen && (
                      <button
                        type="button"
                        onClick={() => onSendToImageGen(result.primaryPrompt, result.negativePrompt)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-500/15 border border-violet-500/35 text-xs font-medium text-violet-700 dark:text-violet-200 cursor-pointer"
                      >
                        <span>Use in Generator</span>
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  value={result.primaryPrompt}
                  onChange={(e) => setResult({ ...result, primaryPrompt: e.target.value })}
                  rows={5}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#060916] px-3.5 py-3 text-sm text-slate-900 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                />
              </div>

              {result.variations.length > 0 && (
                <div className="rounded-2xl studio-panel-3d p-5 space-y-2.5">
                  <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Creative Variations
                  </h4>
                  {result.variations.map((v, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] p-3 flex items-start justify-between gap-3"
                    >
                      <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                        {v}
                      </p>
                      <button
                        type="button"
                        onClick={() => copyText(v, `var-${idx}`)}
                        className="text-xs text-cyan-600 dark:text-cyan-300 shrink-0 cursor-pointer"
                      >
                        {copiedKey === `var-${idx}` ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl studio-panel-3d p-4">
                  <div className="flex items-center justify-between mb-1.5">
                    <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                      Negative Prompt
                    </h4>
                    <button
                      type="button"
                      onClick={() => copyText(result.negativePrompt, 'neg')}
                      className="text-xs text-slate-500 hover:text-cyan-500 cursor-pointer"
                    >
                      {copiedKey === 'neg' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-xs font-mono text-slate-700 dark:text-slate-300 leading-relaxed">
                    {result.negativePrompt}
                  </p>
                </div>

                <div className="rounded-2xl studio-panel-3d p-4">
                  <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-1.5">
                    Technical Direction
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {result.technicalNotes}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
