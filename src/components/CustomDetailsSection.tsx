import { useEffect, useState } from 'react';
import { ChevronRight, Sparkles, Trash2, X } from 'lucide-react';
import type { CustomDetail, HelperTextSpan, PersonEntry } from '../types/companion';
import {
  INVENTED_KEEPSAKE_IDEAS,
  groupCustomDetailsByField,
  normalizeTag,
} from '../utils/profileLogic';

interface CustomDetailsSectionProps {
  details: CustomDetail[];
  people: PersonEntry[];
  focusDetailId?: string | null;
  ideasStatus: 'idle' | 'working' | 'ready';
  ideasHeld: boolean;
  onUpdateDetail: (detailId: string, patch: Partial<CustomDetail>) => void;
  onRemoveDetail: (detailId: string) => void;
  onAddDetailWithText: (fieldName: string, text: string) => void;
  onRequestKeepsakeIdeas: () => void;
  onCancelKeepsakeIdeas: () => void;
  onOpenPerson: (personId: string) => void;
  onSeePassage: (detail: CustomDetail, quote: string, span: HelperTextSpan | null) => void;
}

export function CustomDetailsSection({
  details,
  people,
  focusDetailId,
  ideasStatus,
  ideasHeld,
  onUpdateDetail,
  onRemoveDetail,
  onAddDetailWithText,
  onRequestKeepsakeIdeas,
  onCancelKeepsakeIdeas,
  onOpenPerson,
  onSeePassage,
}: CustomDetailsSectionProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newTagDraft, setNewTagDraft] = useState('');
  const [keepsakeDraft, setKeepsakeDraft] = useState('');

  useEffect(() => {
    if (focusDetailId) {
      setEditingId(focusDetailId);
      const timer = window.setTimeout(() => {
        const el = document.getElementById(`custom-detail-${focusDetailId}`);
        el?.scrollIntoView({ behavior: 'auto', block: 'center' });
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [focusDetailId]);

  const groups = groupCustomDetailsByField(details);
  const hasKeepsakesGroup = groups.some((g) => g.fieldName.toLowerCase() === 'keepsakes');

  if (groups.length === 0 && ideasStatus === 'idle') {
    return null;
  }

  return (
    <section className="space-y-4" aria-labelledby="custom-details-heading">
      <h2
        id="custom-details-heading"
        className="text-sm font-semibold text-[var(--color-ink)]"
      >
        Added details
      </h2>

      {groups.map((group) => {
        const isKeepsakes = group.fieldName.toLowerCase() === 'keepsakes';
        return (
          <div key={group.fieldName} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[var(--color-ink-muted)]">
                {group.fieldName}
              </h3>
              {isKeepsakes && (
                <button
                  type="button"
                  onClick={
                    ideasStatus === 'working'
                      ? onCancelKeepsakeIdeas
                      : onRequestKeepsakeIdeas
                  }
                  className="inline-flex min-h-[40px] items-center gap-1.5 px-1 text-xs font-medium text-[var(--color-accent)] underline underline-offset-4"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {ideasStatus === 'working' ? 'Cancel ideas' : 'Get ideas'}
                  </span>
                </button>
              )}
            </div>

            {isKeepsakes && (
              <div className="space-y-2.5 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-3.5">
                <label
                  htmlFor="keepsake-quick-write"
                  className="block text-xs font-medium text-[var(--color-ink)]"
                >
                  Write a keepsake
                </label>
                <div className="flex gap-2">
                  <input
                    id="keepsake-quick-write"
                    type="text"
                    value={keepsakeDraft}
                    onChange={(e) => setKeepsakeDraft(e.target.value)}
                    placeholder="Keep writing even while ideas load"
                    className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 focus:border-[var(--color-accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!keepsakeDraft.trim()}
                    onClick={() => {
                      if (!keepsakeDraft.trim()) return;
                      onAddDetailWithText('Keepsakes', keepsakeDraft.trim());
                      setKeepsakeDraft('');
                    }}
                    className="min-h-[48px] rounded-xl bg-[var(--color-accent-soft)] px-4 text-xs font-semibold text-[var(--color-accent)] disabled:opacity-40"
                  >
                    Add
                  </button>
                </div>

                {ideasStatus === 'working' && (
                  <p className="text-xs text-[var(--color-ink-muted)]">
                    {ideasHeld
                      ? 'Loading invented ideas (held in Prototype). Keep typing above — your words stay untouched.'
                      : 'Loading optional invented ideas… your text above stays editable.'}
                  </p>
                )}

                {ideasStatus === 'ready' && (
                  <div className="space-y-2 border-t border-[var(--color-hairline)] pt-2.5">
                    <p className="text-xs font-medium text-[var(--color-ink-muted)]">
                      Optional invented ideas · tap to add
                    </p>
                    <div className="divide-y divide-[var(--color-hairline)]">
                      {INVENTED_KEEPSAKE_IDEAS.map((idea) => (
                        <button
                          key={idea.id}
                          type="button"
                          onClick={() => onAddDetailWithText('Keepsakes', idea.text)}
                          className="flex min-h-[48px] w-full items-center justify-between gap-3 py-2 text-left text-xs text-[var(--color-ink)] transition-colors hover:text-[var(--color-accent)]"
                        >
                          <span>
                            {idea.text}{' '}
                            <span className="text-[var(--color-ink-muted)]">
                              ({idea.note})
                            </span>
                          </span>
                          <span className="shrink-0 font-semibold text-[var(--color-accent)]">
                            Add
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
              {group.items.map((item) => {
                const isEditing = editingId === item.id;
                const linkedPeople = item.linkedPersonIds
                  .map((id) => people.find((p) => p.id === id))
                  .filter(Boolean) as PersonEntry[];

                return (
                  <div
                    key={item.id}
                    id={`custom-detail-${item.id}`}
                    className={`space-y-2.5 py-3 ${
                      focusDetailId === item.id
                        ? '-mx-2 rounded-xl bg-[var(--color-accent-soft)]/50 px-2'
                        : ''
                    }`}
                  >
                    {!isEditing ? (
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-[0.9375rem] leading-relaxed text-[var(--color-ink)]">
                            {item.text}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(item.id);
                              setNewTagDraft('');
                            }}
                            className="inline-flex min-h-[40px] shrink-0 items-center px-2 text-xs font-medium text-[var(--color-accent)] underline underline-offset-4"
                          >
                            Edit
                          </button>
                        </div>

                        {(item.tags.length > 0 || linkedPeople.length > 0) && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--color-ink-muted)]">
                            {item.tags.length > 0 && (
                              <span>{item.tags.join(' · ')}</span>
                            )}
                            {linkedPeople.map((person) => (
                              <button
                                key={person.id}
                                type="button"
                                onClick={() => onOpenPerson(person.id)}
                                className="inline-flex min-h-[44px] items-center gap-0.5 font-medium text-[var(--color-accent)] underline underline-offset-4"
                              >
                                <span>{person.name.trim() || 'Person'}</span>
                                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            ))}
                          </div>
                        )}

                        {item.sourceQuote && (
                          <button
                            type="button"
                            onClick={() =>
                              onSeePassage(item, item.sourceQuote!, item.sourceSpan)
                            }
                            className="inline-flex min-h-[40px] items-center gap-1 text-xs font-medium text-[var(--color-ink-muted)] underline underline-offset-4 hover:text-[var(--color-ink)]"
                          >
                            <span>From Bio · See passage</span>
                            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-3.5">
                        <textarea
                          rows={3}
                          aria-label="Detail text"
                          value={item.text}
                          onChange={(e) =>
                            onUpdateDetail(item.id, {
                              text: e.target.value,
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          className="w-full resize-y rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 py-2.5 text-sm leading-relaxed text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                        />

                        <div className="space-y-1">
                          <label
                            htmlFor={`detail-field-${item.id}`}
                            className="block text-xs font-medium text-[var(--color-ink-muted)]"
                          >
                            Field (leave blank for Unfiled)
                          </label>
                          <input
                            id={`detail-field-${item.id}`}
                            type="text"
                            value={item.fieldName}
                            onChange={(e) =>
                              onUpdateDetail(item.id, {
                                fieldName: e.target.value,
                                updatedAt: new Date().toISOString(),
                              })
                            }
                            placeholder="Unfiled"
                            className="min-h-[44px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex gap-2">
                            <input
                              type="text"
                              aria-label="Add tag"
                              value={newTagDraft}
                              onChange={(e) => setNewTagDraft(e.target.value)}
                              placeholder="Add tag"
                              className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const clean = normalizeTag(newTagDraft);
                                if (!clean) return;
                                if (
                                  !item.tags.some(
                                    (t) => t.toLowerCase() === clean.toLowerCase()
                                  )
                                ) {
                                  onUpdateDetail(item.id, {
                                    tags: [...item.tags, clean],
                                    updatedAt: new Date().toISOString(),
                                  });
                                }
                                setNewTagDraft('');
                              }}
                              className="min-h-[44px] rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3 text-xs font-semibold text-[var(--color-ink)]"
                            >
                              Add
                            </button>
                          </div>
                          {item.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {item.tags.map((t) => (
                                <button
                                  key={t}
                                  type="button"
                                  onClick={() =>
                                    onUpdateDetail(item.id, {
                                      tags: item.tags.filter((x) => x !== t),
                                      updatedAt: new Date().toISOString(),
                                    })
                                  }
                                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-2 text-xs text-[var(--color-ink)]"
                                >
                                  <span>{t}</span>
                                  <X className="h-3 w-3" aria-hidden="true" />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <button
                            type="button"
                            onClick={() => onRemoveDetail(item.id)}
                            className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-[var(--color-danger)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Remove</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="inline-flex min-h-[44px] items-center px-3 text-xs font-semibold text-[var(--color-accent)]"
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {!hasKeepsakesGroup && ideasStatus !== 'idle' && (
        <div className="space-y-2 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--color-ink)]">
              Keepsakes ideas
            </span>
            {ideasStatus === 'working' && (
              <button
                type="button"
                onClick={onCancelKeepsakeIdeas}
                className="text-xs font-medium text-[var(--color-danger)] underline underline-offset-4"
              >
                Cancel
              </button>
            )}
          </div>
          {ideasStatus === 'working' ? (
            <p className="text-xs text-[var(--color-ink-muted)]">
              Loading optional invented ideas…
            </p>
          ) : (
            <div className="divide-y divide-[var(--color-hairline)]">
              {INVENTED_KEEPSAKE_IDEAS.map((idea) => (
                <button
                  key={idea.id}
                  type="button"
                  onClick={() => onAddDetailWithText('Keepsakes', idea.text)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-3 py-2 text-left text-xs text-[var(--color-ink)]"
                >
                  <span>
                    {idea.text}{' '}
                    <span className="text-[var(--color-ink-muted)]">({idea.note})</span>
                  </span>
                  <span className="font-semibold text-[var(--color-accent)]">Add</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
