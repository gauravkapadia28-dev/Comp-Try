import { useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { CharacterDraft, ProviderAssignments } from '../types/companion';
import {
  getFirstVisitPrimaryLabel,
  getProviderSummaryText,
  isBlankDraft,
} from '../utils/companionLogic';
import { BottomSheet } from './BottomSheet';

type DeferredEntry = 'import' | 'restore';

interface FirstVisitViewProps {
  draft: CharacterDraft | null;
  providerAssignments: ProviderAssignments;
  isCorrupted: boolean;
  corruptedReason: string | null;
  onStartOrContinue: () => void;
  onSkip: () => void;
  onOpenConnectKeys: () => void;
  onRetryLoad: () => void;
  onConfirmStartOver: () => void;
  onOpenPrototype: () => void;
  activeSheet: 'none' | 'scope' | 'confirm-start-over';
  onSetActiveSheet: (sheet: 'none' | 'scope' | 'confirm-start-over') => void;
}

const DEFERRED_COPY: Record<
  DeferredEntry,
  { title: string; subtitle: string; body: string }
> = {
  import: {
    title: 'Import a character',
    subtitle: 'Character details only',
    body: 'Character import is kept as an entry point only in this prototype. File uploads are disabled here, and nothing on this phone has been changed.',
  },
  restore: {
    title: 'Restore a backup',
    subtitle: 'Character and conversations',
    body: 'Backup restore is kept as an entry point only in this prototype. File uploads are disabled here, and nothing on this phone has been changed.',
  },
};

export function FirstVisitView({
  draft,
  providerAssignments,
  isCorrupted,
  corruptedReason,
  onStartOrContinue,
  onSkip,
  onOpenConnectKeys,
  onRetryLoad,
  onConfirmStartOver,
  onOpenPrototype,
  activeSheet,
  onSetActiveSheet,
}: FirstVisitViewProps) {
  const [selectedDeferred, setSelectedDeferred] = useState<DeferredEntry | null>(null);
  const [skipAfterConfirm, setSkipAfterConfirm] = useState(false);

  const keysRef = useRef<HTMLButtonElement>(null);
  const importRef = useRef<HTMLButtonElement>(null);
  const restoreRef = useRef<HTMLButtonElement>(null);

  const hasDraft = !isCorrupted && draft !== null && !isBlankDraft(draft);
  const primaryLabel = getFirstVisitPrimaryLabel(hasDraft ? draft : null);

  const openDeferred = (entry: DeferredEntry) => {
    setSelectedDeferred(entry);
    onSetActiveSheet('scope');
  };

  const closeScopeSheet = () => {
    const entry = selectedDeferred;
    onSetActiveSheet('none');
    window.setTimeout(() => {
      if (entry === 'import') importRef.current?.focus();
      if (entry === 'restore') restoreRef.current?.focus();
    }, 0);
  };

  const handleSkipClick = () => {
    if (isCorrupted) {
      setSkipAfterConfirm(true);
      onSetActiveSheet('confirm-start-over');
      return;
    }
    onSkip();
  };

  const handleStartOverClick = () => {
    setSkipAfterConfirm(false);
    onSetActiveSheet('confirm-start-over');
  };

  return (
    <div className="pt-safe pb-safe mx-auto flex min-h-[100dvh] w-full max-w-[460px] flex-col px-5">
      <header className="flex min-h-[56px] items-center justify-between gap-4 py-2">
        <span
          className="text-xl font-semibold tracking-tight text-[var(--color-ink)] whitespace-nowrap"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Companion
        </span>
        <button
          type="button"
          onClick={handleSkipClick}
          aria-label={
            hasDraft
              ? 'Skip connection and continue setup'
              : 'Skip connection and start creating'
          }
          className="inline-flex min-h-[48px] min-w-[48px] items-center justify-end px-1 text-sm font-medium text-[var(--color-ink-muted)] transition-colors hover:text-[var(--color-ink)] whitespace-nowrap"
        >
          Skip
        </button>
      </header>

      <main className="flex flex-1 flex-col justify-center py-8">
        {isCorrupted ? (
          <section className="space-y-6" aria-live="polite">
            <div className="space-y-3">
              <h1
                className="text-[clamp(1.85rem,7vw,2.25rem)] leading-[1.16] font-normal tracking-tight text-[var(--color-ink)]"
                style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
              >
                Saved work couldn&rsquo;t be read
              </h1>
              <p className="text-base leading-relaxed text-[var(--color-ink-muted)]">
                {corruptedReason || 'Your saved data is still on this phone.'} Try
                reading it again first. Starting over will permanently discard what was
                saved here.
              </p>
            </div>
            <div className="space-y-3">
              <button
                type="button"
                onClick={onRetryLoad}
                className="flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-[var(--color-accent)] px-6 text-base font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)]"
              >
                Try again
              </button>
              <button
                type="button"
                onClick={handleStartOverClick}
                className="flex min-h-[48px] w-full items-center justify-center rounded-2xl border border-[#E6CACA] bg-[var(--color-danger-soft)] px-6 text-sm font-semibold text-[var(--color-danger)] transition-colors hover:bg-[#F5DADA]"
              >
                Start over
              </button>
            </div>
          </section>
        ) : (
          <section className="space-y-8">
            <div className="space-y-4">
              <h1
                className="text-[clamp(2rem,7.8vw,2.45rem)] leading-[1.14] font-normal tracking-tight text-[var(--color-ink)]"
                style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
              >
                Text with someone who has a life of their own.
              </h1>
              <p className="max-w-[38ch] text-[0.9688rem] leading-[1.6] text-[var(--color-ink-muted)]">
                Start with just a name. Add details on this phone and connect when you
                want a reply or help writing.
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={onStartOrContinue}
                className="flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-[var(--color-accent)] px-6 text-base font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)] active:scale-[0.99]"
              >
                {primaryLabel}
              </button>
              {hasDraft && (
                <button
                  type="button"
                  onClick={handleStartOverClick}
                  className="flex min-h-[48px] w-full items-center justify-center rounded-2xl px-4 text-sm font-medium text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)]"
                >
                  Start over
                </button>
              )}
            </div>

            <nav
              aria-label="Other starting options"
              className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]"
            >
              <button
                ref={keysRef}
                type="button"
                onClick={onOpenConnectKeys}
                className="flex min-h-[64px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
              >
                <span className="min-w-0">
                  <span className="block text-[0.9375rem] font-medium text-[var(--color-ink)]">
                    Connect API keys
                  </span>
                  <span className="mt-0.5 block text-[0.8125rem] text-[var(--color-ink-muted)]">
                    {getProviderSummaryText(providerAssignments)}
                  </span>
                </span>
                <ChevronRight
                  className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
                  aria-hidden="true"
                />
              </button>

              <button
                ref={importRef}
                type="button"
                onClick={() => openDeferred('import')}
                className="flex min-h-[64px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
              >
                <span className="min-w-0">
                  <span className="block text-[0.9375rem] font-medium text-[var(--color-ink)]">
                    Import a character
                  </span>
                  <span className="mt-0.5 block text-[0.8125rem] text-[var(--color-ink-muted)]">
                    Character details only
                  </span>
                </span>
                <ChevronRight
                  className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
                  aria-hidden="true"
                />
              </button>

              <button
                ref={restoreRef}
                type="button"
                onClick={() => openDeferred('restore')}
                className="flex min-h-[64px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
              >
                <span className="min-w-0">
                  <span className="block text-[0.9375rem] font-medium text-[var(--color-ink)]">
                    Restore a backup
                  </span>
                  <span className="mt-0.5 block text-[0.8125rem] text-[var(--color-ink-muted)]">
                    Character and conversations
                  </span>
                </span>
                <ChevronRight
                  className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
                  aria-hidden="true"
                />
              </button>
            </nav>
          </section>
        )}
      </main>

      <footer className="flex items-center justify-between gap-4 py-4">
        <span className="text-xs text-[var(--color-ink-muted)]">
          Stored locally on this phone
        </span>
        <button
          type="button"
          onClick={onOpenPrototype}
          className="inline-flex min-h-[48px] items-center px-2 text-xs font-medium text-[var(--color-ink-muted)] underline decoration-[var(--color-hairline)] underline-offset-4 transition-colors hover:text-[var(--color-ink)] hover:decoration-[var(--color-ink-muted)]"
        >
          Prototype
        </button>
      </footer>

      <BottomSheet
        open={activeSheet === 'scope' && selectedDeferred !== null}
        title={selectedDeferred ? DEFERRED_COPY[selectedDeferred].title : ''}
        onClose={closeScopeSheet}
      >
        {selectedDeferred && (
          <div className="space-y-5">
            <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
              {DEFERRED_COPY[selectedDeferred].body}
            </p>
            <button
              type="button"
              onClick={closeScopeSheet}
              className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--color-accent)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)]"
            >
              Return to First visit
            </button>
          </div>
        )}
      </BottomSheet>

      <BottomSheet
        open={activeSheet === 'confirm-start-over'}
        title="Start over?"
        onClose={() => onSetActiveSheet('none')}
      >
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
            {isCorrupted
              ? 'This will remove the unreadable saved data on this phone so you can start fresh. This cannot be undone.'
              : 'This will discard your saved draft on this phone so you can start fresh. This cannot be undone.'}
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => onSetActiveSheet('none')}
              className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-4 text-sm font-medium text-[var(--color-ink)]"
            >
              Keep draft
            </button>
            <button
              type="button"
              onClick={() => {
                const goNext = skipAfterConfirm;
                setSkipAfterConfirm(false);
                onConfirmStartOver();
                if (goNext) {
                  onSkip();
                }
              }}
              className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-[var(--color-danger)] px-4 text-sm font-semibold text-white"
            >
              Discard and start over
            </button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
