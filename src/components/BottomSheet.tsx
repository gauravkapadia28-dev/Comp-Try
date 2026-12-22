import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useBackLayer } from '../utils/backLayers';

interface BottomSheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  closeLabel?: string;
}

export function BottomSheet({
  open,
  title,
  onClose,
  children,
  closeLabel = 'Close',
}: BottomSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useBackLayer(open, onClose);

  // Runs once per opening. Depending on onClose here would move focus out of the field
  // being typed in every time the parent re-renders.
  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const timer = window.setTimeout(() => {
      panelRef.current?.focus();
    }, 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="sheet-backdrop fixed inset-0 bg-[#161B1A]/40 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        className="sheet-surface relative z-10 max-h-[88dvh] w-full max-w-[460px] overflow-y-auto rounded-t-3xl bg-[var(--color-surface)] px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-[var(--color-ink)] shadow-xl outline-none sm:rounded-3xl"
      >
        <div className="sticky top-0 z-10 -mx-5 mb-3 border-b border-[var(--color-hairline)]/70 bg-[var(--color-surface)] px-5 pt-3 pb-2.5 sm:pt-4">
          <div
            aria-hidden="true"
            className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[var(--color-hairline)] sm:hidden"
          />
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-[var(--color-ink)]">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
