import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import {
  GUIDED_TOPIC_ORDER,
  OPTIONAL_TOPIC_ORDER,
  TOPIC_DEFINITIONS,
  type EditableTopicId,
} from '../constants/topics';
import type {
  AcceptedProfile,
  CharacterDraft,
  CustomDetail,
  HelperTextSpan,
  PendingEdits,
} from '../types/companion';
import {
  getCharacterSummary,
  getTopicSummary,
} from '../utils/companionLogic';
import { CustomDetailsSection } from './CustomDetailsSection';

interface EditDetailsViewProps {
  mode: 'creation' | 'active';
  draft: CharacterDraft | null;
  activeProfile: AcceptedProfile | null;
  pendingEdits: PendingEdits;
  focusSection: 'guided' | 'optional';
  focusDetailId?: string | null;
  onBack: () => void;
  onSkip?: () => void;
  onOpenTopic: (topicId: EditableTopicId) => void;
  onStartChatting?: () => void;
  onOpenPrototype: () => void;
  onOpenAddDetail?: () => void;
  onOpenSearch?: () => void;
  ideasStatus?: 'idle' | 'working' | 'ready';
  ideasHeld?: boolean;
  onUpdateCustomDetail?: (detailId: string, patch: Partial<CustomDetail>) => void;
  onRemoveCustomDetail?: (detailId: string) => void;
  onAddDetailWithText?: (fieldName: string, text: string) => void;
  onRequestKeepsakeIdeas?: () => void;
  onCancelKeepsakeIdeas?: () => void;
  onOpenPerson?: (personId: string) => void;
  onSeeDetailPassage?: (
    detail: CustomDetail,
    quote: string,
    span: HelperTextSpan | null
  ) => void;
}

