import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, CheckCircle2, ChevronDown, ChevronUp, Loader2, Send, X } from 'lucide-react';
import {
  Language,
  OrliMessage,
  OrliProposedEntry,
  OrliResponsePayload,
} from '../types/models';
import { formatINR } from '../utils/format';
import { AetherOrliSymbol } from './AetherOrliSymbol';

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

/**
 * Orli — Aether Intelligence Workspace.
 * Spatial architectural side surface with structured explanation panels,
 * expandable supporting numbers, and truthful confirmation controls.
 */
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
  const [expandedDetail, setExpandedDetail] = useState<Record<string, boolean>>({});
  const [pendingProposalKey, setPendingProposalKey] = useState<string | null>(null);
  const [proposalState, setProposalState] = useState<Record<string, 'saved' | 'dismissed'>>({});
  const [proposalError, setProposalError] = useState<string>('');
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
    setProposalError('');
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

    setPayloads((prev) => ({ ...prev, [payload.answer]: payload }));
    try {
      await onPersistMessage('assistant', payload.answer, source);
    } catch {
      // Keep UI responsive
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

  const isBiz = workspace === 'business';
  const accentBtn = isBiz
    ? 'bg-[#046C4E] text-white hover:bg-[#03543D] dark:bg-[#18D39E] dark:text-[#060A12] dark:hover:bg-[#3ee0b2]'
    : 'bg-[#2453D6] text-white hover:bg-[#1d44b4] dark:bg-[#4D7CFF] dark:text-white dark:hover:bg-[#6690ff]';
  const accentText = isBiz
    ? 'text-[#046C4E] dark:text-[#18D39E]'
    : 'text-[#2453D6] dark:text-[#4D7CFF]';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Orli intelligence workspace"
    >
      <div className="fixed inset-0 bg-[#060A12]/65" onClick={onClose} aria-hidden="true" />
      <aside className="aether-plane-float aether-route-in relative z-10 flex h-full w-full flex-col sm:max-w-[460px]">
        {/* Header with breathing abstract Orli symbol */}
        <div className="aether-hairline-b flex items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3.5">
            <AetherOrliSymbol accent={workspace} size={36} active={loading} />
            <div>
              <h2 className="text-base font-semibold tracking-[-0.02em] text-[var(--aether-ink)]">
                Orli
              </h2>
              <p className="text-[11px] text-[var(--aether-muted)]">
                {workspaceLabel} · {liveAvailable ? 'Gemini AI' : 'Ledger assistant'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Orli"
            className="flex h-9 w-9 items-center justify-center rounded-sm border border-[var(--aether-line)] text-[var(--aether-muted)] transition-colors hover:border-[var(--aether-line-strong)] hover:text-[var(--aether-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Structured Intelligence Feed (no generic rounded chat bubbles) */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {messages.length === 0 ? (
            <div className="space-y-6">
              <div>
                <p className={`text-xs font-medium ${accentText}`}>Scoped intelligence</p>
                <p className="mt-2 text-sm leading-relaxed text-[var(--aether-muted)]">
                  Ask questions about <span className="font-medium text-[var(--aether-ink)]">{workspaceLabel}</span>.
                  Recorded figures stay separated from calculated estimates, and Orli waits for your confirmation before saving any entry.
                </p>
              </div>
              <div className="border-t border-[var(--aether-line)] pt-4">
                <p className="mb-2 text-[11px] font-medium text-[var(--aether-muted)]">
                  Suggested prompts
                </p>
                <div className="divide-y divide-[var(--aether-line)] border-b border-[var(--aether-line)]">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void askQuestion(s)}
                      className="group flex w-full items-center justify-between gap-3 py-3 text-left text-[13px] font-medium text-[var(--aether-ink)] transition-colors hover:opacity-80"
                    >
                      <span>{s}</span>
                      <ArrowUpRight className={`h-4 w-4 shrink-0 ${accentText} opacity-60 transition-opacity group-hover:opacity-100`} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[var(--aether-line)]">
              {messages.map((m, idx) => {
                const p = m.role === 'assistant' ? payloads[m.text] : undefined;
                const pKey = `${m.id}_${idx}`;
                const pStatus = proposalState[pKey];
                const hasBreakdown = Boolean(p && (p.facts.length > 0 || p.estimates.length > 0));
                const showDetails = expandedDetail[pKey] ?? true;

                if (m.role === 'user') {
                  return (
                    <div key={m.id || idx} className="py-4">
                      <p className="text-[11px] font-medium text-[var(--aether-muted)]">You</p>
                      <p className="mt-1 font-display text-[15px] font-medium text-[var(--aether-ink)]">
                        {m.text}
                      </p>
                    </div>
                  );
                }

                return (
                  <div key={m.id || idx} className="space-y-3 py-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[11px] font-semibold ${accentText}`}>Orli</span>
                      {m.source && (
                        <span className="text-[11px] text-[var(--aether-muted)]">
                          {m.source === 'gemini' ? 'Gemini AI' : 'Ledger-based'}
                        </span>
                      )}
                    </div>

                    <p className="text-[13px] leading-relaxed text-[var(--aether-ink)]">{m.text}</p>

                    {hasBreakdown && p && (
                      <div className="border-t border-[var(--aether-line)] pt-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedDetail((prev) => ({ ...prev, [pKey]: !showDetails }))
                          }
                          aria-expanded={showDetails}
                          className="flex w-full items-center justify-between py-1 text-[11px] font-medium text-[var(--aether-muted)] hover:text-[var(--aether-ink)]"
                        >
                          <span>Supporting figures &amp; basis</span>
                          {showDetails ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                        </button>

                        {showDetails && (
                          <div className="mt-2 space-y-3">
                            {p.facts.length > 0 && (
                              <div className="bg-[var(--aether-surface-soft)] px-3.5 py-2.5">
                                <p className="mb-1.5 text-[11px] font-medium text-[var(--aether-muted)]">
                                  Recorded facts
                                </p>
                                <dl className="space-y-1">
                                  {p.facts.map((f, i) => (
                                    <div key={i} className="flex justify-between gap-3 text-xs">
                                      <dt className="text-[var(--aether-muted)]">{f.label}</dt>
                                      <dd className="font-mono font-bold tabular-nums text-[var(--aether-ink)]">
                                        {f.value}
                                      </dd>
                                    </div>
                                  ))}
                                </dl>
                              </div>
                            )}

                            {p.estimates.length > 0 && (
                              <div className="border border-[var(--aether-line)] px-3.5 py-2.5">
                                <p className="mb-1.5 text-[11px] font-medium text-[#B45309] dark:text-[#F5A623]">
                                  Calculated estimates
                                </p>
                                <div className="space-y-2">
                                  {p.estimates.map((e, i) => (
                                    <div key={i} className="text-xs">
                                      <div className="flex justify-between gap-3 font-medium text-[var(--aether-ink)]">
                                        <span>{e.label}</span>
                                        <span className="font-mono tabular-nums">{e.value}</span>
                                      </div>
                                      <p className="mt-0.5 text-[11px] text-[var(--aether-muted)]">
                                        Basis: {e.basis}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {p && p.proposedEntry?.hasProposal && (
                      <div className="border border-[var(--aether-line-strong)] bg-[var(--aether-surface-soft)] p-4">
                        <p className="text-xs font-semibold text-[var(--aether-ink)]">
                          Review proposed entry
                        </p>
                        <p className="mt-1 font-mono text-xs text-[var(--aether-muted)]">
                          {p.proposedEntry.type} · {formatINR(p.proposedEntry.amount || 0)} · {p.proposedEntry.category} · {p.proposedEntry.date}
                        </p>
                        {proposalError && (
                          <p role="alert" className="mt-2 text-xs font-medium text-[var(--aether-danger)]">
                            {proposalError}
                          </p>
                        )}
                        {pStatus === 'saved' ? (
                          <p className={`mt-3 inline-flex items-center gap-1.5 text-xs font-semibold ${accentText}`}>
                            <CheckCircle2 className="h-3.5 w-3.5" /> Saved to {workspaceLabel}
                          </p>
                        ) : pStatus === 'dismissed' ? (
                          <p className="mt-3 text-xs text-[var(--aether-muted)]">Dismissed</p>
                        ) : (
                          <div className="mt-3 flex items-center gap-2">
                            <button
                              type="button"
                              disabled={pendingProposalKey === pKey}
                              onClick={async () => {
                                setProposalError('');
                                setPendingProposalKey(pKey);
                                try {
                                  await onConfirmProposal(p.proposedEntry);
                                  setProposalState((s) => ({ ...s, [pKey]: 'saved' }));
                                } catch (err) {
                                  setProposalError(err instanceof Error ? err.message : 'Unable to save entry.');
                                } finally {
                                  setPendingProposalKey(null);
                                }
                              }}
                              className={`aether-press min-h-[36px] rounded-sm px-3.5 text-xs font-semibold disabled:opacity-50 ${accentBtn}`}
                            >
                              {pendingProposalKey === pKey ? 'Saving...' : 'Confirm & save'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setProposalState((s) => ({ ...s, [pKey]: 'dismissed' }))}
                              className="min-h-[36px] rounded-sm border border-[var(--aether-line-strong)] px-3.5 text-xs font-medium text-[var(--aether-muted)] hover:text-[var(--aether-ink)]"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {loading && (
            <div className="flex items-center gap-2.5 border-t border-[var(--aether-line)] py-4 text-xs text-[var(--aether-muted)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Analyzing {workspaceLabel} records...</span>
            </div>
          )}
          <div ref={scrollRef} />
        </div>

        {/* Minimal architectural prompt composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askQuestion(input);
          }}
          className="aether-hairline-t p-5"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask about ${workspaceLabel}...`}
              className="min-h-[44px] flex-1 rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface-soft)] px-3.5 text-sm text-[var(--aether-ink)] placeholder:text-[var(--aether-muted)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message to Orli"
              className={`aether-press flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-sm disabled:opacity-40 ${accentBtn}`}
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
};
