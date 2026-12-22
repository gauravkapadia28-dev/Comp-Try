import { useEffect, useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import {
  WEEKDAY_OPTIONS,
  formatShiftSummary,
  type WeekdayIndex,
} from '../constants/schedule';
import type {
  CareerActivity,
  HelperCorrectionRecord,
  RoutineShift,
} from '../types/companion';
import { getActivityDisplayTitle, getShiftDisplayTitle } from '../utils/companionLogic';
import { getCorrectionForShift } from '../utils/helperLogic';

interface RoutineShiftsSectionProps {
  shifts: RoutineShift[];
  activities: CareerActivity[];
  corrections?: HelperCorrectionRecord[];
  focusShiftId: string | null;
  onAddShift: () => string;
  onUpdateShift: (
    id: string,
    patch: Partial<
      Pick<RoutineShift, 'activityId' | 'label' | 'dayOfWeek' | 'startTime' | 'endTime' | 'note'>
    >
  ) => void;
  onRemoveShift: (id: string) => void;
}

export function RoutineShiftsSection({
  shifts,
  activities,
  corrections,
  focusShiftId,
  onAddShift,
  onUpdateShift,
  onRemoveShift,
}: RoutineShiftsSectionProps) {
  const [openId, setOpenId] = useState<string | null>(focusShiftId ?? null);

  useEffect(() => {
    if (focusShiftId) {
      setOpenId(focusShiftId);
    }
  }, [focusShiftId]);

  const handleAdd = () => {
    const newId = onAddShift();
    setOpenId(newId);
  };

  return (
    <section className="space-y-2.5" aria-labelledby="routine-shifts-heading">
      <div className="space-y-1">
        <h2
          id="routine-shifts-heading"
          className="text-sm font-semibold text-[var(--color-ink)]"
        >
          Weekly shifts
        </h2>
        <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
          Shared with Career / Student Life, Today and Chat. Leave start time blank if it
          isn’t known.
        </p>
      </div>

      {shifts.length > 0 && (
        <div className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
          {shifts.map((shift) => {
            const isOpen = openId === shift.id;
            const title = getShiftDisplayTitle(shift, activities);
            const summary = formatShiftSummary(shift);
            const correction = getCorrectionForShift(shift.id, corrections);

            return (
              <div key={shift.id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`shift-panel-${shift.id}`}
                  onClick={() => setOpenId(isOpen ? null : shift.id)}
                  className="flex min-h-[64px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[0.9375rem] font-medium text-[var(--color-ink)]">
                      {title}
                    </span>
                    <span className="mt-0.5 block truncate text-[0.8125rem] text-[var(--color-ink-muted)] tabular-nums">
                      {summary}
                    </span>
                    {correction && (
                      <span className="mt-0.5 block truncate text-xs text-[var(--color-caution)]">
                        Corrected · {correction.reason}
                      </span>
                    )}
                  </span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                <div
                  id={`shift-panel-${shift.id}`}
                  className="disclosure-panel"
                  data-open={isOpen ? 'true' : 'false'}
                  aria-hidden={!isOpen}
                >
                  <div className="disclosure-inner">
                    <div className="space-y-4 pb-5 pt-1">
                      {correction && (
                        <div className="space-y-1 rounded-xl border border-[#E9D7B8] bg-[#FCF7ED] p-3">
                          <p className="text-xs font-semibold text-[var(--color-caution)]">
                            Corrected · {correction.reason}
                          </p>
                          <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
                            Original Bio wording: “{correction.originalQuote}”
                          </p>
                        </div>
                      )}
                      <div className="space-y-1.5">
                        <label
                          htmlFor={`shift-label-${shift.id}`}
                          className="block text-xs font-semibold text-[var(--color-ink)]"
                        >
                          Label
                        </label>
                        <input
                          id={`shift-label-${shift.id}`}
                          type="text"
                          tabIndex={isOpen ? 0 : -1}
                          value={shift.label}
                          onChange={(e) =>
                            onUpdateShift(shift.id, { label: e.target.value })
                          }
                          placeholder="e.g. Bookshop shift"
                          className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-[0.9375rem] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 focus:border-[var(--color-accent)] focus:outline-none"
                        />
                      </div>

                      {activities.length > 0 && (
                        <div className="space-y-1.5">
                          <label
                            htmlFor={`shift-activity-${shift.id}`}
                            className="block text-xs font-semibold text-[var(--color-ink)]"
                          >
                            Linked activity
                          </label>
                          <select
                            id={`shift-activity-${shift.id}`}
                            tabIndex={isOpen ? 0 : -1}
                            value={shift.activityId ?? ''}
                            onChange={(e) =>
                              onUpdateShift(shift.id, {
                                activityId: e.target.value || null,
                              })
                            }
                            className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-[0.9375rem] text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                          >
                            <option value="">Standalone routine</option>
                            {activities.map((a) => (
                              <option key={a.id} value={a.id}>
                                {getActivityDisplayTitle(a)}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label
                          htmlFor={`shift-day-${shift.id}`}
                          className="block text-xs font-semibold text-[var(--color-ink)]"
                        >
                          Day of week
                        </label>
                        <select
                          id={`shift-day-${shift.id}`}
                          tabIndex={isOpen ? 0 : -1}
                          value={shift.dayOfWeek === null ? '' : String(shift.dayOfWeek)}
                          onChange={(e) => {
                            const raw = e.target.value;
                            onUpdateShift(shift.id, {
                              dayOfWeek: raw === '' ? null : (Number(raw) as WeekdayIndex),
                            });
                          }}
                          className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-[0.9375rem] text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                        >
                          <option value="">Day not set</option>
                          {WEEKDAY_OPTIONS.map((opt) => (
                            <option key={opt.index} value={String(opt.index)}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3">
                        <div className="space-y-1.5">
                          <label
                            htmlFor={`shift-start-${shift.id}`}
                            className="block text-xs font-semibold text-[var(--color-ink)]"
                          >
                            Start (optional)
                          </label>
                          <input
                            id={`shift-start-${shift.id}`}
                            type="time"
                            tabIndex={isOpen ? 0 : -1}
                            value={shift.startTime}
                            onChange={(e) =>
                              onUpdateShift(shift.id, { startTime: e.target.value })
                            }
                            className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3 text-[0.9375rem] text-[var(--color-ink)] tabular-nums focus:border-[var(--color-accent)] focus:outline-none"
                          />
                          {shift.startTime && (
                            <button
                              type="button"
                              tabIndex={isOpen ? 0 : -1}
                              onClick={() => onUpdateShift(shift.id, { startTime: '' })}
                              className="inline-flex min-h-[48px] items-center px-1 text-xs font-medium text-[var(--color-ink-muted)] underline underline-offset-4 hover:text-[var(--color-ink)]"
                            >
                              Clear start
                            </button>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor={`shift-end-${shift.id}`}
                            className="block text-xs font-semibold text-[var(--color-ink)]"
                          >
                            End (optional)
                          </label>
                          <input
                            id={`shift-end-${shift.id}`}
                            type="time"
                            tabIndex={isOpen ? 0 : -1}
                            value={shift.endTime}
                            onChange={(e) =>
                              onUpdateShift(shift.id, { endTime: e.target.value })
                            }
                            className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3 text-[0.9375rem] text-[var(--color-ink)] tabular-nums focus:border-[var(--color-accent)] focus:outline-none"
                          />
                          {shift.endTime && (
                            <button
                              type="button"
                              tabIndex={isOpen ? 0 : -1}
                              onClick={() => onUpdateShift(shift.id, { endTime: '' })}
                              className="inline-flex min-h-[48px] items-center px-1 text-xs font-medium text-[var(--color-ink-muted)] underline underline-offset-4 hover:text-[var(--color-ink)]"
                            >
                              Clear end
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor={`shift-note-${shift.id}`}
                          className="block text-xs font-semibold text-[var(--color-ink)]"
                        >
                          Note (optional)
                        </label>
                        <textarea
                          id={`shift-note-${shift.id}`}
                          rows={2}
                          tabIndex={isOpen ? 0 : -1}
                          value={shift.note}
                          onChange={(e) =>
                            onUpdateShift(shift.id, { note: e.target.value })
                          }
                          placeholder="e.g. Phone in pocket, checks on breaks…"
                          className="w-full resize-none rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 py-3 text-[0.9375rem] leading-[1.5] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 focus:border-[var(--color-accent)] focus:outline-none"
                        />
                      </div>

                      <div className="pt-1">
                        <button
                          type="button"
                          tabIndex={isOpen ? 0 : -1}
                          onClick={() => {
                            onRemoveShift(shift.id);
                            setOpenId(null);
                          }}
                          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl px-2 text-xs font-medium text-[var(--color-danger)] transition-colors hover:bg-[var(--color-danger-soft)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                          <span>Remove shift</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={handleAdd}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-4 text-sm font-medium text-[var(--color-accent)] transition-colors hover:bg-[var(--color-surface-subtle)]"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        <span>Add another shift</span>
      </button>
    </section>
  );
}
