import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Check,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { getProviderName, type ProviderId } from '../constants/providers';
import {
  WEEKDAY_OPTIONS,
  formatShiftSummary,
  type WeekdayIndex,
} from '../constants/schedule';
import type {
  CareerActivity,
  HelperComposerDraft,
  HelperReviewSession,
  HelperSuggestionItem,
  RoutineShift,
} from '../types/companion';
import {
  getShiftCorrectionBadge,
  getSuggestionDisplayTitle,
} from '../utils/helperLogic';
import { BottomSheet } from './BottomSheet';

interface HelperSheetProps {
  open: boolean;
  mode: 'request' | 'review';
  bioText: string;
  helpProviderId: ProviderId | null;
  composer: HelperComposerDraft;
  review: HelperReviewSession | null;
  liveActivities: CareerActivity[];
  liveShifts: RoutineShift[];
  isHeld: boolean;
  onChangeComposer: (patch: Partial<HelperComposerDraft>) => void;
  onOpenConnectHelp: () => void;
  onRunOrganise: () => void;
  onClose: () => void;
  onCancelRequest: () => void;
  onRetryRequest: () => void;
  onSwitchToRequest: () => void;
  onEditItem: (
    itemId: string,
    patch: {
      editedTitle?: string;
      editedShift?: {
        label: string;
        dayOfWeek: WeekdayIndex | null;
        startTime: string;
        endTime: string;
        note: string;
      };
      editedKeepsake?: {
        fieldName: string;
        text: string;
        tags: string[];
      };
    }
  ) => void;
  onAcceptItem: (itemId: string) => void;
  onDismissItem: (itemId: string) => void;
  onAcceptGroup: (group: 'career' | 'routines' | 'keepsakes') => void;
  onAcceptAllPending: () => void;
  onSeeOriginal: (item: HelperSuggestionItem) => void;
}

