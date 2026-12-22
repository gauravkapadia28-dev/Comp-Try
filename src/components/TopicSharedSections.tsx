import { useEffect, useState } from 'react';
import { ChevronRight, Plus, Trash2, X } from 'lucide-react';
import { formatShiftSummary } from '../constants/schedule';
import type {
  HeightEntry,
  HeightUnit,
  LinkedRoutineEntry,
  PersonEntry,
  PhysicalMark,
  RoutineShift,
  StoryEvent,
  TextingPreference,
  TextsFirstValue,
} from '../types/companion';
import {
  applyManualTextsFirst,
  applyQuietTexterDecision,
  createEmptyHeight,
  createEmptyLinkedEntry,
  createEmptyMark,
  createEmptyPerson,
  createEmptyStory,
  findPeopleByName,
  formatHeightSummary,
  getMarkDisplayTitle,
  getPersonSubtitle,
  getStoryDisplayTitle,
  getTextsFirstCredit,
  getTextsFirstLabel,
  hasQuietTexterTag,
  normalizeTag,
  removeBehaviourTag,
} from '../utils/profileLogic';

/* ───────────────────── Physical Features ───────────────────── */

interface PhysicalFeaturesSectionProps {
  appearance: string;
  height: HeightEntry | undefined;
  marks: PhysicalMark[];
  stories: StoryEvent[];
  onChangeAppearance: (value: string) => void;
  onChangeHeight: (next: HeightEntry) => void;
  onChangeMarks: (next: PhysicalMark[]) => void;
  onOpenStory: (storyId: string) => void;
}

