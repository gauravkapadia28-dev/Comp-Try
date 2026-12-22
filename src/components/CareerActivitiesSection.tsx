import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { formatShiftSummary } from '../constants/schedule';
import type { CareerActivity, RoutineShift } from '../types/companion';
import { getActivityDisplayTitle } from '../utils/companionLogic';

interface CareerActivitiesSectionProps {
  activities: CareerActivity[];
  shifts: RoutineShift[];
  focusActivityId: string | null;
  onAddActivity: () => string;
  onUpdateActivity: (
    id: string,
    patch: Partial<Pick<CareerActivity, 'title' | 'whatItsLike' | 'whatNext'>>
  ) => void;
  onRemoveActivity: (id: string) => void;
  onOpenHoursForActivity: (activityId: string) => void;
}

export function CareerActivitiesSection({
  activities,
  shifts,
  focusActivityId,
  onAddActivity,
  onUpdateActivity,
  onRemoveActivity,
  onOpenHoursForActivity,
}: CareerActivitiesSectionProps) {
  const [openId, setOpenId] = useState<string | null>(focusActivityId ?? null);

  useEffect(() => {
    if (focusActivityId) {
      setOpenId(focusActivityId);
    }
  }, [focusActivityId]);

  const handleAdd = () => {
    const newId = onAddActivity();
    setOpenId(newId);
  };

  const getHoursSummaryForActivity = (activityId: string): string => {
    const linked = shifts.filter((s) => s.activityId === activityId);
    if (linked.length === 0) return 'No hours added';
    const first = formatShiftSummary(linked[0]);
    if (linked.length === 1) return first;
    return `${first} (+${linked.length - 1})`;
  };

  return (
    <section className="space-y-2.5" aria-labelledby="career-activities-heading">
      <div className="space-y-1">
        <h2
          id="career-activities-heading"
          className="text-sm font-semibold text-[var(--color-ink)]"
        >
          Activities
        </h2>
        <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
          Add study, jobs or projects separately. No need to pick a main occupation.
        </p>
      </div>

      {activities.length > 0 && (
        <div className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
          {activities.map((activity) => {
            const isOpen = openId === activity.id;
            const displayTitle = getActivityDisplayTitle(activity);
            const hoursSummary = getHoursSummaryForActivity(activity.id);

            return (
              <div key={activity.id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`activity-panel-${activity.id}`}
                  onClick={() => setOpenId(isOpen ? null : activity.id)}
                  className="flex min-h-[64px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[0.9375rem] font-medium text-[var(--color-ink)]">
                      {displayTitle}
                    </span>
                    <span className="mt-0.5 block truncate text-[0.8125rem] text-[var(--color-ink-muted)] tabular-nums">
                      {hoursSummary}
                    </span>
                  </span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                <div
                  id={`activity-panel-${activity.id}`}
                  className="disclosure-panel"
                  data-open={isOpen ? 'true' : 'false'}
                  aria-hidden={!isOpen}
                >
                  <div className="disclosure-inner">
                    <div className="space-y-4 pb-5 pt-1">
                      <div className="space-y-1.5">
                        <label
                          htmlFor={`activity-title-${activity.id}`}
                          className="block text-xs font-semibold text-[var(--color-ink)]"
                        >
                          Job, course or project name
                        </label>
                        <input
                          id={`activity-title-${activity.id}`}
                          type="text"
                          tabIndex={isOpen ? 0 : -1}
                          value={activity.title}
                          onChange={(e) =>
                            onUpdateActivity(activity.id, { title: e.target.value })
                          }
                          placeholder="e.g. Accounting, Bookshop"
                          className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-[0.9375rem] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 focus:border-[var(--color-accent)] focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor={`activity-like-${activity.id}`}
                          className="block text-xs font-semibold text-[var(--color-ink)]"
                        >
                          What’s it like?
                        </label>
                        <textarea
                          id={`activity-like-${activity.id}`}
                          rows={2}
                          tabIndex={isOpen ? 0 : -1}
                          value={activity.whatItsLike}
                          onChange={(e) =>
                            onUpdateActivity(activity.id, { whatItsLike: e.target.value })
                          }
                          placeholder="Parts they enjoy or dread…"
                          className="w-full resize-none rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 py-3 text-[0.9375rem] leading-[1.5] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 focus:border-[var(--color-accent)] focus:outline-none"
                        />
                      </div>

                      {/* Hours opens Routines directly for this activity's shared shift */}
                      <button
                        type="button"
                        tabIndex={isOpen ? 0 : -1}
                        onClick={() => onOpenHoursForActivity(activity.id)}
                        aria-label={`Hours for ${displayTitle}`}
                        className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-4 py-2.5 text-left transition-colors hover:bg-[var(--color-surface-subtle)]"
                      >
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-[var(--color-ink)]">
                            Hours
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-[var(--color-ink-muted)] tabular-nums">
                            {hoursSummary}
                          </span>
                        </span>
                        <ChevronRight
                          className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
                          aria-hidden="true"
                        />
                      </button>

                      <div className="space-y-1.5">
                        <label
                          htmlFor={`activity-next-${activity.id}`}
                          className="block text-xs font-semibold text-[var(--color-ink)]"
                        >
                          What might come next?
                        </label>
                        <textarea
                          id={`activity-next-${activity.id}`}
                          rows={2}
                          tabIndex={isOpen ? 0 : -1}
                          value={activity.whatNext}
                          onChange={(e) =>
                            onUpdateActivity(activity.id, { whatNext: e.target.value })
                          }
                          placeholder="Plans or ideas without committing today…"
                          className="w-full resize-none rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 py-3 text-[0.9375rem] leading-[1.5] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 focus:border-[var(--color-accent)] focus:outline-none"
                        />
                      </div>

                      <div className="pt-1">
                        <button
                          type="button"
                          tabIndex={isOpen ? 0 : -1}
                          onClick={() => {
                            onRemoveActivity(activity.id);
                            setOpenId(null);
                          }}
                          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl px-2 text-xs font-medium text-[var(--color-danger)] transition-colors hover:bg-[var(--color-danger-soft)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                          <span>Remove {displayTitle}</span>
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
        <span>Add another activity</span>
      </button>
    </section>
  );
}
