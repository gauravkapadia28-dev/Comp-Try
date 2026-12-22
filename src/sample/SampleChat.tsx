import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, ChevronRight, Image as ImageIcon, Settings, X } from 'lucide-react';
import { BottomSheet } from '../components/BottomSheet';
import { SampleAvatar } from '../components/SampleAvatar';
import { formatTimeLabel } from '../constants/schedule';
import { clockOf, dateOf, formatDate, formatShortDate, formatStamp } from './clock';
import { getMessage } from './logic';
import { SampleThread, speakerOf } from './SampleThread';
import type { SampleChatPosition, SampleReplyDraft, SampleState } from './types';
import { SamplePhoto } from './ui';

interface SampleChatProps {
  state: SampleState;
  notice: string | null;
  saveFailed: boolean;
  highlightId: string | null;
  onChangeDraft: (patch: Partial<SampleReplyDraft>) => void;
  onSend: () => void;
  onDismissNotice: () => void;
  onRememberPosition: (position: SampleChatPosition | null) => void;
  onOpenWhy: (messageId: string) => void;
  onOpenSource: (messageId: string, openerKey: string) => void;
  onOpenPage: () => void;
  onOpenSettings: () => void;
  onOpenPrototype: () => void;
}

/** The first message in view and how far it sits from the top, or null at the latest one. */
function readPosition(scroller: HTMLElement): SampleChatPosition | null {
  // The list is bottom-anchored, so 0 is the latest message and scrolling up goes negative.
  if (Math.abs(scroller.scrollTop) < 24) return null;
  const top = scroller.getBoundingClientRect().top;
  for (const element of scroller.querySelectorAll<HTMLElement>('[data-message-id]')) {
    const box = element.getBoundingClientRect();
    if (box.bottom > top) {
      return { messageId: element.dataset.messageId!, offset: Math.round(box.top - top) };
    }
  }
  return null;
}

