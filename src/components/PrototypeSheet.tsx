import { useState } from 'react';
import { Download } from 'lucide-react';
import { ASSET_CACHE_NAME, BUILD_ID } from '../constants/build';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { BottomSheet } from './BottomSheet';

interface PrototypeSheetProps {
  open: boolean;
  onClose: () => void;
  onOpenSample: () => void;
  /** True when unsaved work on screen stopped the sample from opening. */
  sampleBlocked: boolean;
  stateSummary: string;
  failNextSave: boolean;
  onToggleFailNextSave: (next: boolean) => void;
  holdNextHelper: boolean;
  onToggleHoldNextHelper: (next: boolean) => void;
  heldHelperCount: number;
  onReleaseHeldHelper: () => void;
  onConfirmReset: () => void;
  swStatus: string;
}

export function PrototypeSheet({
  open,
  onClose,
  onOpenSample,
  sampleBlocked,
  stateSummary,
  failNextSave,
  onToggleFailNextSave,
  holdNextHelper,
  onToggleHoldNextHelper,
  heldHelperCount,
  onReleaseHeldHelper,
  onConfirmReset,
  swStatus,
}: PrototypeSheetProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const handleClose = () => {
    setConfirmingReset(false);
    setShowIOSGuide(false);
    onClose();
  };

  return (
    <BottomSheet open={open} title="Prototype" onClose={handleClose}>
      <p className="mb-5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
        Review controls for this prototype. Sample data stays on this phone and never
        connects to live models or external services.
      </p>

      <section className="mb-5 space-y-2.5" aria-label="Conversation sample">
        <div>
          <h3 className="text-sm font-semibold text-[var(--color-ink)]">Conversation sample</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-ink-muted)]">
            A separate chat with history, memories and plans. Your own session is saved first and
            waits for you.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSample}
          className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--color-accent)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)]"
        >
          Open Conversation sample
        </button>
        {sampleBlocked && (
          <p role="alert" className="text-xs leading-relaxed text-[var(--color-danger)]">
            Something on this screen isn’t saved yet. Close this, retry the save, then open the
            sample.
          </p>
        )}
      </section>

      <div className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
        <div className="flex items-center justify-between gap-4 py-3.5 text-sm">
          <span className="text-[var(--color-ink-muted)]">Build ID</span>
          <span className="font-mono text-xs text-[var(--color-ink)] tabular-nums">
            {BUILD_ID}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 py-3.5 text-sm">
          <span className="text-[var(--color-ink-muted)]">Saved state</span>
          <span className="text-[var(--color-ink)]">{stateSummary}</span>
        </div>
        <div className="flex items-center justify-between gap-4 py-3.5 text-sm">
          <span className="text-[var(--color-ink-muted)]">Connection</span>
          <span className="text-[var(--color-ink)]">
            {isOnline ? 'Online' : 'Offline'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 py-3.5 text-sm">
          <span className="text-[var(--color-ink-muted)]">Offline cache</span>
          <span className="text-right text-xs text-[var(--color-ink)]">
            {swStatus} · {ASSET_CACHE_NAME}
          </span>
        </div>
      </div>

      <div className="mt-5">
        <button
          type="button"
          role="switch"
          aria-checked={failNextSave}
          onClick={() => onToggleFailNextSave(!failNextSave)}
          className="flex min-h-[56px] w-full items-center justify-between gap-4 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]"
        >
          <span>
            <span className="block text-sm font-semibold text-[var(--color-ink)]">
              Fail next save
            </span>
            <span className="mt-0.5 block text-xs text-[var(--color-ink-muted)]">
              {failNextSave
                ? 'Armed — the very next save attempt will fail once so you can test Retry.'
                : 'Simulate a local save failure on the next change or activation.'}
            </span>
          </span>
          <span
            aria-hidden="true"
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
              failNextSave ? 'bg-[var(--color-danger)]' : 'bg-[#C4CBC8]'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                failNextSave ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </span>
        </button>

        {/* Helper Hold / Release testing controls (Prototype only) */}
        <div className="mt-3 space-y-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={holdNextHelper}
            onClick={() => onToggleHoldNextHelper(!holdNextHelper)}
            className="flex min-h-[56px] w-full items-center justify-between gap-4 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]"
          >
            <span>
              <span className="block text-sm font-semibold text-[var(--color-ink)]">
                Hold next helper result
              </span>
              <span className="mt-0.5 block text-xs text-[var(--color-ink-muted)]">
                {holdNextHelper
                  ? 'Armed — helper and Keepsakes idea requests pause until you tap Release below.'
                  : 'Pause the next Bio helper or Keepsakes idea result so you can keep typing or test Cancel.'}
              </span>
            </span>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                holdNextHelper ? 'bg-[var(--color-accent)]' : 'bg-[#C4CBC8]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  holdNextHelper ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            disabled={heldHelperCount === 0}
            onClick={onReleaseHeldHelper}
            className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-4 text-sm font-semibold text-[var(--color-accent)] transition-colors hover:bg-[var(--color-surface-subtle)] disabled:opacity-40"
          >
            {heldHelperCount > 0
              ? `Release held result (${heldHelperCount})`
              : 'Release held result'}
          </button>
        </div>
      </div>

      {!isInstalled && (isInstallable || isIOS) && (
        <div className="mt-4">
          {isInstallable ? (
            <button
              type="button"
              onClick={async () => {
                await install();
              }}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-4 text-sm font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-subtle)]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Install Companion
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowIOSGuide((v) => !v)}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-4 text-sm font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-subtle)]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Install on iPhone or iPad
            </button>
          )}
          {showIOSGuide && (
            <p className="mt-2 rounded-xl bg-[var(--color-surface-subtle)] p-3 text-xs leading-relaxed text-[var(--color-ink-muted)]">
              In Safari, tap Share and then choose Add to Home Screen. Launch Companion from
              your home screen to test standalone mode.
            </p>
          )}
        </div>
      )}

      <div className="mt-5 border-t border-[var(--color-hairline)] pt-5">
        {!confirmingReset ? (
          <button
            type="button"
            onClick={() => setConfirmingReset(true)}
            className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[#E6CACA] bg-[var(--color-danger-soft)] px-4 text-sm font-semibold text-[var(--color-danger)] transition-colors hover:bg-[#F5DADA]"
          >
            Reset to empty
          </button>
        ) : (
          <div className="space-y-3 rounded-2xl border border-[#E6CACA] bg-[var(--color-danger-soft)] p-4">
            <p className="text-sm font-medium text-[var(--color-danger)]">
              Erase your draft, profile, messages and the Conversation sample?
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-[var(--color-surface)] px-4 text-sm font-medium text-[var(--color-ink)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmingReset(false);
                  onConfirmReset();
                }}
                className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-[var(--color-danger)] px-4 text-sm font-semibold text-white"
              >
                Erase and reset
              </button>
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