export function PhysicalFeaturesSection({
  appearance,
  height,
  marks,
  stories,
  onChangeAppearance,
  onChangeHeight,
  onChangeMarks,
  onOpenStory,
}: PhysicalFeaturesSectionProps) {
  const currentHeight = height ?? createEmptyHeight();
  const heightSummary = formatHeightSummary(currentHeight);

  const handleAddMark = () => {
    const id = `mark-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    onChangeMarks([...marks, createEmptyMark(id)]);
  };

  const handleUpdateMark = (id: string, patch: Partial<PhysicalMark>) => {
    onChangeMarks(
      marks.map((m) =>
        m.id === id ? { ...m, ...patch, updatedAt: new Date().toISOString() } : m
      )
    );
  };

  const handleRemoveMark = (id: string) => {
    onChangeMarks(marks.filter((m) => m.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <label
          htmlFor="physical-appearance-sketch"
          className="block text-sm font-medium text-[var(--color-ink)]"
        >
          Appearance sketch
        </label>
        <p className="text-xs text-[var(--color-ink-muted)]">
          Shared with Character · edits stay in sync.
        </p>
        <textarea
          id="physical-appearance-sketch"
          rows={3}
          value={appearance}
          onChange={(e) => onChangeAppearance(e.target.value)}
          placeholder="Hair, eyes, build, or general impression"
          className="w-full resize-y rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 py-3 text-[0.9375rem] leading-relaxed text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 focus:border-[var(--color-accent)] focus:outline-none"
        />
      </div>

      {/* Numeric height with units */}
      <div className="space-y-3 border-t border-[var(--color-hairline)] pt-5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-sm font-semibold text-[var(--color-ink)]">Height</h3>
          {heightSummary && (
            <span className="text-xs text-[var(--color-ink-muted)] tabular-nums">
              {heightSummary}
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="number"
            inputMode="decimal"
            aria-label={currentHeight.unit === 'ft-in' ? 'Height feet' : 'Height value'}
            value={currentHeight.value}
            onChange={(e) =>
              onChangeHeight({ ...currentHeight, value: e.target.value })
            }
            placeholder={currentHeight.unit === 'ft-in' ? 'ft' : 'e.g. 168'}
            className="min-h-[48px] w-28 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-[0.9375rem] tabular-nums text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
          />

          {currentHeight.unit === 'ft-in' && (
            <input
              type="number"
              inputMode="decimal"
              aria-label="Height inches"
              value={currentHeight.inches}
              onChange={(e) =>
                onChangeHeight({ ...currentHeight, inches: e.target.value })
              }
              placeholder="in"
              className="min-h-[48px] w-24 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-[0.9375rem] tabular-nums text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
            />
          )}

          <select
            aria-label="Height unit"
            value={currentHeight.unit}
            onChange={(e) =>
              onChangeHeight({
                ...currentHeight,
                unit: e.target.value as HeightUnit,
              })
            }
            className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-[0.9375rem] text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
          >
            <option value="cm">cm</option>
            <option value="ft-in">ft / in</option>
            <option value="in">in</option>
          </select>
        </div>

        <input
          type="text"
          aria-label="Height note"
          value={currentHeight.note}
          onChange={(e) => onChangeHeight({ ...currentHeight, note: e.target.value })}
          placeholder="Optional note (e.g. roughly, or posture)"
          className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 focus:border-[var(--color-accent)] focus:outline-none"
        />
      </div>

      {/* Distinctive marks (two or more independent locations, linkable to stories) */}
      <div className="space-y-3 border-t border-[var(--color-hairline)] pt-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[var(--color-ink)]">
            Distinctive marks
          </h3>
          <button
            type="button"
            onClick={handleAddMark}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-[var(--color-accent)] hover:bg-[var(--color-surface-subtle)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add another mark</span>
          </button>
        </div>

        {marks.length === 0 ? (
          <p className="text-xs text-[var(--color-ink-muted)]">
            No marks added yet. Add scars, birthmarks, tattoos, or features in separate places.
          </p>
        ) : (
          <div className="space-y-3">
            {marks.map((mark, idx) => (
              <div
                key={mark.id}
                className="space-y-2.5 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--color-ink-muted)]">
                    Mark {idx + 1} · {getMarkDisplayTitle(mark)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveMark(mark.id)}
                    aria-label={`Remove mark ${idx + 1}`}
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[var(--color-ink-muted)] hover:text-[var(--color-danger)]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    aria-label={`Mark ${idx + 1} location`}
                    value={mark.location}
                    onChange={(e) =>
                      handleUpdateMark(mark.id, { location: e.target.value })
                    }
                    placeholder="Where (e.g. left eyebrow)"
                    className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                  />
                  <input
                    type="text"
                    aria-label={`Mark ${idx + 1} label`}
                    value={mark.label}
                    onChange={(e) =>
                      handleUpdateMark(mark.id, { label: e.target.value })
                    }
                    placeholder="What (e.g. small scar)"
                    className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                  />
                </div>

                <input
                  type="text"
                  aria-label={`Mark ${idx + 1} note`}
                  value={mark.note}
                  onChange={(e) => handleUpdateMark(mark.id, { note: e.target.value })}
                  placeholder="Optional note"
                  className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                />

                {stories.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Mark ${idx + 1} linked story`}
                      value={mark.storyId ?? ''}
                      onChange={(e) =>
                        handleUpdateMark(mark.id, {
                          storyId: e.target.value || null,
                        })
                      }
                      className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-xs text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                    >
                      <option value="">No linked story</option>
                      {stories.map((s) => (
                        <option key={s.id} value={s.id}>
                          {getStoryDisplayTitle(s)}
                        </option>
                      ))}
                    </select>
                    {mark.storyId && (
                      <button
                        type="button"
                        onClick={() => onOpenStory(mark.storyId!)}
                        className="inline-flex min-h-[44px] items-center gap-0.5 text-xs font-medium text-[var(--color-accent)] underline underline-offset-4"
                      >
                        <span>Open story</span>
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────────────────── Life Story Events ───────────────────── */

interface StoriesSectionProps {
  stories: StoryEvent[];
  people: PersonEntry[];
  focusStoryId?: string | null;
  onChangeStories: (next: StoryEvent[]) => void;
  onCreateAndLinkPerson: (storyId: string, name: string) => void;
  onOpenPerson: (personId: string) => void;
}

export function StoriesSection({
  stories,
  people,
  focusStoryId,
  onChangeStories,
  onCreateAndLinkPerson,
  onOpenPerson,
}: StoriesSectionProps) {
  const [newPersonNameByStory, setNewPersonNameByStory] = useState<Record<string, string>>({});

  useEffect(() => {
    if (focusStoryId) {
      const timer = window.setTimeout(() => {
        const el = document.getElementById(`story-card-${focusStoryId}`);
        el?.scrollIntoView({ behavior: 'auto', block: 'center' });
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [focusStoryId]);

  const handleAddStory = () => {
    const id = `story-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    onChangeStories([...stories, createEmptyStory(id)]);
  };

  const handleUpdateStory = (id: string, patch: Partial<StoryEvent>) => {
    onChangeStories(
      stories.map((s) =>
        s.id === id ? { ...s, ...patch, updatedAt: new Date().toISOString() } : s
      )
    );
  };

  const handleTogglePerson = (story: StoryEvent, personId: string) => {
    const exists = story.personIds.includes(personId);
    const nextIds = exists
      ? story.personIds.filter((id) => id !== personId)
      : [...story.personIds, personId];
    handleUpdateStory(story.id, { personIds: nextIds });
  };

  return (
    <div className="space-y-4 border-t border-[var(--color-hairline)] pt-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[var(--color-ink)]">
          Stories and moments
        </h3>
        <button
          type="button"
          onClick={handleAddStory}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-[var(--color-accent)] hover:bg-[var(--color-surface-subtle)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add story</span>
        </button>
      </div>

      {stories.length === 0 ? (
        <p className="text-xs text-[var(--color-ink-muted)]">
          No stories added yet. You can add a meeting, turning point, or memory here and link people from Friends.
        </p>
      ) : (
        <div className="space-y-4">
          {stories.map((story, idx) => {
            const draftName = newPersonNameByStory[story.id] ?? '';
            const matches = draftName.trim() ? findPeopleByName(people, draftName) : [];
            const linkedPeople = story.personIds
              .map((id) => people.find((p) => p.id === id))
              .filter(Boolean) as PersonEntry[];

            return (
              <div
                key={story.id}
                id={`story-card-${story.id}`}
                className={`space-y-3 rounded-2xl border p-4 ${
                  focusStoryId === story.id
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/30'
                    : 'border-[var(--color-hairline)] bg-[var(--color-surface)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--color-ink-muted)]">
                    Story {idx + 1} · {getStoryDisplayTitle(story)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeStories(stories.filter((s) => s.id !== story.id))
                    }
                    aria-label={`Remove story ${getStoryDisplayTitle(story)}`}
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[var(--color-ink-muted)] hover:text-[var(--color-danger)]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <input
                  type="text"
                  aria-label="Story title"
                  value={story.title}
                  onChange={(e) =>
                    handleUpdateStory(story.id, { title: e.target.value })
                  }
                  placeholder="Title (e.g. First meeting)"
                  className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3.5 text-[0.9375rem] text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                />

                <textarea
                  rows={3}
                  aria-label="What happened in this story"
                  value={story.account}
                  onChange={(e) =>
                    handleUpdateStory(story.id, { account: e.target.value })
                  }
                  placeholder="Write what happened"
                  className="w-full resize-y rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                />

                <input
                  type="text"
                  aria-label="When and where"
                  value={story.whenWhere}
                  onChange={(e) =>
                    handleUpdateStory(story.id, { whenWhere: e.target.value })
                  }
                  placeholder="When and where (optional)"
                  className="min-h-[44px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                />

                <div className="space-y-2 border-t border-[var(--color-hairline)] pt-3">
                  <p className="text-xs font-medium text-[var(--color-ink-muted)]">
                    Who was there?
                  </p>

                  {linkedPeople.length > 0 && (
                    <div className="space-y-1.5">
                      {linkedPeople.map((person) => (
                        <div
                          key={person.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 py-1"
                        >
                          <button
                            type="button"
                            onClick={() => onOpenPerson(person.id)}
                            className="inline-flex min-h-[44px] flex-1 items-center justify-between gap-2 text-left text-sm font-medium text-[var(--color-accent)]"
                          >
                            <span>{person.name.trim() || 'Unnamed person'}</span>
                            <span className="inline-flex items-center gap-0.5 text-xs">
                              Open in Friends
                              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTogglePerson(story, person.id)}
                            aria-label={`Unlink ${person.name || 'person'}`}
                            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center text-[var(--color-ink-muted)]"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      type="text"
                      aria-label="Add or link person to story"
                      value={draftName}
                      onChange={(e) =>
                        setNewPersonNameByStory((prev) => ({
                          ...prev,
                          [story.id]: e.target.value,
                        }))
                      }
                      placeholder="Link a person by name"
                      className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!draftName.trim()}
                      onClick={() => {
                        const existing = people.find(
                          (p) =>
                            p.name.trim().toLowerCase() ===
                            draftName.trim().toLowerCase()
                        );
                        if (existing) {
                          if (!story.personIds.includes(existing.id)) {
                            handleTogglePerson(story, existing.id);
                          }
                        } else {
                          onCreateAndLinkPerson(story.id, draftName.trim());
                        }
                        setNewPersonNameByStory((prev) => ({
                          ...prev,
                          [story.id]: '',
                        }));
                      }}
                      className="min-h-[44px] rounded-xl bg-[var(--color-accent-soft)] px-3.5 text-xs font-semibold text-[var(--color-accent)] disabled:opacity-40"
                    >
                      Add
                    </button>
                  </div>

                  {matches.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs text-[var(--color-ink-muted)]">
                        Existing people:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {matches.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              if (!story.personIds.includes(m.id)) {
                                handleTogglePerson(story, m.id);
                              }
                              setNewPersonNameByStory((prev) => ({
                                ...prev,
                                [story.id]: '',
                              }));
                            }}
                            className="min-h-[40px] rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3 text-xs font-medium text-[var(--color-ink)]"
                          >
                            Link {m.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ───────────────────── Shared People (Friends & Family) ───────────────────── */

interface PeopleSectionProps {
  role: 'friend' | 'family';
  people: PersonEntry[];
  residentPersonIds: string[];
  focusPersonId?: string | null;
  onChangePeople: (next: PersonEntry[]) => void;
}

export function PeopleSection({
  role,
  people,
  residentPersonIds,
  focusPersonId,
  onChangePeople,
}: PeopleSectionProps) {
  const [newName, setNewName] = useState('');

  useEffect(() => {
    if (focusPersonId) {
      const timer = window.setTimeout(() => {
        const el = document.getElementById(`person-card-${focusPersonId}`);
        el?.scrollIntoView({ behavior: 'auto', block: 'center' });
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [focusPersonId]);

  const filtered = people.filter((p) =>
    role === 'friend' ? p.isFriend : p.isFamily
  );
  const matchingExisting = newName.trim()
    ? findPeopleByName(people, newName).filter((p) =>
        role === 'friend' ? !p.isFriend : !p.isFamily
      )
    : [];

  const handleAddPerson = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const exact = people.find(
      (p) => p.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (exact) {
      onChangePeople(
        people.map((p) =>
          p.id === exact.id
            ? {
                ...p,
                isFriend: role === 'friend' ? true : p.isFriend,
                isFamily: role === 'family' ? true : p.isFamily,
                updatedAt: new Date().toISOString(),
              }
            : p
        )
      );
      setNewName('');
      return;
    }
    const id = `person-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    onChangePeople([
      ...people,
      createEmptyPerson(id, trimmed, {
        isFriend: role === 'friend',
        isFamily: role === 'family',
      }),
    ]);
    setNewName('');
  };

  const handleUpdate = (id: string, patch: Partial<PersonEntry>) => {
    onChangePeople(
      people.map((p) =>
        p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
      )
    );
  };

  return (
    <div className="space-y-4 border-t border-[var(--color-hairline)] pt-5">
      <h3 className="text-sm font-semibold text-[var(--color-ink)]">
        {role === 'friend' ? 'People in Friends' : 'People in Family'}
      </h3>

      <div className="flex gap-2">
        <input
          type="text"
          aria-label={role === 'friend' ? 'Add friend name' : 'Add family member name'}
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAddPerson();
            }
          }}
          placeholder="Name"
          className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-[0.9375rem] text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
        />
        <button
          type="button"
          disabled={!newName.trim()}
          onClick={handleAddPerson}
          className="min-h-[48px] rounded-xl bg-[var(--color-accent-soft)] px-4 text-xs font-semibold text-[var(--color-accent)] disabled:opacity-40"
        >
          Add
        </button>
      </div>

      {matchingExisting.length > 0 && (
        <div className="space-y-1.5 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] p-3">
          <p className="text-xs text-[var(--color-ink-muted)]">
            Already in their profile — link without duplicating:
          </p>
          <div className="flex flex-wrap gap-2">
            {matchingExisting.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  handleUpdate(m.id, {
                    isFriend: role === 'friend' ? true : m.isFriend,
                    isFamily: role === 'family' ? true : m.isFamily,
                  });
                  setNewName('');
                }}
                className="min-h-[40px] rounded-xl bg-[var(--color-surface)] px-3 text-xs font-medium text-[var(--color-accent)] underline underline-offset-4"
              >
                Use {m.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="text-xs text-[var(--color-ink-muted)]">
          No {role === 'friend' ? 'friends' : 'family members'} added yet.
        </p>
      ) : (
        <div className="space-y-3">
          {filtered.map((person) => (
            <div
              key={person.id}
              id={`person-card-${person.id}`}
              className={`space-y-2.5 rounded-2xl border p-4 ${
                focusPersonId === person.id
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/30'
                  : 'border-[var(--color-hairline)] bg-[var(--color-surface)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[0.9375rem] font-semibold text-[var(--color-ink)]">
                    {person.name.trim() || 'Unnamed person'}
                  </p>
                  <p className="text-xs text-[var(--color-ink-muted)]">
                    {getPersonSubtitle(person, residentPersonIds)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleUpdate(person.id, {
                      isFriend: role === 'friend' ? false : person.isFriend,
                      isFamily: role === 'family' ? false : person.isFamily,
                    })
                  }
                  aria-label={`Remove ${person.name || 'person'} from ${role === 'friend' ? 'Friends' : 'Family'}`}
                  className="inline-flex min-h-[40px] items-center px-2 text-xs text-[var(--color-ink-muted)] hover:text-[var(--color-danger)]"
                >
                  Remove
                </button>
              </div>

              <input
                type="text"
                aria-label={`${person.name || 'Person'} name`}
                value={person.name}
                onChange={(e) => handleUpdate(person.id, { name: e.target.value })}
                placeholder="Name"
                className="min-h-[44px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
              />
              <textarea
                rows={2}
                aria-label={`About ${person.name || 'person'}`}
                value={person.note}
                onChange={(e) => handleUpdate(person.id, { note: e.target.value })}
                placeholder="Who they are or what matters between them"
                className="w-full resize-y rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 py-2 text-sm leading-relaxed text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ───────────────────── Residence Household Link ───────────────────── */

interface ResidenceHouseholdSectionProps {
  people: PersonEntry[];
  residentPersonIds: string[];
  onChangeResidents: (nextIds: string[]) => void;
  onCreateAndLinkResident: (name: string) => void;
  onOpenPerson: (personId: string) => void;
}

export function ResidenceHouseholdSection({
  people,
  residentPersonIds,
  onChangeResidents,
  onCreateAndLinkResident,
  onOpenPerson,
}: ResidenceHouseholdSectionProps) {
  const [nameInput, setNameInput] = useState('');
  const linkedPeople = residentPersonIds
    .map((id) => people.find((p) => p.id === id))
    .filter(Boolean) as PersonEntry[];
  const availablePeople = people.filter((p) => !residentPersonIds.includes(p.id));

  const handleLinkByName = () => {
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    const match = people.find(
      (p) => p.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (match) {
      if (!residentPersonIds.includes(match.id)) {
        onChangeResidents([...residentPersonIds, match.id]);
      }
    } else {
      onCreateAndLinkResident(trimmed);
    }
    setNameInput('');
  };

  return (
    <div className="space-y-3 border-t border-[var(--color-hairline)] pt-5">
      <h3 className="text-sm font-semibold text-[var(--color-ink)]">
        Who lives with them?
      </h3>

      {linkedPeople.length > 0 && (
        <div className="space-y-1.5">
          {linkedPeople.map((person) => (
            <div
              key={person.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3 py-1"
            >
              <button
                type="button"
                onClick={() => onOpenPerson(person.id)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-between gap-2 text-left text-sm font-medium text-[var(--color-accent)]"
              >
                <span>{person.name.trim() || 'Unnamed person'}</span>
                <span className="inline-flex items-center gap-0.5 text-xs">
                  Open in Friends
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onChangeResidents(residentPersonIds.filter((id) => id !== person.id))
                }
                aria-label={`Unlink ${person.name || 'person'} from residence`}
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center text-[var(--color-ink-muted)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      {availablePeople.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs text-[var(--color-ink-muted)]">
            Link someone already in their profile:
          </p>
          <div className="flex flex-wrap gap-2">
            {availablePeople.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onChangeResidents([...residentPersonIds, p.id])}
                className="min-h-[44px] rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-subtle)]"
              >
                Link {p.name.trim() || 'Unnamed person'}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <input
          type="text"
          aria-label="Someone else living with them"
          value={nameInput}
          onChange={(e) => setNameInput(e.target.value)}
          placeholder="Someone else (name)"
          className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
        />
        <button
          type="button"
          disabled={!nameInput.trim()}
          onClick={handleLinkByName}
          className="min-h-[48px] rounded-xl bg-[var(--color-accent-soft)] px-4 text-xs font-semibold text-[var(--color-accent)] disabled:opacity-40"
        >
          Link
        </button>
      </div>
    </div>
  );
}

/* ───────────────────── Behaviour Tags + Quiet Texter Banner ───────────────────── */

interface BehaviourTagsSectionProps {
  tags: string[];
  textingPref: TextingPreference;
  onChangeTagsAndPref: (nextTags: string[], nextPref: TextingPreference) => void;
  onOpenHowTheyText: () => void;
}

export function BehaviourTagsSection({
  tags,
  textingPref,
  onChangeTagsAndPref,
  onOpenHowTheyText,
}: BehaviourTagsSectionProps) {
  const [tagDraft, setTagDraft] = useState('');
  const hasQuiet = hasQuietTexterTag(tags);
  const showBanner =
    hasQuiet &&
    textingPref.quietTexterDecision === 'none' &&
    textingPref.source !== 'manual';

  const handleAddTag = (raw: string) => {
    const clean = normalizeTag(raw);
    if (!clean) return;
    if (tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setTagDraft('');
      return;
    }
    onChangeTagsAndPref([...tags, clean], textingPref);
    setTagDraft('');
  };

  return (
    <div className="space-y-3 border-t border-[var(--color-hairline)] pt-5">
      <h3 className="text-sm font-semibold text-[var(--color-ink)]">
        Personality tags
      </h3>

      <div className="flex gap-2">
        <input
          type="text"
          aria-label="Add personality tag"
          value={tagDraft}
          onChange={(e) => setTagDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAddTag(tagDraft);
            }
          }}
          placeholder="Add a tag"
          className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-[0.9375rem] text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
        />
        <button
          type="button"
          disabled={!tagDraft.trim()}
          onClick={() => handleAddTag(tagDraft)}
          className="min-h-[48px] rounded-xl bg-[var(--color-accent-soft)] px-4 text-xs font-semibold text-[var(--color-accent)] disabled:opacity-40"
        >
          Add
        </button>
      </div>

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => {
                const { nextTags, nextPref } = removeBehaviourTag(
                  tags,
                  tag,
                  textingPref
                );
                onChangeTagsAndPref(nextTags, nextPref);
              }}
              aria-label={`Remove tag ${tag}`}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3 text-xs font-medium text-[var(--color-ink)]"
            >
              <span>{tag}</span>
              <X className="h-3.5 w-3.5 text-[var(--color-ink-muted)]" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}

      {showBanner && (
        <div
          role="region"
          aria-label="Quiet texter suggestion"
          className="space-y-2.5 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] p-3.5"
        >
          <p className="text-xs leading-relaxed text-[var(--color-ink)]">
            <span className="font-semibold">quiet texter</span> can update{' '}
            <span className="font-medium">How they text</span>: Texts first · Sometimes → Rarely.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                onChangeTagsAndPref(
                  tags,
                  applyQuietTexterDecision(textingPref, 'keep-only')
                )
              }
              className="min-h-[44px] rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-xs font-medium text-[var(--color-ink)]"
            >
              Keep tag only
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeTagsAndPref(
                  tags,
                  applyQuietTexterDecision(textingPref, 'approved')
                )
              }
              className="min-h-[44px] rounded-xl bg-[var(--color-accent-soft)] px-3.5 text-xs font-semibold text-[var(--color-accent)]"
            >
              Also change to Rarely
            </button>
          </div>
          <button
            type="button"
            onClick={onOpenHowTheyText}
            className="inline-flex min-h-[40px] items-center gap-0.5 text-xs font-medium text-[var(--color-ink-muted)] underline underline-offset-4"
          >
            <span>Open How they text</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {hasQuiet && !showBanner && (
        <button
          type="button"
          onClick={onOpenHowTheyText}
          className="inline-flex min-h-[40px] items-center gap-1 text-xs font-medium text-[var(--color-ink-muted)] underline underline-offset-4"
        >
          <span>
            Texts first · {getTextsFirstLabel(textingPref.textsFirst)}
            {getTextsFirstCredit(textingPref)
              ? ` (${getTextsFirstCredit(textingPref)})`
              : ''}
          </span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/* ───────────────────── How They Text Preference ───────────────────── */

interface HowTheyTextSectionProps {
  tags: string[];
  textingPref: TextingPreference;
  onChangeTextingPref: (next: TextingPreference) => void;
}

const TEXTS_FIRST_OPTIONS: Array<{ value: TextsFirstValue; label: string }> = [
  { value: 'rarely', label: 'Rarely' },
  { value: 'sometimes', label: 'Sometimes' },
  { value: 'often', label: 'Often' },
];

export function HowTheyTextSection({
  tags,
  textingPref,
  onChangeTextingPref,
}: HowTheyTextSectionProps) {
  const hasQuiet = hasQuietTexterTag(tags);
  const credit = getTextsFirstCredit(textingPref);
  const showBanner =
    hasQuiet &&
    textingPref.quietTexterDecision === 'none' &&
    textingPref.source !== 'manual';

  return (
    <div className="space-y-3 border-t border-[var(--color-hairline)] pt-5">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-[var(--color-ink)]">
          Texts first
        </h3>
        {credit && (
          <span className="text-xs font-medium text-[var(--color-ink-muted)]">
            {credit}
          </span>
        )}
      </div>

      <div
        role="radiogroup"
        aria-label="How often they text first"
        className="grid grid-cols-3 gap-2"
      >
        {TEXTS_FIRST_OPTIONS.map((opt) => {
          const active = textingPref.textsFirst === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() =>
                onChangeTextingPref(
                  applyManualTextsFirst(textingPref, opt.value, hasQuiet)
                )
              }
              className={`min-h-[48px] rounded-xl border px-3 text-sm font-medium transition-colors ${
                active
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'border-[var(--color-hairline)] bg-[var(--color-surface)] text-[var(--color-ink)]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {showBanner && (
        <div
          role="region"
          aria-label="Quiet texter suggestion"
          className="space-y-2.5 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] p-3.5"
        >
          <p className="text-xs leading-relaxed text-[var(--color-ink)]">
            <span className="font-semibold">quiet texter</span> is in Behaviour.
            Switch Texts first from Sometimes to Rarely?
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                onChangeTextingPref(
                  applyQuietTexterDecision(textingPref, 'keep-only')
                )
              }
              className="min-h-[44px] rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-xs font-medium text-[var(--color-ink)]"
            >
              Keep tag only
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeTextingPref(
                  applyQuietTexterDecision(textingPref, 'approved')
                )
              }
              className="min-h-[44px] rounded-xl bg-[var(--color-accent-soft)] px-3.5 text-xs font-semibold text-[var(--color-accent)]"
            >
              Also change to Rarely
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ───────────────────── Family Visits & Regular Interests -> Routine ───────────────────── */

interface LinkedRoutineEntriesSectionProps {
  heading: string;
  addLabel: string;
  titlePlaceholder: string;
  entries: LinkedRoutineEntry[];
  shifts: RoutineShift[];
  onChangeEntries: (next: LinkedRoutineEntry[]) => void;
  onOpenRoutineForEntry: (entry: LinkedRoutineEntry) => void;
}

export function LinkedRoutineEntriesSection({
  heading,
  addLabel,
  titlePlaceholder,
  entries,
  shifts,
  onChangeEntries,
  onOpenRoutineForEntry,
}: LinkedRoutineEntriesSectionProps) {
  const handleAdd = () => {
    const id = `entry-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    onChangeEntries([...entries, createEmptyLinkedEntry(id)]);
  };

  const handleUpdate = (id: string, patch: Partial<LinkedRoutineEntry>) => {
    onChangeEntries(
      entries.map((item) =>
        item.id === id ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item
      )
    );
  };

  return (
    <div className="space-y-3 border-t border-[var(--color-hairline)] pt-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[var(--color-ink)]">{heading}</h3>
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-[var(--color-accent)] hover:bg-[var(--color-surface-subtle)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{addLabel}</span>
        </button>
      </div>

      {entries.length > 0 && (
        <div className="space-y-3">
          {entries.map((entry) => {
            const linkedShift = entry.routineShiftId
              ? shifts.find((s) => s.id === entry.routineShiftId)
              : undefined;
            return (
              <div
                key={entry.id}
                className="space-y-2.5 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-3.5"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label={`${heading} title`}
                    value={entry.title}
                    onChange={(e) =>
                      handleUpdate(entry.id, { title: e.target.value })
                    }
                    placeholder={titlePlaceholder}
                    className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onChangeEntries(entries.filter((item) => item.id !== entry.id))
                    }
                    aria-label="Remove entry"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--color-ink-muted)] hover:text-[var(--color-danger)]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <input
                  type="text"
                  aria-label="Entry detail"
                  value={entry.detail}
                  onChange={(e) =>
                    handleUpdate(entry.id, { detail: e.target.value })
                  }
                  placeholder="Optional note"
                  className="min-h-[44px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                />

                <button
                  type="button"
                  onClick={() => onOpenRoutineForEntry(entry)}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-1 text-xs font-semibold text-[var(--color-accent)] underline underline-offset-4"
                >
                  <span>
                    {linkedShift
                      ? `Routine · ${formatShiftSummary(linkedShift)}`
                      : 'Open in Routines'}
                  </span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
