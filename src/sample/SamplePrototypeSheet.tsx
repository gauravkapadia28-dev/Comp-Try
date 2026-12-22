import { useEffect, useState } from 'react';
import { BottomSheet } from '../components/BottomSheet';
import { BUILD_ID } from '../constants/build';
import { getProviderName } from '../constants/providers';
import { formatTimeLabel } from '../constants/schedule';
import { clockOf, dateOf, formatDate } from './clock';
import { SAMPLE_NINE, SAMPLE_THURSDAY_EVENING } from './data';
import type { SampleState } from './types';

interface SamplePrototypeSheetProps {
  open: boolean;
  state: SampleState;
  onClose: () => void;
  onPrepare: () => void;
  onAdvance: (to: string) => void;
  onReplay: () => void;
  onReset: () => void;
  onLeave: () => void;
}

const ACTION_CLASS =
  'flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-4 py-2 text-center text-sm font-semibold text-[var(--color-accent)] transition-colors hover:bg-[var(--color-surface-subtle)] disabled:text-[var(--color-ink-muted)] disabled:opacity-60';

export function SamplePrototypeSheet({
  open,
  state,
  onClose,
  onPrepare,
  onAdvance,
  onReplay,
  onReset,
  onLeave,
}: SamplePrototypeSheetProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  useEffect(() => {
    if (!open) setConfirmingReset(false);
  }, [open]);

  const facts: Array<[string, string]> = [
    ['Sample clock', `${formatDate(dateOf(state.now))}, ${formatTimeLabel(clockOf(state.now))}`],
    ['Chat', getProviderName(state.providers.chat) ?? 'Not connected'],
    ['Texting first', state.textsFirst ? 'On' : 'Off'],
    ['Background work', state.backgroundWork ? 'On' : 'Off'],
    [
      'Quiet hours',
      state.quietFrom && state.quietUntil
        ? `${formatTimeLabel(state.quietFrom)} to ${formatTimeLabel(state.quietUntil)}`
        : 'None',
    ],
    ['Build ID', BUILD_ID],
  ];
  const nineHasPassed = state.now >= SAMPLE_NINE;

  return (
    <BottomSheet open={open} title="Conversation sample" onClose={onClose}>
      <p className="mb-5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
        Kept apart from your own session, which stays exactly as you left it. Time moves only when
        you move it here. Nothing is sent, and no alert is ever scheduled on this phone.
      </p>

      <dl className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
        {facts.map(([term, value]) => (
          <div key={term} className="flex items-baseline justify-between gap-4 py-3 text-sm">
            <dt className="shrink-0 text-[var(--color-ink-muted)]">{term}</dt>
            <dd className="min-w-0 text-right break-words text-[var(--color-ink)] tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <section className="mt-6 space-y-2.5" aria-label="Time away">
        <h3 className="text-sm font-semibold text-[var(--color-ink)]">Time away</h3>
        <button type="button" onClick={onPrepare} className={ACTION_CLASS}>
          Prepare what’s due
        </button>
        <button
          type="button"
          disabled={nineHasPassed}
          onClick={() => onAdvance(SAMPLE_NINE)}
          className={ACTION_CLASS}
        >
          Advance to 9 pm
        </button>
        <button
          type="button"
          disabled={!nineHasPassed}
          onClick={onReplay}
          className={ACTION_CLASS}
        >
          Replay 9 pm
        </button>
        <button
          type="button"
          disabled={state.now >= SAMPLE_THURSDAY_EVENING}
          onClick={() => onAdvance(SAMPLE_THURSDAY_EVENING)}
          className={ACTION_CLASS}
        >
          Advance to Thursday, 7:30 pm
        </button>

        {state.lastRun && (
          <div
            role="status"
            className="space-y-2 rounded-2xl bg-[var(--color-surface-subtle)] p-4 text-[0.8125rem] leading-relaxed text-[var(--color-ink)]"
          >
            <p className="font-semibold">
              {state.lastRun.title}. {state.lastRun.summary}
            </p>
            <ul className="space-y-1.5">
              {state.lastRun.rows.map((row) => (
                <li key={row.planId}>
                  <span className="text-[var(--color-ink-muted)]">{row.label}</span>
                  <br />
                  {row.outcome}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section
        className="mt-6 space-y-2.5 border-t border-[var(--color-hairline)] pt-5"
        aria-label="Leave or reset"
      >
        <button
          type="button"
          onClick={onLeave}
          className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--color-accent)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)]"
        >
          Leave sample
        </button>
        {!confirmingReset ? (
          <button
            type="button"
            onClick={() => setConfirmingReset(true)}
            className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[#E6CACA] bg-[var(--color-danger-soft)] px-4 text-sm font-semibold text-[var(--color-danger)]"
          >
            Reset sample
          </button>
        ) : (
          <div className="space-y-3 rounded-2xl border border-[#E6CACA] bg-[var(--color-danger-soft)] p-4">
            <p className="text-sm font-medium text-[var(--color-danger)]">
              Return to Wednesday at 8:55 pm? This clears the sample’s sent messages, connection,
              clock and prepared texts. Your own session isn’t touched.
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
                onClick={onReset}
                className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-[var(--color-danger)] px-4 text-sm font-semibold text-white"
              >
                Reset
              </button>
            </div>
          </div>
        )}
      </section>
    </BottomSheet>
  );
}
