import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, Send, Sparkles, X } from 'lucide-react';
import {
  Language,
  OrliMessage,
  OrliProposedEntry,
  OrliResponsePayload,
} from '../types/models';
import { formatINR } from '../utils/format';

interface OrliDrawerProps {
  open: boolean;
  workspace: 'personal' | 'business';
  workspaceLabel: string;
  language: Language;
  messages: OrliMessage[];
  suggestions: string[];
  contextSummary: Record<string, unknown>;
  presetQuestion?: string | null;
  onConsumePreset: () => void;
  onClose: () => void;
  onPersistMessage: (role: 'user' | 'assistant', text: string, source?: 'gemini' | 'ledger-assistant') => Promise<void>;
  onLocalFallback: (question: string) => OrliResponsePayload;
  onConfirmProposal: (entry: OrliProposedEntry) => Promise<void>;
}

export const OrliDrawer: React.FC<OrliDrawerProps> = ({
  open,
  workspace,
  workspaceLabel,
  language,
  messages,
  suggestions,
  contextSummary,
  presetQuestion,
  onConsumePreset,
  onClose,
  onPersistMessage,
  onLocalFallback,
  onConfirmProposal,
}) => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [liveAvailable, setLiveAvailable] = useState<boolean | null>(null);
  const [payloads, setPayloads] = useState<Record<string, OrliResponsePayload>>({});
  const [pendingProposalKey, setPendingProposalKey] = useState<string | null>(null);
  const [proposalState, setProposalState] = useState<Record<string, 'saved' | 'dismissed'>>({});
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/orli/status')
      .then((r) => (r.ok ? r.json() : { liveAiAvailable: false }))
      .then((d) => {
        if (active) setLiveAvailable(Boolean(d.liveAiAvailable));
      })
      .catch(() => {
        if (active) setLiveAvailable(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  const askQuestion = async (raw: string) => {
    const question = raw.trim();
    if (!question || loading) return;
    setInput('');
    setLoading(true);
    try {
      await onPersistMessage('user', question);
    } catch {
      // Keep UI responsive even if saving history fails
    }

    let source: 'gemini' | 'ledger-assistant' = 'ledger-assistant';
    let payload: OrliResponsePayload;

    if (liveAvailable) {
      try {
        const res = await fetch('/api/orli/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workspace,
            question,
            language,
            history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
            contextSummary,
          }),
        });
        if (!res.ok) throw new Error('upstream_unavailable');
        const data = await res.json();
        source = 'gemini';
        payload = data.payload as OrliResponsePayload;
      } catch {
        payload = onLocalFallback(question);
      }
    } else {
      payload = onLocalFallback(question);
    }

    const key = `${question}_${Date.now()}`;
    setPayloads((prev) => ({ ...prev, [payload.answer]: payload, [key]: payload }));
    try {
      await onPersistMessage('assistant', payload.answer, source);
    } catch {
      // Ignore persist error cleanly
    }
    setLoading(false);
  };

  useEffect(() => {
    if (open && presetQuestion) {
      const q = presetQuestion;
      onConsumePreset();
      void askQuestion(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, presetQuestion]);

  if (!open) return null;

  const accent = workspace === 'business' ? 'bg-[#046c4e] hover:bg-[#03543f]' : 'bg-[#2563eb] hover:bg-[#1d4ed8]';
  const accentText = workspace === 'business' ? 'text-[#046c4e]' : 'text-[#2563eb]';

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Orli assistant">
      <div className="fixed inset-0 bg-[#0d1b2a]/40 backdrop-blur-[1px]" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-full flex-col bg-white shadow-2xl sm:max-w-md">
        <div className="flex items-center justify-between border-b border-[#e6e3dc] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className={`flex h-9 w-9 items-center justify-center rounded-xl text-white ${workspace === 'business' ? 'bg-[#046c4e]' : 'bg-[#2563eb]'}`}>
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-[#0d1b2a]">Orli</h2>
              <p className={`text-[11px] font-semibold ${accentText}`}>
                {workspaceLabel} · {liveAvailable ? 'Gemini AI' : 'Ledger assistant'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Orli"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-[#0d1b2a]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {messages.length === 0 && (
            <div className="space-y-3 rounded-xl bg-[#faf9f6] p-4">
              <p className="text-xs leading-relaxed text-slate-600">
                Orli only sees records in <strong>{workspaceLabel}</strong>. It separates recorded facts from estimates and never claims to move real money.
              </p>
              <div className="space-y-1.5">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void askQuestion(s)}
                    className="block w-full rounded-lg border border-[#e6e3dc] bg-white px-3 py-2 text-left text-xs font-medium text-[#0d1b2a] hover:bg-slate-50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, idx) => {
            const p = m.role === 'assistant' ? payloads[m.text] : undefined;
            const pKey = `${m.id}_${idx}`;
            const pStatus = proposalState[pKey];
            return (
              <div
                key={m.id || idx}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? `${workspace === 'business' ? 'bg-[#046c4e]' : 'bg-[#2563eb]'} text-white`
                      : 'border border-[#e6e3dc] bg-[#faf9f6] text-[#0d1b2a]'
                  }`}
                >
                  <p>{m.text}</p>

                  {p && p.facts.length > 0 && (
                    <div className="mt-2.5 border-t border-[#e6e3dc] pt-2">
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        Recorded facts
                      </p>
                      <dl className="space-y-0.5">
                        {p.facts.map((f, i) => (
                          <div key={i} className="flex justify-between gap-2 text-[11px]">
                            <dt className="text-slate-600">{f.label}</dt>
                            <dd className="font-mono font-semibold tabular-nums">{f.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  )}

                  {p && p.estimates.length > 0 && (
                    <div className="mt-2.5 border-t border-[#e6e3dc] pt-2">
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                        Estimates
                      </p>
                      {p.estimates.map((e, i) => (
                        <div key={i} className="text-[11px]">
                          <div className="flex justify-between gap-2 font-semibold">
                            <span>{e.label}</span>
                            <span className="font-mono tabular-nums">{e.value}</span>
                          </div>
                          <p className="text-[10px] text-slate-500">Basis: {e.basis}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {p && p.proposedEntry?.hasProposal && (
                    <div className="mt-3 rounded-lg border border-[#dbeafe] bg-white p-3">
                      <p className="text-[11px] font-semibold text-[#0d1b2a]">Confirm entry to save</p>
                      <p className="mt-1 text-[11px] text-slate-600">
                        {p.proposedEntry.type} · {formatINR(p.proposedEntry.amount || 0)} · {p.proposedEntry.category} · {p.proposedEntry.date}
                      </p>
                      {pStatus === 'saved' ? (
                        <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669]">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Saved to {workspaceLabel}
                        </p>
                      ) : pStatus === 'dismissed' ? (
                        <p className="mt-2 text-[11px] text-slate-400">Dismissed</p>
                      ) : (
                        <div className="mt-2 flex gap-2">
                          <button
                            type="button"
                            disabled={pendingProposalKey === pKey}
                            onClick={async () => {
                              setPendingProposalKey(pKey);
                              try {
                                await onConfirmProposal(p.proposedEntry);
                                setProposalState((s) => ({ ...s, [pKey]: 'saved' }));
                              } finally {
                                setPendingProposalKey(null);
                              }
                            }}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold text-white ${accent}`}
                          >
                            Confirm &amp; save
                          </button>
                          <button
                            type="button"
                            onClick={() => setProposalState((s) => ({ ...s, [pKey]: 'dismissed' }))}
                            className="rounded-md border border-[#e6e3dc] px-2.5 py-1 text-[11px] font-medium text-slate-600"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {m.role === 'assistant' && m.source && (
                  <span className="mt-1 text-[10px] text-slate-400">
                    {m.source === 'gemini' ? 'Powered by Gemini' : 'Ledger-based assistant'}
                  </span>
                )}
              </div>
            );
          })}

          {loading && (
            <div className="inline-flex items-center gap-2 rounded-xl bg-[#faf9f6] px-3 py-2 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Checking {workspaceLabel} records...
            </div>
          )}
          <div ref={scrollRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askQuestion(input);
          }}
          className="border-t border-[#e6e3dc] p-4"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask about ${workspaceLabel}...`}
              className="min-h-[42px] flex-1 rounded-lg border border-[#e6e3dc] px-3 text-xs focus:border-[#2563eb] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message to Orli"
              className={`flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-lg text-white disabled:opacity-40 ${accent}`}
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
};
