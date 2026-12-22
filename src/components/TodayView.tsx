import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  CHAT_CURRENT_DAY,
  SAMPLE_WEEK_DAYS,
  SAMPLE_WEEK_LABEL,
  formatShiftTodayDetail,
  type WeekdayIndex,
} from '../constants/schedule';
import type { AcceptedProfile } from '../types/companion';
import { getActivityDisplayTitle, getShiftDisplayTitle } from '../utils/companionLogic';

interface TodayViewProps {
  profile: AcceptedProfile;
  browsedDayIndex: WeekdayIndex;
  hasPendingShiftDraft: boolean;
  onChangeDay: (dayIndex: WeekdayIndex) => void;
  onBack: () => void;
  onOpenShift: (shiftId: string) => void;
  onOpenRoutines: () => void;
  onOpenPrototype: () => void;
}

export function TodayView({
  profile,
  browsedDayIndex,
  hasPendingShiftDraft,
  onChangeDay,
  onBack,
  onOpenShift,
  onOpenRoutines,
  onOpenPrototype,
}: TodayViewProps) {
  const currentDay = SAMPLE_WEEK_DAYS[browsedDayIndex];
  const isFirstDay = browsedDayIndex === 0;
  const isLastDay = browsedDayIndex === 6;

  // Read strictly from activeProfile so pending edits never leak into Today
  const activeShifts = profile.shifts ?? [];
  const activities = profile.activities ?? [];
  const shiftsForDay = activeShifts.filter((s) => s.dayOfWeek === browsedDayIndex);

  return (
    <div className="pt-safe pb-safe mx-auto flex min-h-[100dvh] w-full max-w-[460px] flex-col">
      <header className="app-header sticky top-0 z-20 flex min-h-[56px] items-center justify-between gap-2 border-b border-[var(--color-hairline)] bg-[var(--color-canvas)]/95 px-2 backdrop-blur-sm">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="inline-flex min-h-[48px] min-w-[48px] items-center gap-0.5 rounded-xl px-2 text-sm font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-subtle)]"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          <span>Back</span>
        </button>

        <h1 className="app-header-title text-base font-semibold tracking-tight text-[var(--color-ink)]">
          Today
        </h1>

        <span className="w-[48px]" aria-hidden="true" />
      </header>

      <main className="flex flex-1 flex-col gap-6 px-5 pt-6 pb-10">
        {/* Sample week metadata (clean unboxed text) */}
        <div className="space-y-1">
          <p className="text-xs font-medium text-[var(--color-ink-muted)] tabular-nums">
            {SAMPLE_WEEK_LABEL}
          </p>
          <p className="text-xs text-[var(--color-ink-muted)]">
            Chat stays on {CHAT_CURRENT_DAY.displayDate}
            {browsedDayIndex !== CHAT_CURRENT_DAY.index
              ? ` · browsing ${currentDay.weekday} only`
              : ''}
          </p>
        </div>

        {/* Previous / Next day arrows beside the date */}
        <section
          aria-label="Browse day in sample week"
          className="flex items-center justify-between gap-2 border-y border-[var(--color-hairline)] py-2"
        >
          <button
            type="button"
            disabled={isFirstDay}
            onClick={() => onChangeDay((browsedDayIndex - 1) as WeekdayIndex)}
            aria-label={
              isFirstDay
                ? 'Previous day (start of sample week)'
                : `Previous day: ${SAMPLE_WEEK_DAYS[browsedDayIndex - 1].displayDate}`
            }
            className="inline-flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-xl text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-subtle)] disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="min-w-0 text-center">
            <p
              className="truncate text-xl font-normal tracking-tight text-[var(--color-ink)] tabular-nums"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {currentDay.displayDate}
            </p>
            <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
              {browsedDayIndex === CHAT_CURRENT_DAY.index
                ? 'Current Chat day · 2027'
                : '2027'}
            </p>
          </div>

          <button
            type="button"
            disabled={isLastDay}
            onClick={() => onChangeDay((browsedDayIndex + 1) as WeekdayIndex)}
            aria-label={
              isLastDay
                ? 'Next day (end of sample week)'
                : `Next day: ${SAMPLE_WEEK_DAYS[browsedDayIndex + 1].displayDate}`
            }
            className="inline-flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-xl text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-subtle)] disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </section>

        {hasPendingShiftDraft && (
          <div className="space-y-1.5 rounded-2xl border border-[#E9D7B8] bg-[#FCF7ED] p-3.5">
            <p className="text-xs leading-relaxed text-[var(--color-caution)]">
              You have an unfinished shift edit. Today still shows saved hours until you
              save it.
            </p>
            <button
              type="button"
              onClick={onOpenRoutines}
              className="inline-flex min-h-[48px] items-center text-xs font-semibold text-[var(--color-caution)] underline underline-offset-4"
            >
              Resume shift edit in Routines
            </button>
          </div>
        )}

        {/* Active shifts for browsed day */}
        {shiftsForDay.length > 0 ? (
          <section className="space-y-2" aria-labelledby="today-shifts-heading">
            <h2
              id="today-shifts-heading"
              className="text-sm font-semibold text-[var(--color-ink)]"
            >
              Scheduled on {currentDay.weekday}
            </h2>
            <div className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
              {shiftsForDay.map((shift) => {
                const title = getShiftDisplayTitle(shift, activities);
                const linkedActivity = shift.activityId
                  ? activities.find((a) => a.id === shift.activityId)
                  : null;
                const linkedName = linkedActivity
                  ? getActivityDisplayTitle(linkedActivity)
                  : null;
                const timeDetail = formatShiftTodayDetail(shift);

                return (
                  <button
                    key={shift.id}
                    type="button"
                    onClick={() => onOpenShift(shift.id)}
                    className="flex min-h-[68px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[0.9375rem] font-medium text-[var(--color-ink)]">
                        {title}
                      </span>
                      <span className="mt-0.5 block text-[0.8125rem] text-[var(--color-ink-muted)] tabular-nums">
                        {timeDetail}
                        {linkedName && linkedName !== title ? ` · ${linkedName}` : ''}
                      </span>
                      {shift.note.trim() && (
                        <span className="mt-0.5 block truncate text-xs text-[var(--color-ink-muted)]">
                          {shift.note.trim()}
                        </span>
                      )}
                    </span>
                    <ChevronRight
                      className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </section>
        ) : (
          <section className="space-y-2 py-4">
            <p className="text-[0.9375rem] font-medium text-[var(--color-ink)]">
              Nothing scheduled on {currentDay.weekday}.
            </p>
            <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
              Other commitments or plans aren’t recorded here.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenRoutines}
                className="inline-flex min-h-[48px] items-center rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-4 text-sm font-medium text-[var(--color-accent)] transition-colors hover:bg-[var(--color-surface-subtle)]"
              >
                Open Routines
              </button>
            </div>
          </section>
        )}

        <footer className="mt-auto flex items-center justify-between gap-4 pt-2">
          <span className="text-xs text-[var(--color-ink-muted)]">
            Showing saved hours only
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
