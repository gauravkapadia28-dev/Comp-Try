import { Sparkles } from 'lucide-react';

interface FloatingHelperButtonProps {
  visible: boolean;
  isWorking: boolean;
  pendingCount: number;
  onClick: () => void;
}

export function FloatingHelperButton({
  visible,
  isWorking,
  pendingCount,
  onClick,
}: FloatingHelperButtonProps) {
  if (!visible) return null;

  const label = isWorking
    ? 'Working…'
    : pendingCount > 0
      ? `Review (${pendingCount})`
      : 'Helper';

  const ariaLabel = isWorking
    ? 'Open helper (request working)'
    : pendingCount > 0
      ? `Open helper to review ${pendingCount} ${pendingCount === 1 ? 'suggestion' : 'suggestions'}`
      : 'Open helper';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto flex w-full max-w-[460px] justify-end px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        className={`pointer-events-auto inline-flex min-h-[48px] items-center gap-2 rounded-2xl border px-4 text-sm font-semibold shadow-sm transition-colors ${
          pendingCount > 0
            ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)]'
            : isWorking
              ? 'border-[#E9D7B8] bg-[#FCF7ED] text-[var(--color-caution)] hover:bg-[#F7EDD8]'
              : 'border-[var(--color-hairline)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-subtle)]'
        }`}
      >
        <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </button>
    </div>
  );
}
