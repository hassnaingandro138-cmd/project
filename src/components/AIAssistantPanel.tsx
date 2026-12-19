import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Check,
  Copy,
  Send,
  Trash2,
} from 'lucide-react';
import type { AssistantMessage, NavSection, PromptAnalysis } from '../types';

interface AIAssistantPanelProps {
  currentAnalysis: PromptAnalysis | null;
  currentFileName: string;
  activeSection?: NavSection;
  onApplyPrompt: (newPrompt: string) => void;
}

const QUICK_PROMPTS = [
  'Make the lighting more dramatic and cinematic',
  'Adapt this prompt for 35mm analog film photography',
  'Create a concise Midjourney-ready version with camera cues',
  'Suggest stronger material textures and color harmony',
];

export default function AIAssistantPanel({
  currentAnalysis,
  currentFileName,
  activeSection = 'ai-assistant',
  onApplyPrompt,
}: AIAssistantPanelProps) {
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Ask me to refine, restyle, shorten, or adapt your active prompt—or ask any question about lighting, focal lengths, and prompt engineering.',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [appliedId, setAppliedId] = useState<string | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isSending) return;

    const userMsg: AssistantMessage = {
      id: `${Date.now()}-user`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setErrorMsg(null);
    setIsSending(true);

    window.setTimeout(() => {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 50);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: nextMessages.map((m) => ({ role: m.role, content: m.content })),
          currentContext: currentAnalysis,
          activeSection,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Assistant request failed.');
      }

      const assistantMsg: AssistantMessage = {
        id: `${Date.now()}-ai`,
        role: 'assistant',
        content: data.reply || 'Here is an updated suggestion.',
        suggestedPrompt: data.suggestedPrompt || undefined,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach AI Assistant.');
    } finally {
      setIsSending(false);
      window.setTimeout(() => {
        listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const copyPrompt = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const applyPrompt = (id: string, text: string) => {
    onApplyPrompt(text);
    setAppliedId(id);
    window.setTimeout(() => setAppliedId(null), 1800);
  };

  const clearConversation = () => {
    setMessages([
      {
        id: 'welcome-reset',
        role: 'assistant',
        content:
          'Conversation cleared. Ask me anything about refining your active image prompt or crafting new visual styles.',
        timestamp: new Date().toISOString(),
      },
    ]);
    setErrorMsg(null);
  };

  return (
    <section className="max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            AI Prompt Assistant
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {currentAnalysis
              ? `Synced with active workspace analysis · ${currentFileName}`
              : 'General prompt engineering mode · Upload and analyze an image to sync context'}
          </p>
        </div>

        <button
          type="button"
          onClick={clearConversation}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-rose-400/50 hover:text-rose-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Reset Chat</span>
        </button>
      </div>

      {/* Quick Prompt Suggestions */}
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={isSending}
            onClick={() => sendMessage(q)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-[#0b1022]/80 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-cyan-500/50 hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <div className="rounded-2xl studio-panel-3d flex flex-col h-[480px] overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    isUser
                      ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {!isUser && (
                    <div className="flex items-center gap-1.5 text-xs font-medium text-cyan-600 dark:text-cyan-300 mb-1">
                      <Bot className="w-3.5 h-3.5" />
                      <span>PIXELMIND Assistant</span>
                    </div>
                  )}
                  <p className="whitespace-pre-wrap">{msg.content}</p>

                  {msg.suggestedPrompt && (
                    <div className="mt-3 pt-3 border-t border-slate-200 dark:border-white/10">
                      <p className="text-xs font-semibold text-slate-600 dark:text-cyan-200 mb-1.5">
                        Suggested Prompt Revision
                      </p>
                      <p className="text-xs sm:text-sm rounded-xl bg-white dark:bg-[#060916] border border-slate-200 dark:border-white/10 p-3 text-slate-800 dark:text-slate-100 mb-2.5">
                        {msg.suggestedPrompt}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        {currentAnalysis && (
                          <button
                            type="button"
                            onClick={() => applyPrompt(msg.id, msg.suggestedPrompt!)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/35 text-cyan-700 dark:text-cyan-200 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            {appliedId === msg.id ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {appliedId === msg.id ? 'Applied to Workspace' : 'Apply to Detailed Prompt'}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => copyPrompt(msg.id, msg.suggestedPrompt!)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-slate-300 hover:text-cyan-500 transition-colors cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {isSending && (
            <div className="flex items-start">
              <div className="rounded-2xl px-4 py-3 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-slate-300">
                Drafting prompt recommendations...
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 p-3 text-xs sm:text-sm text-amber-800 dark:text-amber-200 flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div ref={listEndRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="p-3 sm:p-4 border-t border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-[#070b18] flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask to refine lighting, change style, or craft variations..."
            disabled={isSending}
            className="flex-1 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0b1022] px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
          />
          <button
            type="submit"
            disabled={!input.trim() || isSending}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 text-white text-sm font-semibold hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </section>
  );
}
