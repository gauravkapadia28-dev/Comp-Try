import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface SampleScreenProps {
  title: string;
  onBack: () => void;
  onOpenPrototype?: () => void;
  children: ReactNode;
}

export function SampleHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header className="sticky top-0 z-20 app-header flex min-h-[56px] shrink-0 items-center justify-between gap-2 border-b border-[var(--color-hairline)] bg-[var(--color-canvas)]/95 px-2 backdrop-blur-sm">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[48px] min-w-[64px] items-center gap-0.5 rounded-xl px-2 text-sm font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-subtle)]"
      >
        <ChevronLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span>Back</span>
      </button>
      <h1
        id="sample-heading"
        tabIndex={-1}
        className="app-header-title text-base font-semibold tracking-tight text-[var(--color-ink)] outline-none focus-visible:outline-none"
      >
        {title}
      </h1>
      <span className="w-[64px]" aria-hidden="true" />
    </header>
  );
}

export function SampleScreen({ title, onBack, onOpenPrototype, children }: SampleScreenProps) {
  return (
    <div className="pt-safe pb-safe mx-auto flex min-h-[100dvh] w-full max-w-[460px] flex-col">
      <SampleHeader title={title} onBack={onBack} />
      <main className="flex flex-1 flex-col gap-7 px-5 pt-6 pb-10">
        {children}
        {onOpenPrototype && (
          <footer className="mt-auto flex items-center justify-between gap-4 pt-2">
            <span className="text-xs text-[var(--color-ink-muted)]">Conversation sample</span>
            <button
              type="button"
              onClick={onOpenPrototype}
              className="inline-flex min-h-[48px] items-center px-2 text-xs font-medium text-[var(--color-ink-muted)] underline decoration-[var(--color-hairline)] underline-offset-4 transition-colors hover:text-[var(--color-ink)]"
            >
              Prototype
            </button>
          </footer>
        )}
      </main>
    </div>
  );
}

export function SampleSection({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2" aria-label={title}>
      <h2 className="text-sm font-semibold text-[var(--color-ink)]">{title}</h2>
      {intro && (
        <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">{intro}</p>
      )}
      <div className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
        {children}
      </div>
    </section>
  );
}

export function SampleRow({
  title,
  detail,
  focusKey,
  onClick,
}: {
  title: string;
  detail?: string;
  focusKey: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-focus-key={focusKey}
      onClick={onClick}
      className="flex min-h-[64px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
    >
      <span className="min-w-0">
        <span className="block text-[0.9375rem] leading-snug font-medium text-[var(--color-ink)]">
          {title}
        </span>
        {detail && (
          <span className="mt-0.5 block text-[0.8125rem] leading-relaxed text-[var(--color-ink-muted)] tabular-nums">
            {detail}
          </span>
        )}
      </span>
      <ChevronRight
        className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
        aria-hidden="true"
      />
    </button>
  );
}

export function SampleSwitch({
  label,
  detail,
  checked,
  onChange,
}: {
  label: string;
  detail: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-[64px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
    >
      <span className="min-w-0">
        <span className="block text-[0.9375rem] font-medium text-[var(--color-ink)]">{label}</span>
        <span className="mt-0.5 block text-[0.8125rem] leading-relaxed text-[var(--color-ink-muted)]">
          {detail}
        </span>
      </span>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-[var(--color-accent)]' : 'bg-[#8E9A96]'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </span>
    </button>
  );
}

export const SAMPLE_INPUT_CLASS =
  'min-h-[48px] w-full min-w-0 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3 text-base text-[var(--color-ink)] tabular-nums focus:border-[var(--color-accent)]';

export const SAMPLE_LINK_CLASS =
  'inline-flex min-h-[44px] items-center text-left text-[0.8125rem] font-semibold text-[var(--color-accent)] underline underline-offset-4';

/** An illustrated question card standing in for a photo. No file ever leaves or enters. */
export function SamplePhoto({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 160"
      role="img"
      aria-label="Sample photo of a handwritten card: Tell me about a time you disagreed with your manager"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="240" height="160" fill="#7C8F88" />
      <path d="M0 118 L240 96 L240 160 L0 160 Z" fill="#647870" />
      <g transform="rotate(-4 120 80)">
        <rect x="30" y="26" width="182" height="112" rx="3" fill="#32423E" opacity="0.28" />
        <rect x="26" y="21" width="182" height="112" rx="3" fill="#FBF8EF" />
        <path d="M26 41 H208" stroke="#C9827A" strokeWidth="1.2" />
        <path d="M26 61 H208 M26 81 H208 M26 101 H208 M26 121 H208" stroke="#C5D2D6" />
        <g
          fill="#28323F"
          fontFamily="'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive"
          fontSize="14.5"
        >
          <text x="36" y="57">Tell me about a time</text>
          <text x="36" y="77">you disagreed with</text>
          <text x="36" y="97">your manager.</text>
        </g>
      </g>
    </svg>
  );
}
