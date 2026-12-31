import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import { apiFetch, ApiError } from '../lib/authClient';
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
  onPersistMessage: (role: 'user' | 'assistant', text: string, source?: 'groq' | 'ledger-assistant') => Promise<void>;
  onLocalFallback: (question: string) => OrliResponsePayload;
  onConfirmProposal: (entry: OrliProposedEntry) => Promise<void>;
}

interface LocalDisplayMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: 'groq' | 'ledger-assistant';
  payload?: OrliResponsePayload;
}

/**
 * Orli — Aether Intelligence Workspace.
 * Renders optimistic session messages immediately so replies never disappear,
 * surfaces real server/AI errors cleanly with Retry, and keeps history persistence non-blocking.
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
  const [errorState, setErrorState] = useState<{ message: string; question: string; canFallback: boolean } | null>(null);
  const [persistenceNotice, setPersistenceNotice] = useState<string>('');
  const [sessionMessages, setSessionMessages] = useState<LocalDisplayMessage[]>([]);
  const [payloadsByText, setPayloadsByText] = useState<Record<string, OrliResponsePayload>>({});
  const [expandedDetail, setExpandedDetail] = useState<Record<string, boolean>>({});
  const [pendingProposalKey, setPendingProposalKey] = useState<string | null>(null);
  const [proposalState, setProposalState] = useState<Record<string, 'saved' | 'dismissed'>>({});
  const [proposalError, setProposalError] = useState<string>('');
  const scrollRef = useRef<HTMLDivElement>(null);

  const checkStatus = async () => {
    try {
      const r = await fetch('/api/orli/status');
      if (!r.ok) {
        setLiveAvailable(false);
        return false;
      }
      const d = (await r.json()) as { liveAiAvailable?: boolean };
      const ok = Boolean(d.liveAiAvailable);
      setLiveAvailable(ok);
      return ok;
    } catch {
      setLiveAvailable(false);
      return false;
    }
  };

  useEffect(() => {
    if (open && liveAvailable !== true) {
      void checkStatus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Merge persisted messages with optimistic session messages without duplicating
  const displayMessages = useMemo<LocalDisplayMessage[]>(() => {
    const merged: LocalDisplayMessage[] = messages.map((m) => ({
      id: m.id,
      role: m.role,
      text: m.text,
      source: m.source,
      payload: payloadsByText[m.text],
    }));

    for (const local of sessionMessages) {
      const exists = merged.some(
        (m) => m.id === local.id || (m.role === local.role && m.text.trim() === local.text.trim())
      );
      if (!exists) {
        merged.push(local);
      } else if (local.payload) {
        const idx = merged.findIndex(
          (m) => m.role === local.role && m.text.trim() === local.text.trim()
        );
        if (idx >= 0 && !merged[idx].payload) {
          merged[idx] = { ...merged[idx], payload: local.payload };
        }
      }
    }
    return merged;
  }, [messages, sessionMessages, payloadsByText]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [displayMessages.length, loading, errorState]);

  const appendLocalMessage = (msg: LocalDisplayMessage) => {
    setSessionMessages((prev) => [...prev, msg]);
    if (msg.payload) {
      setPayloadsByText((prev) => ({ ...prev, [msg.text]: msg.payload! }));
    }
  };

  const persistSafely = async (
    role: 'user' | 'assistant',
    text: string,
    source?: 'groq' | 'ledger-assistant'
  ) => {
    const safeText = text.trim();
    if (!safeText) return;
    try {
      await onPersistMessage(role, safeText.slice(0, 4000), source);
      setPersistenceNotice('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('verified')) {
        setPersistenceNotice('Messages are shown for this session. Verify your email to save chat history.');
      } else {
        setPersistenceNotice('Messages are shown for this session (could not save history right now).');
      }
    }
  };

  const useLocalSummary = (question: string) => {
    setErrorState(null);
    const payload = onLocalFallback(question);
    const id = `local_a_${Date.now()}`;
    appendLocalMessage({
      id,
      role: 'assistant',
      text: payload.answer,
      source: 'ledger-assistant',
      payload,
    });
    void persistSafely('assistant', payload.answer, 'ledger-assistant');
  };

  const askQuestion = async (raw: string, options?: { skipUserAppend?: boolean }) => {
    const question = raw.trim();
    if (!question || loading) return;
    setInput('');
    setErrorState(null);
    setProposalError('');
    setLoading(true);

    if (!options?.skipUserAppend) {
      const userId = `local_u_${Date.now()}`;
      appendLocalMessage({ id: userId, role: 'user', text: question });
      void persistSafely('user', question);
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 35000);

    try {
      // Only skip the backend if /api/orli/status explicitly confirmed no key is configured.
      if (liveAvailable === false) {
        const availableNow = await checkStatus();
        if (!availableNow) {
          setErrorState({
            message: 'Live Groq AI is not configured on the server. Add GROQ_API_KEY in Settings > Secrets.',
            question,
            canFallback: true,
          });
          return;
        }
      }

      const historyPayload = displayMessages.slice(-6).map((m) => ({ role: m.role, text: m.text }));
      const data = await apiFetch<{
        source?: string;
        error?: string;
        message?: string;
        payload?: OrliResponsePayload;
      }>('/api/orli/chat', {
        method: 'POST',
        signal: controller.signal,
        body: JSON.stringify({
          workspace,
          question,
          language,
          history: historyPayload,
          contextSummary,
        }),
      });

      if (!data.payload || typeof data.payload.answer !== 'string' || !data.payload.answer.trim()) {
        setErrorState({
          message: data.message || 'AI service returned an empty response. Please retry.',
          question,
          canFallback: true,
        });
        return;
      }

      setLiveAvailable(true);
      const payload = data.payload;
      const assistantId = `local_a_${Date.now()}`;
      appendLocalMessage({
        id: assistantId,
        role: 'assistant',
        text: payload.answer,
        source: 'groq',
        payload,
      });
      void persistSafely('assistant', payload.answer, 'groq');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'GROQ_NOT_CONFIGURED') {
        setLiveAvailable(false);
      }
      const isAbort = err instanceof Error && err.name === 'AbortError';
      setErrorState({
        message: isAbort
          ? 'Orli timed out waiting for a response. Please try again.'
          : err instanceof Error
            ? err.message
            : 'Unable to reach Orli right now. Check your connection and retry.',
        question,
        canFallback: true,
      });
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
    }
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
                {workspaceLabel} · {liveAvailable === false ? 'Groq setup needed' : 'Groq AI'}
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

        {/* Non-blocking persistence notice */}
        {persistenceNotice && (
          <div className="border-b border-[var(--aether-line)] bg-[var(--aether-surface-soft)] px-6 py-2 text-[11px] text-[var(--aether-muted)]">
            {persistenceNotice}
          </div>
        )}

        {/* Structured Intelligence Feed */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {displayMessages.length === 0 ? (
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
                      className="group flex w-full items-center justify-between gap-3 py-3 text-start text-[13px] font-medium text-[var(--aether-ink)] transition-colors hover:opacity-80"
                    >
                      <span>{s}</span>
                      <ArrowUpRight className={`h-4 w-4 shrink-0 ${accentText} opacity-60 transition-opacity group-hover:opacity-100 rtl:-scale-x-100`} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[var(--aether-line)]">
              {displayMessages.map((m, idx) => {
                const p = m.role === 'assistant' ? m.payload : undefined;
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
                          {m.source === 'groq' ? 'Groq AI' : 'Ledger summary'}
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

          {errorState && !loading && (
            <div
              role="alert"
              className="mt-4 rounded-sm border border-red-500/35 bg-red-500/10 p-4 text-xs"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500 dark:text-red-400" />
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="font-semibold text-red-700 dark:text-red-300">
                    Unable to get an AI response
                  </p>
                  <p className="leading-relaxed text-red-700/90 dark:text-red-200/90">
                    {errorState.message}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void askQuestion(errorState.question, { skipUserAppend: true })}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-sm bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Retry
                    </button>
                    {errorState.canFallback && (
                      <button
                        type="button"
                        onClick={() => useLocalSummary(errorState.question)}
                        className="min-h-[34px] rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface)] px-3 text-xs font-medium text-[var(--aether-ink)] hover:opacity-90"
                      >
                        Use ledger summary
                      </button>
                    )}
                  </div>
                </div>
              </div>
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
              <Send className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
};