export function SampleChat({
  state,
  notice,
  saveFailed,
  highlightId,
  onChangeDraft,
  onSend,
  onDismissNotice,
  onRememberPosition,
  onOpenWhy,
  onOpenSource,
  onOpenPage,
  onOpenSettings,
  onOpenPrototype,
}: SampleChatProps) {
  const { draft, messages, now } = state;
  const scrollerRef = useRef<HTMLElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const [actionsFor, setActionsFor] = useState<string | null>(null);
  const [emptyNotice, setEmptyNotice] = useState(false);

  const selected = getMessage(state, actionsFor);
  const quoted = getMessage(state, draft.quotedId);

  // Return to the exact line on the way back from a source or after a restart.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const position = state.chatPosition;
    if (!scroller) return;
    const element = position
      ? scroller.querySelector<HTMLElement>(`[data-message-id="${position.messageId}"]`)
      : null;
    if (!position || !element) {
      scroller.scrollTop = 0;
      return;
    }
    const top = element.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    scroller.scrollTop += top - position.offset;
    // Only when Chat opens or a new message lands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length]);

  useEffect(() => {
    const remember = () => {
      if (scrollerRef.current) onRememberPosition(readPosition(scrollerRef.current));
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') remember();
    };
    window.addEventListener('pagehide', remember);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', remember);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [onRememberPosition]);

  useEffect(() => {
    const element = composerRef.current;
    if (!element) return;
    element.style.height = 'auto';
    const limit = Math.max(72, Math.min(168, window.innerHeight * 0.26));
    element.style.height = `${Math.min(limit, Math.max(48, element.scrollHeight))}px`;
  }, [draft.text]);

  const leaveChat = (go: () => void) => {
    if (scrollerRef.current) onRememberPosition(readPosition(scrollerRef.current));
    go();
  };

  const handleSend = () => {
    if (!draft.text.trim() && !draft.photo) {
      setEmptyNotice(true);
      composerRef.current?.focus();
      return;
    }
    setEmptyNotice(false);
    leaveChat(onSend);
  };

  const shownNotice = emptyNotice ? 'Write a message first.' : notice;

  return (
    <div className="pt-safe mx-auto flex h-[100dvh] w-full max-w-[460px] flex-col">
      <header className="flex min-h-[60px] shrink-0 items-center justify-between gap-2 border-b border-[var(--color-hairline)] px-3 py-1.5">
        <button
          type="button"
          data-focus-key="page"
          onClick={() => leaveChat(onOpenPage)}
          aria-label="Open Mina’s page"
          className="flex min-h-[48px] min-w-0 items-center gap-3 rounded-xl pr-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]"
        >
          <SampleAvatar pictureId="pine" name="Mina" size="sm" />
          <span className="min-w-0">
            <h1
              id="sample-heading"
              tabIndex={-1}
              className="block text-[0.9688rem] font-semibold tracking-tight text-[var(--color-ink)] outline-none focus-visible:outline-none"
            >
              Mina
            </h1>
            <span className="block text-xs text-[var(--color-ink-muted)] tabular-nums">
              {formatDate(dateOf(now))} · {formatTimeLabel(clockOf(now))}
            </span>
          </span>
        </button>
        <button
          type="button"
          data-focus-key="settings"
          onClick={() => leaveChat(onOpenSettings)}
          aria-label="Settings"
          className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)]"
        >
          <Settings className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      <button
        type="button"
        onClick={onOpenPrototype}
        className="flex min-h-[44px] shrink-0 items-center justify-between gap-3 border-b border-[var(--color-hairline)] bg-[var(--color-surface-subtle)] px-4 text-left text-xs text-[var(--color-ink-muted)] [@media(max-height:460px)]:hidden"
      >
        <span>Conversation sample</span>
        <span className="inline-flex items-center gap-0.5 font-semibold text-[var(--color-ink)]">
          Prototype
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </span>
      </button>

      {/* Bottom-anchored, so opening the keyboard keeps the latest message in view. */}
      <main
        ref={scrollerRef}
        className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain"
      >
        <SampleThread
          messages={messages}
          highlightId={highlightId}
          onOpenActions={setActionsFor}
          onOpenSource={(messageId, openerKey) =>
            leaveChat(() => onOpenSource(messageId, openerKey))
          }
        />
      </main>

      <footer className="shrink-0 border-t border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {saveFailed && (
          <p
            role="alert"
            className="mb-2 rounded-xl border border-[#E6CACA] bg-[var(--color-danger-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--color-danger)]"
          >
            Couldn’t save the sample on this phone. It will last until you close the app.
          </p>
        )}

        {shownNotice && (
          <div
            role="status"
            className="mb-2 flex items-start gap-1 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] pl-3.5 text-xs leading-relaxed text-[var(--color-ink)]"
          >
            <span className="max-h-[22dvh] flex-1 overflow-y-auto py-2.5">{shownNotice}</span>
            <button
              type="button"
              aria-label="Dismiss notice"
              onClick={() => {
                setEmptyNotice(false);
                onDismissNotice();
              }}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center text-[var(--color-ink-muted)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {quoted && (
          <div className="mb-1 flex items-center gap-1 border-l-2 border-[var(--color-accent)] pl-3">
            <button
              type="button"
              data-focus-key="draft-quote"
              onClick={() => leaveChat(() => onOpenSource(quoted.id, 'draft-quote'))}
              className="min-h-[44px] min-w-0 flex-1 text-left text-xs leading-snug"
            >
              <span className="block font-semibold text-[var(--color-ink)]">
                Replying to {speakerOf(quoted)} · {formatShortDate(dateOf(quoted.at))}
              </span>
              <span className="mt-0.5 line-clamp-2 text-[var(--color-ink-muted)]">
                {quoted.text}
              </span>
            </button>
            <button
              type="button"
              aria-label="Remove quote"
              onClick={() => onChangeDraft({ quotedId: null })}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center text-[var(--color-ink-muted)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {draft.photo && (
          <div className="mb-1 flex items-center gap-3">
            <SamplePhoto className="h-11 w-16 shrink-0 rounded-lg" />
            <span className="min-w-0 flex-1 text-xs text-[var(--color-ink-muted)]">
              Sample photo
            </span>
            <button
              type="button"
              aria-label="Remove photo"
              onClick={() => onChangeDraft({ photo: false })}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center text-[var(--color-ink-muted)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="flex items-end gap-1.5">
          {!draft.photo && (
            <button
              type="button"
              aria-label="Attach sample photo"
              onClick={() => onChangeDraft({ photo: true })}
              className="inline-flex h-[48px] w-[44px] shrink-0 items-center justify-center rounded-xl text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-surface-subtle)]"
            >
              <ImageIcon className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          <label htmlFor="sample-composer" className="sr-only">
            Message Mina
          </label>
          <textarea
            ref={composerRef}
            id="sample-composer"
            rows={1}
            value={draft.text}
            onChange={(event) => {
              setEmptyNotice(false);
              onChangeDraft({ text: event.target.value });
            }}
            placeholder="Message Mina…"
            className="min-h-[48px] min-w-0 flex-1 resize-none rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-4 py-3 text-base leading-[1.45] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)] focus:border-[var(--color-accent)]"
          />
          <button
            type="button"
            onClick={handleSend}
            aria-label="Send message"
            className="inline-flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-2xl bg-[var(--color-accent)] text-white transition-colors hover:bg-[var(--color-accent-hover)]"
          >
            <ArrowUp className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </footer>

      <BottomSheet
        open={selected !== undefined}
        title={selected ? speakerOf(selected) : 'Message'}
        onClose={() => setActionsFor(null)}
      >
        {selected && (
          <div className="space-y-4">
            <div>
              <p className="text-xs text-[var(--color-ink-muted)] tabular-nums">
                {formatStamp(selected.at)}
              </p>
              <p className="mt-1 text-[0.9375rem] leading-relaxed text-[var(--color-ink)]">
                {selected.text || 'Photo'}
              </p>
            </div>
            <div className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
              <button
                type="button"
                onClick={() => {
                  onChangeDraft({ quotedId: selected.id });
                  setActionsFor(null);
                }}
                className="flex min-h-[56px] w-full items-center text-left text-[0.9375rem] font-medium text-[var(--color-ink)]"
              >
                Reply
              </button>
              {selected.why && (
                <button
                  type="button"
                  onClick={() => {
                    setActionsFor(null);
                    leaveChat(() => onOpenWhy(selected.id));
                  }}
                  className="flex min-h-[56px] w-full items-center justify-between gap-4 text-left text-[0.9375rem] font-medium text-[var(--color-ink)]"
                >
                  <span>
                    {selected.origin === 'outreach' ? 'Why they wrote first' : 'Why they said this'}
                  </span>
                  <ChevronRight
                    className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