export function EditDetailsView({
  mode,
  draft,
  activeProfile,
  pendingEdits,
  focusSection,
  focusDetailId = null,
  onBack,
  onSkip,
  onOpenTopic,
  onStartChatting,
  onOpenPrototype,
  onOpenAddDetail,
  onOpenSearch,
  ideasStatus = 'idle',
  ideasHeld = false,
  onUpdateCustomDetail,
  onRemoveCustomDetail,
  onAddDetailWithText,
  onRequestKeepsakeIdeas,
  onCancelKeepsakeIdeas,
  onOpenPerson,
  onSeeDetailPassage,
}: EditDetailsViewProps) {
  const optionalHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focusSection === 'optional' && optionalHeadingRef.current) {
      optionalHeadingRef.current.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  }, [focusSection]);

  const charSource =
    mode === 'active'
      ? activeProfile
      : draft;

  const topicMap =
    mode === 'active'
      ? activeProfile?.topics ?? {}
      : draft?.topics ?? {};

  const activityList =
    mode === 'active'
      ? activeProfile?.activities ?? []
      : draft?.activities ?? [];

  const shiftList =
    mode === 'active'
      ? activeProfile?.shifts ?? []
      : draft?.shifts ?? [];

  const summaryExtras = {
    people: mode === 'active' ? activeProfile?.people ?? [] : draft?.people ?? [],
    stories: mode === 'active' ? activeProfile?.stories ?? [] : draft?.stories ?? [],
    residentPersonIds:
      mode === 'active'
        ? activeProfile?.residentPersonIds ?? []
        : draft?.residentPersonIds ?? [],
    height: mode === 'active' ? activeProfile?.height : draft?.height,
    marks: mode === 'active' ? activeProfile?.marks ?? [] : draft?.marks ?? [],
    behaviourTags:
      mode === 'active'
        ? activeProfile?.behaviourTags ?? []
        : draft?.behaviourTags ?? [],
    textingPref: mode === 'active' ? activeProfile?.textingPref : draft?.textingPref,
    familyEntries:
      mode === 'active'
        ? activeProfile?.familyEntries ?? []
        : draft?.familyEntries ?? [],
    interestEntries:
      mode === 'active'
        ? activeProfile?.interestEntries ?? []
        : draft?.interestEntries ?? [],
    appearance: mode === 'active' ? activeProfile?.appearance : draft?.appearance,
  };

  const customDetails =
    mode === 'active'
      ? activeProfile?.customDetails ?? []
      : draft?.customDetails ?? [];

  const hasPendingCharacter = mode === 'active' && Boolean(pendingEdits.character);
  const pendingTopicSet = new Set<keyof typeof pendingEdits.topics>(
    mode === 'active'
      ? (Object.keys(pendingEdits.topics) as Array<keyof typeof pendingEdits.topics>)
      : []
  );
  if (mode === 'active' && pendingEdits.activities !== undefined) {
    pendingTopicSet.add('career');
  }
  if (mode === 'active' && pendingEdits.shifts !== undefined) {
    pendingTopicSet.add('routines');
  }
  const pendingTopicIds = Array.from(pendingTopicSet);

  return (
    <div className="pt-safe pb-safe mx-auto flex min-h-[100dvh] w-full max-w-[460px] flex-col">
      <header className="sticky top-0 z-20 flex min-h-[56px] items-center justify-between gap-2 border-b border-[var(--color-hairline)] bg-[var(--color-canvas)]/95 px-2 backdrop-blur-sm">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="inline-flex min-h-[48px] min-w-[48px] items-center gap-0.5 rounded-xl px-2 text-sm font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-subtle)]"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          <span>Back</span>
        </button>

        <h1 className="truncate text-base font-semibold tracking-tight text-[var(--color-ink)]">
          Edit details
        </h1>

        <div className="flex items-center justify-end">
          {onOpenSearch && (
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search profile"
              className="inline-flex min-h-[48px] min-w-[44px] items-center justify-center rounded-xl text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)]"
            >
              <Search className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          )}
          {onOpenAddDetail && (
            <button
              type="button"
              onClick={onOpenAddDetail}
              aria-label="Add a detail"
              className="inline-flex min-h-[48px] min-w-[44px] items-center justify-center rounded-xl text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)]"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          {mode === 'creation' && onSkip && (
            <button
              type="button"
              onClick={onSkip}
              aria-label="Skip to chatting"
              className="inline-flex min-h-[48px] items-center justify-end rounded-xl px-2 text-sm font-medium text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)]"
            >
              Skip
            </button>
          )}
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-7 px-5 pt-6 pb-28">
        {mode === 'active' && (hasPendingCharacter || pendingTopicIds.length > 0) && (
          <section className="space-y-2" aria-labelledby="unfinished-edits-heading">
            <h2
              id="unfinished-edits-heading"
              className="text-sm font-semibold text-[var(--color-caution)]"
            >
              Unfinished edits
            </h2>
            <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
              Saved privately on this phone. Chat keeps using your saved profile until you
              tap Save.
            </p>
            <div className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
              {hasPendingCharacter && (
                <button
                  type="button"
                  onClick={() => onOpenTopic('character')}
                  className="flex min-h-[60px] w-full items-center justify-between gap-4 py-2.5 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
                >
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium text-[var(--color-ink)]">
                      Character
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-[var(--color-caution)]">
                      Draft waiting to save
                    </span>
                  </span>
                  <ChevronRight
                    className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
                    aria-hidden="true"
                  />
                </button>
              )}
              {pendingTopicIds.map((topicId) => (
                <button
                  key={topicId}
                  type="button"
                  onClick={() => onOpenTopic(topicId)}
                  className="flex min-h-[60px] w-full items-center justify-between gap-4 py-2.5 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
                >
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium text-[var(--color-ink)]">
                      {TOPIC_DEFINITIONS[topicId].title}
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-[var(--color-caution)]">
                      Draft waiting to save
                    </span>
                  </span>
                  <ChevronRight
                    className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-2" aria-labelledby="guided-topics-heading">
          <h2
            id="guided-topics-heading"
            className="text-sm font-semibold text-[var(--color-ink)]"
          >
            Core topics
          </h2>
          <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
            Open any topic directly in any order. Everything except a name is optional.
          </p>
          <div className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
            <button
              type="button"
              onClick={() => onOpenTopic('character')}
              className="flex min-h-[64px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
            >
              <span className="min-w-0">
                <span className="block text-[15px] font-medium text-[var(--color-ink)]">
                  Character
                </span>
                <span className="mt-0.5 block truncate text-[13px] text-[var(--color-ink-muted)]">
                  {getCharacterSummary(charSource)}
                </span>
              </span>
              <ChevronRight
                className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
                aria-hidden="true"
              />
            </button>

            {GUIDED_TOPIC_ORDER.map((id) => {
              const def = TOPIC_DEFINITIONS[id];
              const hasPending = mode === 'active' && Boolean(pendingEdits.topics[id]);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onOpenTopic(id)}
                  className="flex min-h-[64px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
                >
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium text-[var(--color-ink)]">
                      {def.title}
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-[var(--color-ink-muted)]">
                      {hasPending
                        ? `Draft saved · ${getTopicSummary(id, topicMap[id], activityList, shiftList, summaryExtras)}`
                        : getTopicSummary(id, topicMap[id], activityList, shiftList, summaryExtras)}
                    </span>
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

        <section className="space-y-2" aria-labelledby="optional-topics-heading">
          <h2
            id="optional-topics-heading"
            ref={optionalHeadingRef}
            className="scroll-mt-20 text-sm font-semibold text-[var(--color-ink)]"
          >
            Optional topics
          </h2>
          <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
            Explore these in any order, skip any of them, or come back later.
          </p>
          <div className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
            {OPTIONAL_TOPIC_ORDER.map((id) => {
              const def = TOPIC_DEFINITIONS[id];
              const hasPending =
                mode === 'active' &&
                (Boolean(pendingEdits.topics[id]) ||
                  (id === 'career' && pendingEdits.activities !== undefined) ||
                  (id === 'routines' && pendingEdits.shifts !== undefined));
              const summary = getTopicSummary(
                id,
                topicMap[id],
                activityList,
                shiftList,
                summaryExtras
              );
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onOpenTopic(id)}
                  className="flex min-h-[64px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
                >
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium text-[var(--color-ink)]">
                      {def.title}
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-[var(--color-ink-muted)] tabular-nums">
                      {hasPending ? `Draft saved · ${summary}` : summary}
                    </span>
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

        {onUpdateCustomDetail &&
          onRemoveCustomDetail &&
          onAddDetailWithText &&
          onRequestKeepsakeIdeas &&
          onCancelKeepsakeIdeas &&
          onOpenPerson &&
          onSeeDetailPassage && (
            <CustomDetailsSection
              details={customDetails}
              people={summaryExtras.people}
              focusDetailId={focusDetailId}
              ideasStatus={ideasStatus}
              ideasHeld={ideasHeld}
              onUpdateDetail={onUpdateCustomDetail}
              onRemoveDetail={onRemoveCustomDetail}
              onAddDetailWithText={onAddDetailWithText}
              onRequestKeepsakeIdeas={onRequestKeepsakeIdeas}
              onCancelKeepsakeIdeas={onCancelKeepsakeIdeas}
              onOpenPerson={onOpenPerson}
              onSeePassage={onSeeDetailPassage}
            />
          )}

        {mode === 'creation' && onStartChatting && (
          <div className="pt-1">
            <button
              type="button"
              onClick={onStartChatting}
              className="flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-[var(--color-accent)] px-6 text-base font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)]"
            >
              Start chatting
            </button>
          </div>
        )}

        <footer className="mt-auto flex items-center justify-between gap-4 pt-2">
          <span className="text-xs text-[var(--color-ink-muted)]">
            Character and 11 topics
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
