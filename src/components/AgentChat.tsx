"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Bot, MessageSquareText, Send, Sparkles, Wrench, X } from "lucide-react";
import type { DashboardFilters } from "@/lib/api";

export interface ChatItem {
  role: "user" | "assistant";
  content: string;
  toolsUsed?: Array<{ tool: string; args: Record<string, unknown> }>;
  followups?: string[];
}

const QUICK_PROMPTS = [
  "Why are orders delayed?",
  "Top categories by revenue",
  "List complained Electronics serial numbers",
  "Show hidden blind spots and COD RTO",
  "Summarize warehouse damage claims",
];

export default function AgentChat({
  isOpen,
  onOpen,
  onClose,
  messages,
  loading,
  filters,
  onSend,
}: {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  messages: ChatItem[];
  loading: boolean;
  filters: DashboardFilters;
  onSend: (text: string) => void;
}) {
  const [input, setInput] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    onSend(input.trim());
    setInput("");
  };

  const activeFilterSummary = [
    filters.category !== "All" ? filters.category : null,
    filters.carrier !== "All" ? filters.carrier : null,
    filters.region !== "All" ? filters.region : null,
    filters.status !== "All" ? filters.status : null,
  ]
    .filter(Boolean)
    .join(" · ");

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onOpen}
        aria-label="Open AI Insights Assistant"
        className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2.5 px-4 py-3 rounded-full emerald-glow-btn text-slate-950 text-xs font-bold transition hover:-translate-y-0.5"
      >
        <Sparkles className="w-4 h-4" />
        <span>AI Insights Assistant</span>
        <span className="inline-flex items-center justify-center h-5 min-w-5 px-1.5 rounded-full bg-slate-950/20 text-[10px]">
          <MessageSquareText className="w-3 h-3" />
        </span>
      </button>
    );
  }

  return (
    <aside className="fixed bottom-5 right-5 z-50 w-[92vw] sm:w-[430px] h-[76vh] max-h-[680px] rounded-2xl p-4 flex flex-col bg-[#050C08]/95 backdrop-blur-xl border border-emerald-500/40 shadow-2xl shadow-black/90">
      <div className="flex items-center justify-between pb-3 border-b border-emerald-500/20">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">AI Insights Assistant</h2>
            <p className="text-[10px] text-slate-400">
              Context: {activeFilterSummary || "All Orders"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            Tool-Grounded
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Chat"
            className="p-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="py-2.5 flex flex-wrap gap-1.5 border-b border-slate-800/80">
        {QUICK_PROMPTS.map((qp) => (
          <button
            key={qp}
            type="button"
            onClick={() => onSend(qp)}
            disabled={loading}
            className="text-[11px] px-2.5 py-1 rounded-full bg-slate-900/90 hover:bg-blue-600/30 text-slate-300 hover:text-white border border-slate-700/80 transition"
          >
            {qp}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto py-3 space-y-3 pr-1">
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}>
            <div
              className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                msg.role === "user"
                  ? "bg-blue-600 text-white rounded-br-sm"
                  : "bg-slate-900/90 border border-slate-800 text-slate-200 rounded-bl-sm"
              }`}
            >
              {msg.role === "assistant" && (
                <div className="flex items-center gap-1 text-[10px] text-blue-300 font-semibold mb-1">
                  <Bot className="w-3 h-3" /> Insights Agent
                </div>
              )}
              <div className="prose prose-invert prose-xs max-w-none [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_code]:text-rose-300 [&_strong]:text-white">
                <ReactMarkdown>{msg.content}</ReactMarkdown>
              </div>

              {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                <div className="mt-2 pt-2 border-t border-slate-800 flex flex-wrap gap-1">
                  {msg.toolsUsed.map((t, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-slate-950 text-cyan-300 border border-slate-800 font-mono"
                    >
                      <Wrench className="w-2.5 h-2.5" /> {t.tool}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {msg.followups && msg.followups.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {msg.followups.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => onSend(f)}
                    className="text-[10px] px-2 py-0.5 rounded-full bg-slate-900/70 border border-slate-800 text-slate-400 hover:text-blue-300"
                  >
                    {f}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="text-xs text-blue-300 animate-pulse px-2">Querying database tools...</div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="pt-2 border-t border-emerald-500/20 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about delays, serial #s, blind spots..."
          className="flex-1 px-3 py-2 rounded-xl text-xs bg-[#040806] border border-emerald-500/30 text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="px-3 py-2 rounded-xl emerald-glow-btn text-slate-950 font-bold disabled:opacity-40 transition"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </aside>
  );
}
