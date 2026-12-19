import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Check,
  Copy,
  Maximize2,
  MessageSquareText,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import type { AssistantMessage, NavSection, PromptAnalysis } from '../types';

interface FloatingAssistantProps {
  activeSection: NavSection;
  currentAnalysis: PromptAnalysis | null;
  onApplyPrompt: (newPrompt: string) => void;
  onOpenFullView: () => void;
}

const COMPACT_SUGGESTIONS = [
  'Improve lighting & atmosphere',
  'Suggest camera & lens settings',
  'Write a crisp negative prompt',
];

export default function FloatingAssistant({
  activeSection,
  currentAnalysis,
  onApplyPrompt,
  onOpenFullView,
}: FloatingAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'float-welcome',
      role: 'assistant',
      content:
        'Hi! I am your PIXELMIND AI Creative Assistant. Ask me to refine prompts, pick camera settings, or guide you through any studio tool.',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [appliedId, setAppliedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isSending) return;

    const userMsg: AssistantMessage = {
      id: `${Date.now()}-u`,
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
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }, 40);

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
      const aiMsg: AssistantMessage = {
        id: `${Date.now()}-a`,
        role: 'assistant',
        content: data.reply || 'Here is a suggested refinement.',
        suggestedPrompt: data.suggestedPrompt || undefined,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach AI Assistant.');
    } finally {
      setIsSending(false);
      window.setTimeout(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
      }, 60);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1400);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleApply = (id: string, prompt: string) => {
    onApplyPrompt(prompt);
    setAppliedId(id);
    window.setTimeout(() => setAppliedId(null), 1600);
  };

  const handleReset = () => {
    setMessages([
      {
        id: 'float-reset',
        role: 'assistant',
        content: 'Chat cleared. Ready whenever you want to craft or refine a prompt.',
        timestamp: new Date().toISOString(),
      },
    ]);
    setErrorMsg(null);
  };

  // Avoid obscuring the dedicated full-screen assistant page
  if (activeSection === 'ai-assistant') {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40">
      {isOpen ? (
        <div
          role="dialog"
          aria-label="PIXELMIND AI Floating Assistant"
          className="w-[min(390px,calc(100vw-2rem))] h-[500px] max-h-[80vh] rounded-2xl studio-panel-3d shadow-2xl shadow-cyan-950/40 flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 bg-gradient-to-r from-cyan-500/10 via-blue-600/10 to-violet-600/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 via-blue-600 to-violet-600 flex items-center justify-center text-white shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                  PIXELMIND Assistant
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {currentAnalysis ? 'Synced with active analysis' : `Context: ${activeSection}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenFullView();
                }}
                title="Open full workspace"
                aria-label="Open full AI Assistant view"
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/10 hover:text-cyan-500 transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleReset}
                title="Clear conversation"
                aria-label="Clear floating assistant chat"
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/10 hover:text-rose-500 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close assistant drawer"
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Pills */}
          <div className="px-3 py-2 border-b border-slate-200/70 dark:border-white/10 flex flex-wrap gap-1.5 bg-slate-50/60 dark:bg-white/[0.02]">
            {COMPACT_SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                disabled={isSending}
                onClick={() => sendMessage(s)}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0d132a] text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-cyan-500/50 hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {s}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed ${
                      isUser
                        ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                    {msg.suggestedPrompt && (
                      <div className="mt-2.5 pt-2.5 border-t border-slate-200 dark:border-white/10">
                        <p className="text-[11px] font-semibold text-cyan-600 dark:text-cyan-300 mb-1">
                          Prompt Suggestion
                        </p>
                        <p className="text-xs rounded-lg bg-white dark:bg-[#060916] border border-slate-200 dark:border-white/10 p-2 text-slate-800 dark:text-slate-100 mb-2">
                          {msg.suggestedPrompt}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {currentAnalysis && (
                            <button
                              type="button"
                              onClick={() => handleApply(msg.id, msg.suggestedPrompt!)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-700 dark:text-cyan-200 text-[11px] font-semibold cursor-pointer"
                            >
                              {appliedId === msg.id ? <Check className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />}
                              <span>{appliedId === msg.id ? 'Applied' : 'Apply'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.id, msg.suggestedPrompt!)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-white/10 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            {copiedId === msg.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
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
              <div className="inline-flex items-center gap-2 rounded-xl px-3 py-2 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-500 dark:text-slate-300">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                <span>Thinking...</span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-2.5 border-t border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-[#060916] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask PIXELMIND Assistant..."
              disabled={isSending}
              className="flex-1 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0b1022] px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/45"
            />
            <button
              type="submit"
              disabled={!input.trim() || isSending}
              aria-label="Send message"
              className="p-2 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 text-white hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open PIXELMIND AI Assistant"
          className="group flex items-center gap-2.5 pl-3.5 pr-4 py-3 rounded-2xl bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 text-white shadow-xl shadow-blue-950/35 hover:brightness-110 transition-all cursor-pointer"
        >
          <MessageSquareText className="w-5 h-5" />
          <span className="font-display text-xs sm:text-sm font-semibold whitespace-nowrap">
            AI Assistant
          </span>
        </button>
      )}
    </div>
  );
}
