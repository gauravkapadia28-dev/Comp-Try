import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft } from 'lucide-react';
import {
  ROLE_SCOPE_COPY,
  SAMPLE_PROVIDERS,
  getProviderName,
  type ProviderId,
  type ProviderRole,
} from '../constants/providers';
import type { ProviderAssignments } from '../types/companion';
import { useBackLayer } from '../utils/backLayers';

interface ConnectKeysViewProps {
  assignments: ProviderAssignments;
  initialRole: ProviderRole | null;
  saveError: string | null;
  onAssignRole: (role: ProviderRole, providerId: ProviderId) => boolean;
  onClearRole: (role: ProviderRole) => boolean;
  onReturn: () => void;
  onOpenPrototype: () => void;
}

export function ConnectKeysView({
  assignments,
  initialRole,
  saveError,
  onAssignRole,
  onClearRole,
  onReturn,
  onOpenPrototype,
}: ConnectKeysViewProps) {
  const [openRole, setOpenRole] = useState<ProviderRole | null>(initialRole);
  const [checking, setChecking] = useState<{
    role: ProviderRole;
    providerId: ProviderId;
  } | null>(null);
  const [savedDuringVisit, setSavedDuringVisit] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const checkTimerRef = useRef<number | null>(null);
  const chatRowRef = useRef<HTMLButtonElement>(null);
  const helpRowRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setOpenRole(initialRole);
  }, [initialRole]);

  useEffect(() => {
    return () => {
      if (checkTimerRef.current !== null) {
        window.clearTimeout(checkTimerRef.current);
      }
    };
  }, []);

  const cancelCheck = () => {
    if (checkTimerRef.current !== null) {
      window.clearTimeout(checkTimerRef.current);
      checkTimerRef.current = null;
    }
    setChecking(null);
    setStatusMessage('Sample check cancelled. Existing assignments were kept.');
  };

  const handleBack = () => {
    // One Back leaves the open choice, cancelling any check still running in it.
    if (checking) cancelCheck();
    if (openRole) {
      const prevRole = openRole;
      setOpenRole(null);
      window.setTimeout(() => {
        if (prevRole === 'chat') chatRowRef.current?.focus();
        if (prevRole === 'help') helpRowRef.current?.focus();
      }, 0);
      return;
    }
    onReturn();
  };

  // System Back closes the open choice first too, exactly like the Back button.
  useBackLayer(openRole !== null, handleBack);

  const handleSkipOrDone = () => {
    if (checking) {
      cancelCheck();
    }
    onReturn();
  };

  const handleUseProvider = (role: ProviderRole, providerId: ProviderId) => {
    if (checking) return;
    setStatusMessage(null);
    setChecking({ role, providerId });
    const providerName = getProviderName(providerId) || providerId;
    const roleLabel = ROLE_SCOPE_COPY[role].title;

    checkTimerRef.current = window.setTimeout(() => {
      checkTimerRef.current = null;
      const ok = onAssignRole(role, providerId);
      setChecking(null);
      if (ok) {
        setSavedDuringVisit(true);
        setStatusMessage(
          `Simulated sample check saved: ${providerName} is now assigned for ${roleLabel}. No other role or permission changed.`
        );
        setOpenRole(null);
        window.setTimeout(() => {
          if (role === 'chat') chatRowRef.current?.focus();
          if (role === 'help') helpRowRef.current?.focus();
        }, 0);
      } else {
        setStatusMessage(
          "Couldn't save the new sample assignment. Your previous assignment is still in use."
        );
      }
    }, 550);
  };

  const handleClear = (role: ProviderRole) => {
    const ok = onClearRole(role);
    if (ok) {
      setStatusMessage(
        `${ROLE_SCOPE_COPY[role].title} cleared. Other roles and saved sample credentials stay separate.`
      );
    }
  };

  return (
    <div className="pt-safe pb-safe mx-auto flex min-h-[100dvh] w-full max-w-[460px] flex-col">
      <header className="app-header sticky top-0 z-20 flex min-h-[56px] items-center justify-between gap-2 border-b border-[var(--color-hairline)] bg-[var(--color-canvas)]/95 px-2 backdrop-blur-sm">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Back"
          className="inline-flex min-h-[48px] min-w-[48px] items-center gap-0.5 rounded-xl px-2 text-sm font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-subtle)]"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          <span>Back</span>
        </button>

        <h1 className="app-header-title text-base font-semibold tracking-tight text-[var(--color-ink)]">
          Connect API keys
        </h1>

        <button
          type="button"
          onClick={handleSkipOrDone}
          aria-label={savedDuringVisit ? 'Done connecting keys' : 'Skip connection setup'}
          className="inline-flex min-h-[48px] min-w-[48px] items-center justify-end rounded-xl px-3 text-sm font-semibold text-[var(--color-accent)] transition-colors hover:bg-[var(--color-surface-subtle)]"
        >
          {savedDuringVisit ? 'Done' : 'Skip'}
        </button>
      </header>

      <main className="flex flex-1 flex-col gap-5 px-5 pt-6 pb-10">
        <div className="space-y-2">
          <p className="text-[0.9688rem] leading-relaxed text-[var(--color-ink)]">
            You can choose either now and change it later.
          </p>
          <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
            Simulated prototype mode: fixed sample credentials only. Do not enter real API
            keys. No external requests are made.
          </p>
        </div>

        {(saveError || statusMessage) && (
          <div
            role={saveError ? 'alert' : 'status'}
            aria-live="polite"
            className={`rounded-2xl border p-3.5 text-xs leading-relaxed font-medium ${
              saveError
                ? 'border-[#E6CACA] bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
                : 'border-[var(--color-hairline)] bg-[var(--color-surface)] text-[var(--color-ink)]'
            }`}
          >
            {saveError || statusMessage}
          </div>
        )}

        <section className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
          {(['chat', 'help'] as ProviderRole[]).map((role) => {
            const copy = ROLE_SCOPE_COPY[role];
            const isOpen = openRole === role;
            const assignedName = getProviderName(assignments[role]);
            const roleRef = role === 'chat' ? chatRowRef : helpRowRef;

            return (
              <div key={role}>
                <button
                  ref={roleRef}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`connect-role-${role}-panel`}
                  onClick={() => {
                    if (checking) return;
                    setOpenRole(isOpen ? null : role);
                  }}
                  className="flex min-h-[72px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
                >
                  <span className="min-w-0">
                    <span className="block text-[0.9688rem] font-semibold text-[var(--color-ink)]">
                      {copy.title}
                    </span>
                    <span className="mt-0.5 block text-[0.8125rem] text-[var(--color-ink-muted)]">
                      {copy.subtitle}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span
                      className={`text-xs font-medium ${
                        assignedName
                          ? 'text-[var(--color-accent)]'
                          : 'text-[var(--color-ink-muted)]'
                      }`}
                    >
                      {assignedName || 'Choose later'}
                    </span>
                    <ChevronDown
                      className={`h-5 w-5 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </span>
                </button>

                <div
                  id={`connect-role-${role}-panel`}
                  className="disclosure-panel"
                  data-open={isOpen ? 'true' : 'false'}
                  aria-hidden={!isOpen}
                >
                  <div className="disclosure-inner">
                    <div className="space-y-4 pb-5 pt-1">
                      <p className="rounded-xl bg-[var(--color-surface-subtle)] p-3 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                        {copy.sharingNote}
                      </p>

                      <div className="space-y-3">
                        {SAMPLE_PROVIDERS.map((provider) => {
                          const isAssignedHere = assignments[role] === provider.id;
                          const isCheckingThis =
                            checking?.role === role &&
                            checking?.providerId === provider.id;
                          const otherRole: ProviderRole = role === 'chat' ? 'help' : 'chat';
                          const usedForOtherRole = assignments[otherRole] === provider.id;

                          return (
                            <div
                              key={provider.id}
                              className="space-y-2.5 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-4"
                            >
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-[0.9375rem] font-semibold text-[var(--color-ink)]">
                                  {provider.name}
                                </span>
                                <span className="font-mono text-xs text-[var(--color-ink-muted)] tabular-nums">
                                  Sample · •••• {provider.sampleLastFour}
                                </span>
                              </div>

                              <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
                                {provider.retentionNote} {provider.costNote}
                                {usedForOtherRole
                                  ? ` Currently used for ${ROLE_SCOPE_COPY[otherRole].title} — roles stay separate.`
                                  : ''}
                              </p>

                              {isCheckingThis ? (
                                <div className="flex items-center justify-between gap-3 pt-1">
                                  <span className="text-xs font-medium text-[var(--color-accent)]">
                                    Checking sample connection…
                                  </span>
                                  <button
                                    type="button"
                                    tabIndex={isOpen ? 0 : -1}
                                    onClick={cancelCheck}
                                    className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[var(--color-hairline)] px-4 text-xs font-semibold text-[var(--color-ink)]"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  tabIndex={isOpen ? 0 : -1}
                                  disabled={Boolean(checking) || isAssignedHere}
                                  aria-label={
                                    isAssignedHere
                                      ? `Using ${provider.name} sample for ${copy.title}`
                                      : `Use ${provider.name} sample for ${copy.title}`
                                  }
                                  onClick={() => handleUseProvider(role, provider.id)}
                                  className={`flex min-h-[48px] w-full items-center justify-center rounded-xl px-4 text-sm font-semibold transition-colors ${
                                    isAssignedHere
                                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                                      : 'bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)] disabled:opacity-50'
                                  }`}
                                >
                                  {isAssignedHere
                                    ? `Using ${provider.name} (sample)`
                                    : `Use ${provider.name} sample`}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {assignments[role] && !checking && (
                        <button
                          type="button"
                          tabIndex={isOpen ? 0 : -1}
                          onClick={() => handleClear(role)}
                          className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[var(--color-hairline)] text-sm font-medium text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)]"
                        >
                          Clear {copy.title} assignment
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </section>

        <div className="pt-1">
          <button
            type="button"
            onClick={checking ? cancelCheck : handleSkipOrDone}
            className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-4 text-sm font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-subtle)]"
          >
            {checking ? 'Cancel check' : savedDuringVisit ? 'Done' : 'Leave for later'}
          </button>
        </div>

        <footer className="mt-auto flex items-center justify-between gap-4 pt-2">
          <span className="text-xs text-[var(--color-ink-muted)]">
            No background permissions changed
          </span>
          <button
            type="button"
            onClick={onOpenPrototype}
            className="inline-flex min-h-[48px] items-center px-2 text-xs font-medium text-[var(--color-ink-muted)] underline decoration-[var(--color-hairline)] underline-offset-4 transition-colors hover:text-[var(--color-ink)]"
          >
            Prototype
          </button>
        </footer>
      </main>
    </div>
  );
}
