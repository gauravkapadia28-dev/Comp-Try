import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ProviderAssignments } from '../types/companion';
import { getProviderSummaryText } from '../utils/companionLogic';
import { BottomSheet } from './BottomSheet';

type SettingsScopeKey = 'chat' | 'outreach' | 'search-pictures' | 'data';

interface SettingsViewProps {
  assignments: ProviderAssignments;
  onBack: () => void;
  onOpenConnectKeys: () => void;
  onOpenPrototype: () => void;
}

const SCOPE_COPY: Record<SettingsScopeKey, { title: string; body: string }> = {
  chat: {
    title: 'Chat',
    body: 'Read receipts, pacing, typing indicators and reply context checks aren’t part of this prototype. Nothing here sends messages automatically.',
  },
  outreach: {
    title: 'Messages they start',
    body: 'Off. Permission to text first, quiet hours, daily limits and background work all stay Off and are never turned on by assigning a provider. To try them, open the Conversation sample under Prototype.',
  },
  'search-pictures': {
    title: 'Looking things up and Pictures',
    body: 'Off. Web search and portrait generation are not enabled in this local prototype and never turn on automatically.',
  },
  data: {
    title: 'Your data',
    body: 'All drafts, saved profiles, sample assignments and messages live only in this browser’s local storage. Backup, restore and import remain entry points only in this prototype.',
  },
};

export function SettingsView({
  assignments,
  onBack,
  onOpenConnectKeys,
  onOpenPrototype,
}: SettingsViewProps) {
  const [openScope, setOpenScope] = useState<SettingsScopeKey | null>(null);
  const chatRef = useRef<HTMLButtonElement>(null);
  const outreachRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLButtonElement>(null);
  const dataRef = useRef<HTMLButtonElement>(null);

  const closeScope = () => {
    const key = openScope;
    setOpenScope(null);
    window.setTimeout(() => {
      if (key === 'chat') chatRef.current?.focus();
      if (key === 'outreach') outreachRef.current?.focus();
      if (key === 'search-pictures') searchRef.current?.focus();
      if (key === 'data') dataRef.current?.focus();
    }, 0);
  };

  return (
    <div className="pt-safe pb-safe mx-auto flex min-h-[100dvh] w-full max-w-[460px] flex-col">
      <header className="app-header sticky top-0 z-20 flex min-h-[56px] items-center justify-between gap-2 border-b border-[var(--color-hairline)] bg-[var(--color-canvas)]/95 px-2 backdrop-blur-sm">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Chat"
          className="inline-flex min-h-[48px] min-w-[48px] items-center gap-0.5 rounded-xl px-2 text-sm font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-subtle)]"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          <span>Chat</span>
        </button>

        <h1 className="app-header-title text-base font-semibold tracking-tight text-[var(--color-ink)]">
          Settings
        </h1>

        <span className="w-[48px]" aria-hidden="true" />
      </header>

      <main className="flex flex-1 flex-col gap-6 px-5 pt-6 pb-10">
        <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
          Change what the app may do here. To change details about your companion, tap
          their name or picture in Chat.
        </p>

        <nav
          aria-label="App settings"
          className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]"
        >
          <button
            type="button"
            onClick={onOpenConnectKeys}
            className="flex min-h-[68px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
          >
            <span className="min-w-0">
              <span className="block text-[0.9375rem] font-medium text-[var(--color-ink)]">
                Models and spending · Keys
              </span>
              <span className="mt-0.5 block truncate text-[0.8125rem] text-[var(--color-ink-muted)]">
                {getProviderSummaryText(assignments)}
              </span>
            </span>
            <ChevronRight
              className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
              aria-hidden="true"
            />
          </button>

          <button
            ref={chatRef}
            type="button"
            onClick={() => setOpenScope('chat')}
            className="flex min-h-[64px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
          >
            <span className="min-w-0">
              <span className="block text-[0.9375rem] font-medium text-[var(--color-ink)]">
                Chat
              </span>
              <span className="mt-0.5 block truncate text-[0.8125rem] text-[var(--color-ink-muted)]">
                Read receipts, pacing and typing
              </span>
            </span>
            <ChevronRight
              className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
              aria-hidden="true"
            />
          </button>

          <button
            ref={outreachRef}
            type="button"
            onClick={() => setOpenScope('outreach')}
            className="flex min-h-[64px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
          >
            <span className="min-w-0">
              <span className="block text-[0.9375rem] font-medium text-[var(--color-ink)]">
                Messages they start
              </span>
              <span className="mt-0.5 block truncate text-[0.8125rem] text-[var(--color-ink-muted)]">
                Off · Background work Off
              </span>
            </span>
            <ChevronRight
              className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
              aria-hidden="true"
            />
          </button>

          <button
            ref={searchRef}
            type="button"
            onClick={() => setOpenScope('search-pictures')}
            className="flex min-h-[64px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
          >
            <span className="min-w-0">
              <span className="block text-[0.9375rem] font-medium text-[var(--color-ink)]">
                Looking things up / Pictures
              </span>
              <span className="mt-0.5 block truncate text-[0.8125rem] text-[var(--color-ink-muted)]">
                Off
              </span>
            </span>
            <ChevronRight
              className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
              aria-hidden="true"
            />
          </button>

          <button
            ref={dataRef}
            type="button"
            onClick={() => setOpenScope('data')}
            className="flex min-h-[64px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
          >
            <span className="min-w-0">
              <span className="block text-[0.9375rem] font-medium text-[var(--color-ink)]">
                Your data
              </span>
              <span className="mt-0.5 block truncate text-[0.8125rem] text-[var(--color-ink-muted)]">
                Stored locally on this phone
              </span>
            </span>
            <ChevronRight
              className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={onOpenPrototype}
            className="flex min-h-[64px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
          >
            <span className="min-w-0">
              <span className="block text-[0.9375rem] font-medium text-[var(--color-ink)]">
                Developer
              </span>
              <span className="mt-0.5 block truncate text-[0.8125rem] text-[var(--color-ink-muted)]">
                Prototype review controls
              </span>
            </span>
            <ChevronRight
              className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
              aria-hidden="true"
            />
          </button>
        </nav>
      </main>

      <BottomSheet
        open={openScope !== null}
        title={openScope ? SCOPE_COPY[openScope].title : ''}
        onClose={closeScope}
      >
        {openScope && (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
              {SCOPE_COPY[openScope].body}
            </p>
            <button
              type="button"
              onClick={closeScope}
              className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--color-accent)] px-5 text-sm font-semibold text-white"
            >
              Return to Settings
            </button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
