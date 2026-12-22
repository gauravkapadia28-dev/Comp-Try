import { useEffect, useRef, useState } from 'react';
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
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [overTyping, setOverTyping] = useState(false);

  // Step aside while the button would sit on the field being typed in, which is most
  // likely with the keyboard open. It returns as soon as there is room.
  useEffect(() => {
    if (!visible) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const field = document.activeElement;
      const button = buttonRef.current?.getBoundingClientRect();
      if (!button || !field?.matches('textarea, input, select')) {
        setOverTyping(false);
        return;
      }
      const box = field.getBoundingClientRect();
      setOverTyping(
        box.right > button.left &&
          box.left < button.right &&
          box.bottom > button.top - 8 &&
          box.top < button.bottom
      );
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    const events = ['focusin', 'focusout', 'input', 'scroll', 'resize'] as const;
    events.forEach((name) => window.addEventListener(name, schedule, { passive: true }));
    schedule();
    return () => {
      events.forEach((name) => window.removeEventListener(name, schedule));
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [visible]);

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
        ref={buttonRef}
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        className={`${
          overTyping ? 'invisible' : ''
        } pointer-events-auto inline-flex min-w-[48px] justify-center min-h-[48px] items-center gap-2 rounded-2xl border px-4 text-sm font-semibold shadow-sm transition-colors ${
          pendingCount > 0
            ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)]'
            : isWorking
              ? 'border-[#E9D7B8] bg-[#FCF7ED] text-[var(--color-caution)] hover:bg-[#F7EDD8]'
              : 'border-[var(--color-hairline)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-subtle)]'
        }`}
      >
        <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
        {/* Zoomed or enlarged text leaves less room, so the idle button is just its icon. */}
        <span className={label === 'Helper' ? '[@media(max-width:21rem)]:hidden' : ''}>
          {label}
        </span>
      </button>
    </div>
  );
}
