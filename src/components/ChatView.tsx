import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Settings } from 'lucide-react';
import { getProviderName } from '../constants/providers';
import { CHAT_CURRENT_DAY } from '../constants/schedule';
import type {
  AcceptedProfile,
  ChatMessage,
  ProviderAssignments,
} from '../types/companion';
import { SampleAvatar } from './SampleAvatar';

interface ChatViewProps {
  profile: AcceptedProfile;
  messages: ChatMessage[];
  unsentMessage: string;
  providerAssignments: ProviderAssignments;
  connectionNotice: string | null;
  saveError: string | null;
  onUpdateUnsentMessage: (value: string) => void;
  onDismissConnectionNotice: () => void;
  onSendMessage: () => void;
  onRetrySave: () => void;
  onOpenCompanionPage: () => void;
  onOpenSettings: () => void;
  onOpenPrototype: () => void;
}

export function ChatView({
  profile,
  messages,
  unsentMessage,
  providerAssignments,
  connectionNotice,
  saveError,
  onUpdateUnsentMessage,
  onDismissConnectionNotice,
  onSendMessage,
  onRetrySave,
  onOpenCompanionPage,
  onOpenSettings,
  onOpenPrototype,
}: ChatViewProps) {
  const [emptyNotice, setEmptyNotice] = useState<string | null>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const threadRef = useRef<HTMLElement>(null);

  const chatProviderName = getProviderName(providerAssignments.chat);

  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(168, Math.max(48, el.scrollHeight))}px`;
  }, [unsentMessage]);

  useEffect(() => {
    if (threadRef.current) threadRef.current.scrollTop = 0;
  }, [messages.length]);

  const handleSend = () => {
    if (!unsentMessage.trim()) {
      composerRef.current?.focus();
      setEmptyNotice('Write a message first.');
      return;
    }
    setEmptyNotice(null);
    onSendMessage();
  };

  return (
    <div className="pt-safe mx-auto flex h-[100dvh] w-full max-w-[460px] flex-col">
      <header className="flex min-h-[60px] shrink-0 items-center justify-between gap-2 border-b border-[var(--color-hairline)] bg-[var(--color-canvas)]/95 px-3 py-1.5 backdrop-blur-sm">
        <button
          type="button"
          onClick={onOpenCompanionPage}
          aria-label={`Open ${profile.name}’s page`}
          className="flex min-h-[48px] min-w-0 items-center gap-3 rounded-xl pr-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]"
        >
          <SampleAvatar pictureId={profile.pictureId} name={profile.name} size="sm" />
          <span className="min-w-0">
            <h1 className="block truncate text-[0.9688rem] font-semibold tracking-tight text-[var(--color-ink)]">
              {profile.name}
            </h1>
            <span className="block truncate text-xs text-[var(--color-ink-muted)] tabular-nums">
              {CHAT_CURRENT_DAY.displayDate}
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Settings"
          className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)]"
        >
          <Settings className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      {/* Conversation opens once without a greeting */}
      {messages.length === 0 ? (
        <main className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-8 text-center">
          <div className="max-w-[32ch] space-y-2.5">
            <p className="text-[0.9375rem] font-medium text-[var(--color-ink)]">
              You&rsquo;re ready to talk to {profile.name}
            </p>
            <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
              {chatProviderName
                ? `No greeting is sent automatically. Chat is using ${chatProviderName} (sample). Messages you send get a labelled simulated reply.`
                : 'No greeting is sent automatically. Tap Send when you are ready to choose a sample Chat connection.'}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenPrototype}
                className="inline-flex min-h-[48px] items-center px-3 text-xs font-medium text-[var(--color-ink-muted)] underline decoration-[var(--color-hairline)] underline-offset-4 transition-colors hover:text-[var(--color-ink)]"
              >
                Prototype
              </button>
            </div>
          </div>
        </main>
      ) : (
        /* Bottom-anchored: the latest message stays in view when the keyboard opens. */
        <main ref={threadRef} className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto">
          <div className="flex flex-col gap-3 px-4 py-5">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[0.9375rem] leading-[1.5] whitespace-pre-wrap ${
                    isUser
                      ? 'bg-[var(--color-accent)] text-white'
                      : 'border border-[var(--color-hairline)] bg-[var(--color-surface)] text-[var(--color-ink)]'
                  }`}
                >
                  {msg.text}
                </div>
                {!isUser && msg.simulated && (
                  <span className="mt-1 px-1 text-xs text-[var(--color-ink-muted)]">
                    Sample reply{msg.providerLabel ? ` · ${msg.providerLabel}` : ''} ·
                    Simulated locally
                  </span>
                )}
              </div>
            );
          })}
          </div>
        </main>
      )}

      {/* Composer clear of safe area and keyboard */}
      <footer className="shrink-0 border-t border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {saveError && (
          <div
            role="alert"
            className="mb-2.5 flex items-center justify-between gap-3 rounded-xl border border-[#E6CACA] bg-[var(--color-danger-soft)] px-3.5 py-2.5"
          >
            <span className="text-xs font-medium text-[var(--color-danger)]">
              {saveError}
            </span>
            <button
              type="button"
              onClick={onRetrySave}
              className="inline-flex min-h-[40px] shrink-0 items-center rounded-lg bg-[var(--color-danger)] px-3.5 text-xs font-semibold text-white"
            >
              Retry
            </button>
          </div>
        )}

        {(connectionNotice || emptyNotice) && (
          <div
            role="status"
            aria-live="polite"
            className="mb-2.5 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--color-ink-muted)]"
          >
            {emptyNotice || connectionNotice}
          </div>
        )}

        <div className="flex items-end gap-2">
          <label htmlFor="chat-composer" className="sr-only">
            Message {profile.name}
          </label>
          <textarea
            ref={composerRef}
            id="chat-composer"
            rows={1}
            value={unsentMessage}
            onChange={(e) => {
              onUpdateUnsentMessage(e.target.value);
              if (emptyNotice) setEmptyNotice(null);
              if (connectionNotice) onDismissConnectionNotice();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={`Message ${profile.name}…`}
            className="min-h-[48px] min-w-0 flex-1 resize-none rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-4 py-3 text-[0.9688rem] leading-[1.45] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 focus:border-[var(--color-accent)]"
          />
          <button
            type="button"
            onClick={handleSend}
            aria-label="Send message"
            className="inline-flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-2xl bg-[var(--color-accent)] text-white transition-colors hover:bg-[var(--color-accent-hover)] active:scale-[0.97]"
          >
            <ArrowUp className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </footer>
    </div>
  );
}
