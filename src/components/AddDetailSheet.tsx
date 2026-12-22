import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type {
  CustomDetail,
  HelperTextSpan,
  PersonEntry,
  RoutineShift,
  StoryEvent,
} from '../types/companion';
import {
  getAllCustomFieldNames,
  getStoryDisplayTitle,
  normalizeTag,
} from '../utils/profileLogic';
import { formatShiftSummary } from '../constants/schedule';
import { BottomSheet } from './BottomSheet';

export interface AddDetailSeed {
  fieldName?: string;
  text?: string;
  sourceQuote?: string | null;
  sourceSpan?: HelperTextSpan | null;
}

interface AddDetailSheetProps {
  open: boolean;
  seed: AddDetailSeed | null;
  existingDetails: CustomDetail[];
  people: PersonEntry[];
  stories: StoryEvent[];
  shifts: RoutineShift[];
  onClose: () => void;
  onSave: (input: {
    fieldName: string;
    text: string;
    tags: string[];
    linkedPersonIds: string[];
    linkedStoryIds: string[];
    linkedShiftId: string | null;
    sourceQuote: string | null;
    sourceSpan: HelperTextSpan | null;
  }) => void;
  onSeePassage?: (quote: string, span: HelperTextSpan | null) => void;
}

export function AddDetailSheet({
  open,
  seed,
  existingDetails,
  people,
  stories,
  shifts,
  onClose,
  onSave,
  onSeePassage,
}: AddDetailSheetProps) {
  const [text, setText] = useState('');
  const [fieldChoice, setFieldChoice] = useState<string>('__unfiled__');
  const [customFieldName, setCustomFieldName] = useState('');
  const [tagDraft, setTagDraft] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [linkedPersonId, setLinkedPersonId] = useState('');
  const [linkedStoryId, setLinkedStoryId] = useState('');
  const [linkedShiftId, setLinkedShiftId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const existingFieldNames = getAllCustomFieldNames(existingDetails);

  useEffect(() => {
    if (!open) return;
    setText(seed?.text ?? '');
    if (seed?.fieldName?.trim()) {
      const f = seed.fieldName.trim();
      if (existingFieldNames.includes(f)) {
        setFieldChoice(f);
        setCustomFieldName('');
      } else {
        setFieldChoice('__new__');
        setCustomFieldName(f);
      }
    } else {
      setFieldChoice('__unfiled__');
      setCustomFieldName('');
    }
    setTagDraft('');
    setTags([]);
    setLinkedPersonId('');
    setLinkedStoryId('');
    setLinkedShiftId('');
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, seed]);

  const handleAddTag = () => {
    const clean = normalizeTag(tagDraft);
    if (!clean) return;
    if (!tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setTags((prev) => [...prev, clean]);
    }
    setTagDraft('');
  };

  const handleSubmit = () => {
    const trimmedText = text.trim();
    if (!trimmedText) {
      setError('Write a detail before saving.');
      return;
    }
    const finalFieldName =
      fieldChoice === '__unfiled__'
        ? ''
        : fieldChoice === '__new__'
          ? customFieldName.trim()
          : fieldChoice;

    if (fieldChoice === '__new__' && !finalFieldName) {
      setError('Name the field or choose Unfiled.');
      return;
    }

    const pendingTag = normalizeTag(tagDraft);
    const finalTags =
      pendingTag && !tags.some((t) => t.toLowerCase() === pendingTag.toLowerCase())
        ? [...tags, pendingTag]
        : tags;

    onSave({
      fieldName: finalFieldName,
      text: trimmedText,
      tags: finalTags,
      linkedPersonIds: linkedPersonId ? [linkedPersonId] : [],
      linkedStoryIds: linkedStoryId ? [linkedStoryId] : [],
      linkedShiftId: linkedShiftId || null,
      sourceQuote: seed?.sourceQuote ?? null,
      sourceSpan: seed?.sourceSpan ?? null,
    });
  };

  return (
    <BottomSheet open={open} title="Add a detail" onClose={onClose}>
      <div className="space-y-4">
        {seed?.sourceQuote && (
          <div className="space-y-1.5 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] p-3">
            <p className="text-xs font-medium text-[var(--color-ink-muted)]">
              From Bio
            </p>
            <p className="text-xs leading-relaxed text-[var(--color-ink)]">
              “{seed.sourceQuote}”
            </p>
            {onSeePassage && (
              <button
                type="button"
                onClick={() => onSeePassage(seed.sourceQuote!, seed.sourceSpan ?? null)}
                className="inline-flex min-h-[40px] items-center text-xs font-medium text-[var(--color-accent)] underline underline-offset-4"
              >
                See passage
              </button>
            )}
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="add-detail-text"
            className="block text-sm font-medium text-[var(--color-ink)]"
          >
            Detail
          </label>
          <textarea
            id="add-detail-text"
            rows={3}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Write something you want to keep in their profile."
            className="w-full resize-y rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3.5 py-3 text-[0.9375rem] leading-relaxed text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 focus:border-[var(--color-accent)] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="add-detail-field"
            className="block text-sm font-medium text-[var(--color-ink)]"
          >
            Where to keep it
          </label>
          <select
            id="add-detail-field"
            value={fieldChoice}
            onChange={(e) => {
              setFieldChoice(e.target.value);
              if (error) setError(null);
            }}
            className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3.5 text-[0.9375rem] text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
          >
            <option value="__unfiled__">Unfiled</option>
            {existingFieldNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
            {!existingFieldNames.includes('Keepsakes') && (
              <option value="Keepsakes">Keepsakes</option>
            )}
            <option value="__new__">New field…</option>
          </select>

          {fieldChoice === '__new__' && (
            <input
              type="text"
              aria-label="New field name"
              value={customFieldName}
              onChange={(e) => {
                setCustomFieldName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Field name"
              className="mt-2 min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3.5 text-[0.9375rem] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 focus:border-[var(--color-accent)] focus:outline-none"
            />
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="add-detail-tag"
            className="block text-sm font-medium text-[var(--color-ink)]"
          >
            Tags (optional)
          </label>
          <div className="flex gap-2">
            <input
              id="add-detail-tag"
              type="text"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTag();
                }
              }}
              placeholder="Add a tag"
              className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3.5 text-[0.9375rem] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 focus:border-[var(--color-accent)] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddTag}
              className="min-h-[48px] rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-4 text-sm font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-subtle)]"
            >
              Add
            </button>
          </div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {tags.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTags((prev) => prev.filter((item) => item !== t))}
                  aria-label={`Remove tag ${t}`}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-2.5 text-xs font-medium text-[var(--color-ink)]"
                >
                  <span>{t}</span>
                  <X className="h-3.5 w-3.5 text-[var(--color-ink-muted)]" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>

        {(people.length > 0 || stories.length > 0 || shifts.length > 0) && (
          <div className="space-y-3 border-t border-[var(--color-hairline)] pt-3">
            <p className="text-xs font-semibold text-[var(--color-ink-muted)]">
              Links (optional)
            </p>
            {people.length > 0 && (
              <select
                aria-label="Link a person"
                value={linkedPersonId}
                onChange={(e) => setLinkedPersonId(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
              >
                <option value="">No linked person</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name.trim() || 'Unnamed person'}
                  </option>
                ))}
              </select>
            )}
            {stories.length > 0 && (
              <select
                aria-label="Link a story"
                value={linkedStoryId}
                onChange={(e) => setLinkedStoryId(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
              >
                <option value="">No linked story</option>
                {stories.map((s) => (
                  <option key={s.id} value={s.id}>
                    {getStoryDisplayTitle(s)}
                  </option>
                ))}
              </select>
            )}
            {shifts.length > 0 && (
              <select
                aria-label="Link a routine"
                value={linkedShiftId}
                onChange={(e) => setLinkedShiftId(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
              >
                <option value="">No linked routine</option>
                {shifts.map((sh) => (
                  <option key={sh.id} value={sh.id}>
                    {sh.label.trim() || 'Shift'} · {formatShiftSummary(sh)}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {error && (
          <p role="alert" className="text-sm font-medium text-[var(--color-danger)]">
            {error}
          </p>
        )}

        <div className="flex gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-4 text-sm font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-subtle)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-[var(--color-accent)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)]"
          >
            Save detail
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