export function HelperSheet({
  open,
  mode,
  bioText,
  helpProviderId,
  composer,
  review,
  liveActivities,
  liveShifts,
  isHeld,
  onChangeComposer,
  onOpenConnectHelp,
  onRunOrganise,
  onClose,
  onCancelRequest,
  onRetryRequest,
  onSwitchToRequest,
  onEditItem,
  onAcceptItem,
  onDismissItem,
  onAcceptGroup,
  onAcceptAllPending,
  onSeeOriginal,
}: HelperSheetProps) {
  const [sharedOpen, setSharedOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    if (open && review?.focusedItemId && mode === 'review') {
      setEditingId(null);
      const timer = window.setTimeout(() => {
        const el = document.getElementById(`helper-item-${review.focusedItemId}`);
        el?.scrollIntoView({ block: 'center', behavior: 'auto' });
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [open, review?.focusedItemId, mode]);

  const helpProviderName = getProviderName(helpProviderId);
  const hasSelection = composer.selectedText.trim().length > 0;
  const effectiveScope =
    composer.scope === 'selection' && hasSelection ? 'selection' : 'whole-bio';
  const sourcePreview =
    effectiveScope === 'selection' ? composer.selectedText.trim() : bioText.trim();

  const isWorking = review?.status === 'working';
  const showReviewBody =
    mode === 'review' &&
    review !== null &&
    (review.status === 'ready' ||
      review.status === 'unsupported' ||
      review.status === 'failed');

  const careerItems = (review?.items ?? []).filter((i) => i.group === 'career');
  const routineItems = (review?.items ?? []).filter((i) => i.group === 'routines');
  const keepsakeItems = (review?.items ?? []).filter((i) => i.group === 'keepsakes');
  const pendingCareer = careerItems.filter((i) => i.status === 'pending');
  const pendingRoutine = routineItems.filter((i) => i.status === 'pending');
  const pendingKeepsake = keepsakeItems.filter((i) => i.status === 'pending');
  const totalPending =
    pendingCareer.length + pendingRoutine.length + pendingKeepsake.length;

  const title = isWorking
    ? 'Working on Bio'
    : showReviewBody
      ? 'From your Bio'
      : 'Help with Bio';

  const renderSuggestionRow = (item: HelperSuggestionItem) => {
    const isEditing = editingId === item.id;
    const isPending = item.status === 'pending';
    const isFocused = review?.focusedItemId === item.id;
    const correctionBadge = getShiftCorrectionBadge(item);
    const displayTitle = getSuggestionDisplayTitle(item);
    const effectiveShift = item.editedShift ?? item.shiftProposal;

    return (
      <div
        key={item.id}
        id={`helper-item-${item.id}`}
        className={`space-y-2.5 py-3.5 ${
          isFocused ? 'rounded-xl bg-[var(--color-accent-soft)]/50 px-2.5 -mx-2.5' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <p
              className={`text-[0.9375rem] font-medium leading-snug ${
                item.status === 'dismissed' || item.status === 'stale'
                  ? 'text-[var(--color-ink-muted)]'
                  : 'text-[var(--color-ink)]'
              }`}
            >
              {displayTitle}
            </p>

            {/* Original wording stays visible beside any compact Corrected note */}
            <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
              Original: “{item.originalQuote}”
            </p>

            {item.kind === 'keepsake' && item.keepsakeProposal && (
              <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
                {[
                  item.editedKeepsake?.fieldName ?? item.keepsakeProposal.fieldName,
                  item.keepsakeProposal.personName
                    ? `Links to ${item.keepsakeProposal.personName}`
                    : '',
                  (item.editedKeepsake?.tags ?? item.keepsakeProposal.tags).length > 0
                    ? (item.editedKeepsake?.tags ?? item.keepsakeProposal.tags).join(', ')
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}

            {correctionBadge && (
              <p className="text-xs font-medium leading-relaxed text-[var(--color-caution)]">
                Corrected · {correctionBadge}
              </p>
            )}

            {item.statusReason && (
              <p
                className={`text-xs leading-relaxed ${
                  item.status === 'stale'
                    ? 'font-medium text-[var(--color-caution)]'
                    : item.status === 'accepted'
                      ? 'font-medium text-[var(--color-accent)]'
                      : 'text-[var(--color-ink-muted)]'
                }`}
              >
                {item.statusReason}
              </p>
            )}
          </div>

          {item.status === 'accepted' && (
            <span
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
              aria-label="Added"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
            </span>
          )}
        </div>

        {/* Inline editor for editable suggestion before accepting */}
        {isPending && isEditing && (
          <div className="space-y-3 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] p-3.5">
            {item.kind === 'activity' ? (
              <div className="space-y-1.5">
                <label
                  htmlFor={`edit-sug-title-${item.id}`}
                  className="block text-xs font-semibold text-[var(--color-ink)]"
                >
                  Activity name
                </label>
                <input
                  id={`edit-sug-title-${item.id}`}
                  type="text"
                  value={item.editedTitle ?? item.activityTitle ?? ''}
                  onChange={(e) => onEditItem(item.id, { editedTitle: e.target.value })}
                  className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-[0.9375rem] text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                />
              </div>
            ) : item.kind === 'keepsake' && item.keepsakeProposal ? (
              <div className="space-y-2.5">
                <div className="space-y-1">
                  <label
                    htmlFor={`edit-sug-keep-field-${item.id}`}
                    className="block text-xs font-semibold text-[var(--color-ink)]"
                  >
                    Field
                  </label>
                  <input
                    id={`edit-sug-keep-field-${item.id}`}
                    type="text"
                    value={item.editedKeepsake?.fieldName ?? item.keepsakeProposal.fieldName}
                    onChange={(e) =>
                      onEditItem(item.id, {
                        editedKeepsake: {
                          fieldName: e.target.value,
                          text: item.editedKeepsake?.text ?? item.keepsakeProposal!.text,
                          tags: item.editedKeepsake?.tags ?? item.keepsakeProposal!.tags,
                        },
                      })
                    }
                    className="min-h-[44px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor={`edit-sug-keep-text-${item.id}`}
                    className="block text-xs font-semibold text-[var(--color-ink)]"
                  >
                    Entry
                  </label>
                  <textarea
                    id={`edit-sug-keep-text-${item.id}`}
                    rows={2}
                    value={item.editedKeepsake?.text ?? item.keepsakeProposal.text}
                    onChange={(e) =>
                      onEditItem(item.id, {
                        editedKeepsake: {
                          fieldName:
                            item.editedKeepsake?.fieldName ??
                            item.keepsakeProposal!.fieldName,
                          text: e.target.value,
                          tags: item.editedKeepsake?.tags ?? item.keepsakeProposal!.tags,
                        },
                      })
                    }
                    className="w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                  />
                </div>
              </div>
            ) : effectiveShift ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor={`edit-sug-label-${item.id}`}
                    className="block text-xs font-semibold text-[var(--color-ink)]"
                  >
                    Shift label
                  </label>
                  <input
                    id={`edit-sug-label-${item.id}`}
                    type="text"
                    value={effectiveShift.label}
                    onChange={(e) =>
                      onEditItem(item.id, {
                        editedShift: { ...effectiveShift, label: e.target.value },
                      })
                    }
                    className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-[0.9375rem] text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor={`edit-sug-day-${item.id}`}
                    className="block text-xs font-semibold text-[var(--color-ink)]"
                  >
                    Day of week
                  </label>
                  <select
                    id={`edit-sug-day-${item.id}`}
                    value={effectiveShift.dayOfWeek === null ? '' : String(effectiveShift.dayOfWeek)}
                    onChange={(e) => {
                      const raw = e.target.value;
                      onEditItem(item.id, {
                        editedShift: {
                          ...effectiveShift,
                          dayOfWeek: raw === '' ? null : (Number(raw) as WeekdayIndex),
                        },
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
                      htmlFor={`edit-sug-start-${item.id}`}
                      className="block text-xs font-semibold text-[var(--color-ink)]"
                    >
                      Start (optional)
                    </label>
                    <input
                      id={`edit-sug-start-${item.id}`}
                      type="time"
                      value={effectiveShift.startTime}
                      onChange={(e) =>
                        onEditItem(item.id, {
                          editedShift: { ...effectiveShift, startTime: e.target.value },
                        })
                      }
                      className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3 text-[0.9375rem] tabular-nums text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`edit-sug-end-${item.id}`}
                      className="block text-xs font-semibold text-[var(--color-ink)]"
                    >
                      End (optional)
                    </label>
                    <input
                      id={`edit-sug-end-${item.id}`}
                      type="time"
                      value={effectiveShift.endTime}
                      onChange={(e) =>
                        onEditItem(item.id, {
                          editedShift: { ...effectiveShift, endTime: e.target.value },
                        })
                      }
                      className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3 text-[0.9375rem] tabular-nums text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            ) : null}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="inline-flex min-h-[48px] items-center rounded-xl px-4 text-xs font-semibold text-[var(--color-accent)] hover:bg-[var(--color-surface-subtle)]"
              >
                Done editing
              </button>
            </div>
          </div>
        )}

        {/* Row actions: Accept / Edit / Dismiss / See original */}
        <div className="flex flex-wrap items-center gap-1.5">
          {isPending && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  onAcceptItem(item.id);
                }}
                aria-label={`Accept ${displayTitle}`}
                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl bg-[var(--color-accent-soft)] px-3.5 text-xs font-semibold text-[var(--color-accent)] transition-colors hover:bg-[#dce9e6]"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Accept</span>
              </button>
              <button
                type="button"
                onClick={() => setEditingId(isEditing ? null : item.id)}
                aria-label={`Edit ${displayTitle}`}
                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3 text-xs font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-subtle)]"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEditing ? 'Close edit' : 'Edit'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  onDismissItem(item.id);
                }}
                aria-label={`Dismiss ${displayTitle}`}
                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger)]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dismiss</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => onSeeOriginal(item)}
            aria-label={`See original passage for ${displayTitle}`}
            className="inline-flex min-h-[48px] items-center gap-1 rounded-xl px-2.5 text-xs font-medium text-[var(--color-ink-muted)] underline decoration-[var(--color-hairline)] underline-offset-4 transition-colors hover:text-[var(--color-ink)]"
          >
            <span>See original</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <BottomSheet open={open} title={title} onClose={onClose}>
      {/* WORKING STATE — editor remains usable if user taps Close */}
      {isWorking && review ? (
        <div className="space-y-5">
          <div className="space-y-2">
            <p className="text-sm font-medium text-[var(--color-ink)]">
              Working… simulating {helpProviderName || 'In-app help'} locally.
            </p>
            <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
              {isHeld
                ? 'This result is held in Prototype so you can keep editing your Bio or Routines before releasing it.'
                : 'You can close this sheet and keep editing while it finishes.'}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] p-3.5">
            <p className="text-xs font-semibold text-[var(--color-ink-muted)]">
              Text requested
            </p>
            <p className="mt-1 text-sm leading-relaxed text-[var(--color-ink)]">
              “{review.sourceText}”
            </p>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-4 text-sm font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-subtle)]"
            >
              Keep editing
            </button>
            <button
              type="button"
              onClick={onCancelRequest}
              className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[#E6CACA] bg-[var(--color-danger-soft)] px-4 text-sm font-semibold text-[var(--color-danger)] transition-colors hover:bg-[#F5DADA]"
            >
              Cancel request
            </button>
          </div>
        </div>
      ) : showReviewBody && review ? (
        <div className="space-y-5">
          {review.status === 'failed' && (
            <div
              role="alert"
              className="space-y-3 rounded-2xl border border-[#E6CACA] bg-[var(--color-danger-soft)] p-4"
            >
              <p className="text-sm font-medium text-[var(--color-danger)]">
                {review.errorMessage || 'Couldn’t finish this request.'}
              </p>
              <button
                type="button"
                onClick={onRetryRequest}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--color-danger)] px-5 text-sm font-semibold text-white"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Retry
              </button>
            </div>
          )}

          {review.unsupportedNote && (
            <div className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] p-3.5">
              <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
                {review.unsupportedNote}
              </p>
            </div>
          )}

          {/* Career / Student Life group */}
          {careerItems.length > 0 && (
            <section className="space-y-1.5" aria-labelledby="helper-group-career">
              <div className="flex items-center justify-between gap-2">
                <h3
                  id="helper-group-career"
                  className="text-sm font-semibold text-[var(--color-ink)]"
                >
                  Career / Student Life
                </h3>
                {pendingCareer.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onAcceptGroup('career')}
                    className="inline-flex min-h-[48px] items-center px-2 text-xs font-semibold text-[var(--color-accent)] underline underline-offset-4"
                  >
                    Accept group ({pendingCareer.length})
                  </button>
                )}
              </div>
              <div className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
                {careerItems.map(renderSuggestionRow)}
              </div>
            </section>
          )}

          {/* Routines group */}
          {routineItems.length > 0 && (
            <section className="space-y-1.5" aria-labelledby="helper-group-routines">
              <div className="flex items-center justify-between gap-2">
                <h3
                  id="helper-group-routines"
                  className="text-sm font-semibold text-[var(--color-ink)]"
                >
                  Routines
                </h3>
                {pendingRoutine.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onAcceptGroup('routines')}
                    className="inline-flex min-h-[48px] items-center px-2 text-xs font-semibold text-[var(--color-accent)] underline underline-offset-4"
                  >
                    Accept group ({pendingRoutine.length})
                  </button>
                )}
              </div>
              <div className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
                {routineItems.map(renderSuggestionRow)}
              </div>
            </section>
          )}

          {/* Keepsakes / custom details group */}
          {keepsakeItems.length > 0 && (
            <section className="space-y-1.5" aria-labelledby="helper-group-keepsakes">
              <div className="flex items-center justify-between gap-2">
                <h3
                  id="helper-group-keepsakes"
                  className="text-sm font-semibold text-[var(--color-ink)]"
                >
                  Keepsakes
                </h3>
                {pendingKeepsake.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onAcceptGroup('keepsakes')}
                    className="inline-flex min-h-[48px] items-center px-2 text-xs font-semibold text-[var(--color-accent)] underline underline-offset-4"
                  >
                    Accept group ({pendingKeepsake.length})
                  </button>
                )}
              </div>
              <div className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
                {keepsakeItems.map(renderSuggestionRow)}
              </div>
            </section>
          )}

          <div className="space-y-2.5 pt-1">
            {totalPending > 0 && (
              <button
                type="button"
                onClick={onAcceptAllPending}
                className="flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-[var(--color-accent)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)]"
              >
                Add {totalPending} {totalPending === 1 ? 'detail' : 'details'}
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-4 text-sm font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-subtle)]"
            >
              {totalPending > 0 ? 'Leave remaining for later' : 'Done'}
            </button>

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={onSwitchToRequest}
                className="inline-flex min-h-[48px] items-center px-1 text-xs font-medium text-[var(--color-ink-muted)] underline underline-offset-4 hover:text-[var(--color-ink)]"
              >
                Ask again
              </button>
              <button
                type="button"
                onClick={onRetryRequest}
                className="inline-flex min-h-[48px] items-center gap-1.5 px-1 text-xs font-medium text-[var(--color-ink-muted)] underline underline-offset-4 hover:text-[var(--color-ink)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry with latest Bio
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* REQUEST MODE — Opening this sheet sends nothing until explicit tap */
        <div className="space-y-3">
          {hasSelection && (
            <div className="flex gap-2" role="radiogroup" aria-label="Text to organise">
              <button
                type="button"
                role="radio"
                aria-checked={effectiveScope === 'selection'}
                onClick={() => onChangeComposer({ scope: 'selection' })}
                className={`min-h-[48px] min-w-0 flex-1 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                  effectiveScope === 'selection'
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                    : 'border-[var(--color-hairline)] bg-[var(--color-surface)] text-[var(--color-ink)]'
                }`}
              >
                Selected passage
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={effectiveScope === 'whole-bio'}
                onClick={() => onChangeComposer({ scope: 'whole-bio' })}
                className={`min-h-[48px] min-w-0 flex-1 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                  effectiveScope === 'whole-bio'
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                    : 'border-[var(--color-hairline)] bg-[var(--color-surface)] text-[var(--color-ink)]'
                }`}
              >
                Whole Bio
              </button>
            </div>
          )}

          <div className="space-y-1">
            <p className="text-xs font-semibold text-[var(--color-ink-muted)]">
              {effectiveScope === 'selection' ? 'Selected passage' : 'Bio text'}
            </p>
            <p className="max-h-24 overflow-y-auto rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3.5 py-2 text-sm leading-relaxed text-[var(--color-ink)]">
              {sourcePreview ? `“${sourcePreview}”` : 'No Bio text yet.'}
            </p>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="helper-instructions"
              className="block text-xs font-semibold text-[var(--color-ink)]"
            >
              Anything to add? (optional)
            </label>
            <textarea
              id="helper-instructions"
              rows={2}
              value={composer.instructions}
              onChange={(e) => onChangeComposer({ instructions: e.target.value })}
              placeholder="e.g. Only extract work and study details"
              className="w-full resize-none rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 py-2 text-sm leading-relaxed text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 focus:border-[var(--color-accent)] focus:outline-none"
            />
          </div>

          {/* Expandable privacy disclosure: explicitly excludes chat & memories */}
          <div className="border-y border-[var(--color-hairline)]">
            <button
              type="button"
              aria-expanded={sharedOpen}
              aria-controls="helper-shared-panel"
              onClick={() => setSharedOpen((v) => !v)}
              className="flex min-h-[48px] w-full items-center justify-between gap-3 py-1.5 text-left text-xs font-medium text-[var(--color-ink)]"
            >
              <span>
                {helpProviderName
                  ? `${helpProviderName} · What will be shared?`
                  : 'What will be shared?'}
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                  sharedOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            <div
              id="helper-shared-panel"
              className="disclosure-panel"
              data-open={sharedOpen ? 'true' : 'false'}
              aria-hidden={!sharedOpen}
            >
              <div className="disclosure-inner">
                <div className="space-y-1.5 pb-3 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                  <p>
                    <span className="font-semibold text-[var(--color-ink)]">
                      Would share:
                    </span>{' '}
                    this request, the {effectiveScope === 'selection' ? 'selected passage' : 'Bio text'}, your instructions, and existing Career / Routines entries (
                    {liveActivities.length} {liveActivities.length === 1 ? 'activity' : 'activities'},{' '}
                    {liveShifts.length} {liveShifts.length === 1 ? 'shift' : 'shifts'}
                    {liveShifts.length > 0
                      ? `: ${liveShifts.map((s) => formatShiftSummary(s)).join(', ')}`
                      : ''}
                    ).
                  </p>
                  <p>
                    <span className="font-semibold text-[var(--color-ink)]">
                      Excluded:
                    </span>{' '}
                    chat messages, conversation summaries, and memories are never sent to
                    In-app help.
                  </p>
                  <p>
                    Simulated prototype mode: no external service is called, and no money is
                    charged.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {helpProviderId ? (
            <button
              type="button"
              disabled={!sourcePreview}
              onClick={onRunOrganise}
              className="flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-[var(--color-accent)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)] disabled:opacity-40"
            >
              {effectiveScope === 'selection' ? 'Organise this passage' : 'Organise my Bio'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenConnectHelp}
              className="flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-[var(--color-accent)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)]"
            >
              Connect In-app help
            </button>
          )}

          <p className="text-center text-xs text-[var(--color-ink-muted)]">
            Opening this sheet sends nothing until you tap above.
          </p>
        </div>
      )}
    </BottomSheet>
  );
}
