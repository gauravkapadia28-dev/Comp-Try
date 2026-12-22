import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import {
  TOPIC_DEFINITIONS,
  type TopicId,
} from '../constants/topics';
import type {
  CareerActivity,
  HeightEntry,
  HelperCorrectionRecord,
  LinkedRoutineEntry,
  PersonEntry,
  PhysicalMark,
  RoutineShift,
  StoryEvent,
  TextingPreference,
  TopicData,
} from '../types/companion';
import {
  getNextGuidedTopic,
  getWordLimitStatus,
} from '../utils/companionLogic';
import { fitTextareaHeight } from '../utils/autoGrow';
import { createDefaultTextingPreference } from '../utils/profileLogic';
import { CareerActivitiesSection } from './CareerActivitiesSection';
import { RoutineShiftsSection } from './RoutineShiftsSection';
import {
  BehaviourTagsSection,
  HowTheyTextSection,
  LinkedRoutineEntriesSection,
  PeopleSection,
  PhysicalFeaturesSection,
  ResidenceHouseholdSection,
  StoriesSection,
} from './TopicSharedSections';

interface TopicEditorViewProps {
  topicId: TopicId;
  mode: 'creation-guided' | 'creation-direct' | 'active-edit';
  data: TopicData;
  lastValidValues: { primary: string; d1: string; d2: string; d3: string };
  hasPendingPrivateDraft: boolean;
  saveError: string | null;
  limitError: string | null;
  onChangeField: (field: 'primary' | 'd1' | 'd2' | 'd3', value: string) => void;
  onUndoField: (field: 'primary' | 'd1' | 'd2' | 'd3') => void;
  onToggleDetail: (key: 'd1' | 'd2' | 'd3') => void;
  onRetrySave: () => void;
  onBack: () => void;
  onSkip: () => void;
  onNextOrDone: () => void;
  onStartChatting?: () => void;
  onSaveActive?: () => void;
  onCancelActive?: () => void;
  onOpenEditDetails?: () => void;
  onOpenPrototype: () => void;
  activities?: CareerActivity[];
  shifts?: RoutineShift[];
  helperCorrections?: HelperCorrectionRecord[];
  focusActivityId?: string | null;
  focusShiftId?: string | null;
  onAddActivity?: () => string;
  onUpdateActivity?: (
    id: string,
    patch: Partial<Pick<CareerActivity, 'title' | 'whatItsLike' | 'whatNext'>>
  ) => void;
  onRemoveActivity?: (id: string) => void;
  onOpenHoursForActivity?: (activityId: string) => void;
  onAddShift?: () => string;
  onUpdateShift?: (
    id: string,
    patch: Partial<
      Pick<RoutineShift, 'activityId' | 'label' | 'dayOfWeek' | 'startTime' | 'endTime' | 'note'>
    >
  ) => void;
  onRemoveShift?: (id: string) => void;
  // Pass 5 shared profile state & routes
  appearance?: string;
  people?: PersonEntry[];
  stories?: StoryEvent[];
  residentPersonIds?: string[];
  height?: HeightEntry;
  marks?: PhysicalMark[];
  behaviourTags?: string[];
  textingPref?: TextingPreference;
  familyEntries?: LinkedRoutineEntry[];
  interestEntries?: LinkedRoutineEntry[];
  focusId?: string | null;
  onOpenAddDetail?: () => void;
  onOpenSearch?: () => void;
  onChangeAppearance?: (value: string) => void;
  onChangeHeight?: (next: HeightEntry) => void;
  onChangeMarks?: (next: PhysicalMark[]) => void;
  onChangeStories?: (next: StoryEvent[]) => void;
  onChangePeople?: (next: PersonEntry[]) => void;
  onChangeResidents?: (nextIds: string[]) => void;
  onChangeTagsAndPref?: (nextTags: string[], nextPref: TextingPreference) => void;
  onChangeTextingPref?: (next: TextingPreference) => void;
  onChangeFamilyEntries?: (next: LinkedRoutineEntry[]) => void;
  onChangeInterestEntries?: (next: LinkedRoutineEntry[]) => void;
  onOpenMeetingInLifeStory?: () => void;
  onOpenStory?: (storyId: string) => void;
  onOpenPerson?: (personId: string) => void;
  onCreateAndLinkPersonInStory?: (storyId: string, name: string) => void;
  onCreateAndLinkResident?: (name: string) => void;
  onOpenHowTheyText?: () => void;
  onOpenRoutineForEntry?: (
    kind: 'family' | 'interest',
    entry: LinkedRoutineEntry
  ) => void;
}

export function TopicEditorView({
  topicId,
  mode,
  data,
  lastValidValues,
  hasPendingPrivateDraft,
  saveError,
  limitError,
  onChangeField,
  onUndoField,
  onToggleDetail,
  onRetrySave,
  onBack,
  onSkip,
  onNextOrDone,
  onStartChatting,
  onSaveActive,
  onCancelActive,
  onOpenEditDetails,
  onOpenPrototype,
  activities = [],
  shifts = [],
  helperCorrections = [],
  focusActivityId = null,
  focusShiftId = null,
  onAddActivity,
  onUpdateActivity,
  onRemoveActivity,
  onOpenHoursForActivity,
  onAddShift,
  onUpdateShift,
  onRemoveShift,
  appearance = '',
  people = [],
  stories = [],
  residentPersonIds = [],
  height,
  marks = [],
  behaviourTags = [],
  textingPref,
  familyEntries = [],
  interestEntries = [],
  focusId = null,
  onOpenAddDetail,
  onOpenSearch,
  onChangeAppearance,
  onChangeHeight,
  onChangeMarks,
  onChangeStories,
  onChangePeople,
  onChangeResidents,
  onChangeTagsAndPref,
  onChangeTextingPref,
  onChangeFamilyEntries,
  onChangeInterestEntries,
  onOpenMeetingInLifeStory,
  onOpenStory,
  onOpenPerson,
  onCreateAndLinkPersonInStory,
  onCreateAndLinkResident,
  onOpenHowTheyText,
  onOpenRoutineForEntry,
}: TopicEditorViewProps) {
  const def = TOPIC_DEFINITIONS[topicId];
  const primaryRef = useRef<HTMLTextAreaElement>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const isGuided = mode === 'creation-guided';
  const isCreation = mode === 'creation-guided' || mode === 'creation-direct';
  const nextGuidedId = isGuided ? getNextGuidedTopic(topicId) : null;

  const primaryLimitStatus = def.primaryMaxWords
    ? getWordLimitStatus(data.primary, def.primaryMaxWords)
    : null;

  useEffect(() => {
    const el = primaryRef.current;
    if (!el) return;
    fitTextareaHeight(el, 108);
  }, [data.primary, topicId]);

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Clipboard blocked in restricted frames; keep text editable
    }
  };

  const handleInsertQuickLabel = (label: string) => {
    const current = data.primary.trim();
    const nextValue = current ? `${data.primary}${data.primary.endsWith(' ') ? '' : ', '}${label}` : label;
    onChangeField('primary', nextValue);
  };

  const detailSummary = (key: 'd1' | 'd2' | 'd3', fallback: string) => {
    const text = data[key].trim();
    if (!text) return fallback;
    return text.length > 56 ? `${text.slice(0, 56).trim()}…` : text;
  };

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
          {def.title}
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
          {isCreation ? (
            <button
              type="button"
              onClick={onSkip}
              aria-label="Skip this topic"
              className="inline-flex min-h-[48px] items-center justify-end rounded-xl px-2 text-sm font-medium text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)]"
            >
              Skip
            </button>
          ) : (
            <button
              type="button"
              onClick={onCancelActive}
              aria-label="Cancel edit"
              className="inline-flex min-h-[48px] items-center justify-end rounded-xl px-2 text-sm font-medium text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)]"
            >
              Cancel
            </button>
          )}
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-6 px-5 pt-6 pb-28">
        {saveError && (
          <div
            role="alert"
            className="rounded-2xl border border-[#E6CACA] bg-[var(--color-danger-soft)] p-4"
          >
            <p className="text-sm font-medium text-[var(--color-danger)]">
              {saveError}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onRetrySave}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[var(--color-danger)] px-5 text-sm font-semibold text-white"
              >
                Retry
              </button>
              <span className="text-xs text-[var(--color-danger)]/90">
                Your latest text is still on screen.
              </span>
            </div>
          </div>
        )}

        {mode === 'active-edit' && hasPendingPrivateDraft && (
          <p className="text-xs leading-relaxed text-[var(--color-caution)]">
            {topicId === 'routines'
              ? 'Editing private draft — Today and Chat keep using the last saved shift until you tap Save. Leaving with Back keeps this draft on their page.'
              : 'Editing private draft — Chat keeps using the last saved answer until you tap Save. Leaving with Back keeps this draft on their page.'}
          </p>
        )}

        {limitError && (
          <div
            role="alert"
            className="rounded-2xl border border-[#E6CACA] bg-[var(--color-danger-soft)] px-4 py-3 text-xs font-medium text-[var(--color-danger)]"
          >
            {limitError}
          </div>
        )}

        {/* Primary PRD first question (Physical Features uses shared appearance/height/marks above) */}
        {topicId !== 'physical-features' && (
        <section className="space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <label
              htmlFor={`topic-${topicId}-primary`}
              className="text-sm font-semibold text-[var(--color-ink)]"
            >
              {def.question}
            </label>
            {primaryLimitStatus && (
              <span
                id={`topic-${topicId}-primary-count`}
                className={`text-xs font-medium tabular-nums shrink-0 ${
                  primaryLimitStatus.isOverLimit
                    ? 'text-[var(--color-danger)]'
                    : 'text-[var(--color-ink-muted)]'
                }`}
              >
                {primaryLimitStatus.wordCount} / {primaryLimitStatus.limit}
              </span>
            )}
          </div>

          <textarea
            ref={primaryRef}
            id={`topic-${topicId}-primary`}
            value={data.primary}
            onChange={(e) => onChangeField('primary', e.target.value)}
            placeholder={def.placeholder}
            rows={4}
            aria-invalid={primaryLimitStatus?.isOverLimit ?? false}
            className={`w-full resize-none rounded-2xl border bg-[var(--color-surface)] px-4 py-3.5 text-[0.9688rem] leading-[1.6] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 transition-colors focus:outline-none focus-visible:outline-none ${
              primaryLimitStatus?.isOverLimit
                ? 'border-[var(--color-danger)] focus-visible:ring-2 focus-visible:ring-[var(--color-danger)]/35'
                : 'border-[var(--color-hairline)] focus:border-[var(--color-accent)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]/25'
            }`}
          />

          {primaryLimitStatus?.isOverLimit && (
            <div
              role="alert"
              className="space-y-3 rounded-2xl border border-[#E6CACA] bg-[var(--color-danger-soft)] p-3.5"
            >
              <p className="text-xs leading-relaxed font-medium text-[var(--color-danger)]">
                {primaryLimitStatus.wordsOver}{' '}
                {primaryLimitStatus.wordsOver === 1 ? 'word' : 'words'} over the{' '}
                {primaryLimitStatus.limit}-word limit. Nothing has been cut.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyText('primary', data.primary)}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[var(--color-surface)] px-4 text-xs font-semibold text-[var(--color-ink)]"
                >
                  {copiedField === 'primary' ? 'Copied' : 'Copy text'}
                </button>
                {data.primary !== lastValidValues.primary && (
                  <button
                    type="button"
                    onClick={() => onUndoField('primary')}
                    className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[var(--color-danger)] px-4 text-xs font-semibold text-white"
                  >
                    Undo change
                  </button>
                )}
              </div>
            </div>
          )}

          {def.quickLabels && (
            <div className="pt-1">
              <p className="mb-2 text-xs text-[var(--color-ink-muted)]">
                Optional ideas (none start selected)
              </p>
              <div className="flex flex-wrap gap-2">
                {def.quickLabels.map((label) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => handleInsertQuickLabel(label)}
                    className="inline-flex min-h-[48px] items-center rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-4 text-sm font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-subtle)]"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
        )}

        {/* Structured editors for Career / Student Life, Routines, and Pass 5 shared topics */}
        {topicId === 'career' &&
          onAddActivity &&
          onUpdateActivity &&
          onRemoveActivity &&
          onOpenHoursForActivity && (
            <CareerActivitiesSection
              activities={activities}
              shifts={shifts}
              focusActivityId={focusActivityId}
              onAddActivity={onAddActivity}
              onUpdateActivity={onUpdateActivity}
              onRemoveActivity={onRemoveActivity}
              onOpenHoursForActivity={onOpenHoursForActivity}
            />
          )}

        {topicId === 'routines' && onAddShift && onUpdateShift && onRemoveShift && (
          <RoutineShiftsSection
            shifts={shifts}
            activities={activities}
            corrections={helperCorrections}
            focusShiftId={focusShiftId}
            onAddShift={onAddShift}
            onUpdateShift={onUpdateShift}
            onRemoveShift={onRemoveShift}
          />
        )}

        {topicId === 'physical-features' &&
          onChangeAppearance &&
          onChangeHeight &&
          onChangeMarks &&
          onOpenStory && (
            <PhysicalFeaturesSection
              appearance={appearance}
              height={height}
              marks={marks}
              stories={stories}
              onChangeAppearance={onChangeAppearance}
              onChangeHeight={onChangeHeight}
              onChangeMarks={onChangeMarks}
              onOpenStory={onOpenStory}
            />
          )}

        {topicId === 'life-story' &&
          onChangeStories &&
          onCreateAndLinkPersonInStory &&
          onOpenPerson && (
            <StoriesSection
              stories={stories}
              people={people}
              focusStoryId={focusId}
              onChangeStories={onChangeStories}
              onCreateAndLinkPerson={onCreateAndLinkPersonInStory}
              onOpenPerson={onOpenPerson}
            />
          )}

        {topicId === 'friends' && onChangePeople && (
          <PeopleSection
            role="friend"
            people={people}
            residentPersonIds={residentPersonIds}
            focusPersonId={focusId}
            onChangePeople={onChangePeople}
          />
        )}

        {topicId === 'family' &&
          onChangePeople &&
          onChangeFamilyEntries &&
          onOpenRoutineForEntry && (
            <>
              <PeopleSection
                role="family"
                people={people}
                residentPersonIds={residentPersonIds}
                focusPersonId={focusId}
                onChangePeople={onChangePeople}
              />
              <LinkedRoutineEntriesSection
                heading="Family visits"
                addLabel="Add visit"
                titlePlaceholder="e.g. Sunday lunch"
                entries={familyEntries}
                shifts={shifts}
                onChangeEntries={onChangeFamilyEntries}
                onOpenRoutineForEntry={(entry) =>
                  onOpenRoutineForEntry('family', entry)
                }
              />
            </>
          )}

        {topicId === 'residence' &&
          onChangeResidents &&
          onCreateAndLinkResident &&
          onOpenPerson && (
            <ResidenceHouseholdSection
              people={people}
              residentPersonIds={residentPersonIds}
              onChangeResidents={onChangeResidents}
              onCreateAndLinkResident={onCreateAndLinkResident}
              onOpenPerson={onOpenPerson}
            />
          )}

        {topicId === 'behaviour' && onChangeTagsAndPref && onOpenHowTheyText && (
          <BehaviourTagsSection
            tags={behaviourTags}
            textingPref={textingPref ?? createDefaultTextingPreference()}
            onChangeTagsAndPref={onChangeTagsAndPref}
            onOpenHowTheyText={onOpenHowTheyText}
          />
        )}

        {topicId === 'how-they-text' && onChangeTextingPref && (
          <HowTheyTextSection
            tags={behaviourTags}
            textingPref={textingPref ?? createDefaultTextingPreference()}
            onChangeTextingPref={onChangeTextingPref}
          />
        )}

        {topicId === 'interests' && onChangeInterestEntries && onOpenRoutineForEntry && (
          <LinkedRoutineEntriesSection
            heading="Regular interests"
            addLabel="Add interest"
            titlePlaceholder="e.g. Evening running"
            entries={interestEntries}
            shifts={shifts}
            onChangeEntries={onChangeInterestEntries}
            onOpenRoutineForEntry={(entry) =>
              onOpenRoutineForEntry('interest', entry)
            }
          />
        )}

        {/* Collapsed in-place detail disclosures (skipped on career/routines which use real structured rows above) */}
        {topicId !== 'career' && topicId !== 'routines' && (
        <section className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
          {def.details.map((detail) => {
            const isOpen = data.openDetail === detail.key;
            const value = data[detail.key];
            const limitStatus = detail.maxWords
              ? getWordLimitStatus(value, detail.maxWords)
              : null;

            return (
              <div key={detail.key}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`topic-${topicId}-${detail.key}-panel`}
                  onClick={() => onToggleDetail(detail.key)}
                  className="flex min-h-[64px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
                >
                  <span className="min-w-0">
                    <span className="block text-[0.9375rem] font-medium text-[var(--color-ink)]">
                      {detail.title}
                    </span>
                    <span className="mt-0.5 line-clamp-2 text-[0.8125rem] text-[var(--color-ink-muted)]">
                      {detailSummary(detail.key, detail.subtitle)}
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
                  id={`topic-${topicId}-${detail.key}-panel`}
                  className="disclosure-panel"
                  data-open={isOpen ? 'true' : 'false'}
                  aria-hidden={!isOpen}
                >
                  <div className="disclosure-inner">
                    <div className="space-y-2 pb-5 pt-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <label
                          htmlFor={`topic-${topicId}-${detail.key}`}
                          className="text-xs font-medium text-[var(--color-ink-muted)]"
                        >
                          {detail.title}
                        </label>
                        {limitStatus && (
                          <span
                            id={`topic-${topicId}-${detail.key}-count`}
                            className={`text-xs font-medium tabular-nums shrink-0 ${
                              limitStatus.isOverLimit
                                ? 'text-[var(--color-danger)]'
                                : 'text-[var(--color-ink-muted)]'
                            }`}
                          >
                            {limitStatus.wordCount} / {limitStatus.limit}
                          </span>
                        )}
                      </div>
                      <textarea
                        id={`topic-${topicId}-${detail.key}`}
                        tabIndex={isOpen ? 0 : -1}
                        rows={3}
                        value={value}
                        onChange={(e) => onChangeField(detail.key, e.target.value)}
                        placeholder={detail.placeholder}
                        aria-invalid={limitStatus?.isOverLimit ?? false}
                        className={`w-full rounded-xl border bg-[var(--color-surface)] px-3.5 py-3 text-[0.9375rem] leading-relaxed text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 ${
                          limitStatus?.isOverLimit
                            ? 'border-[var(--color-danger)]'
                            : 'border-[var(--color-hairline)]'
                        }`}
                      />
                      {limitStatus?.isOverLimit && (
                        <div
                          role="alert"
                          className="space-y-2.5 rounded-xl border border-[#E6CACA] bg-[var(--color-danger-soft)] p-3"
                        >
                          <p className="text-xs font-medium text-[var(--color-danger)]">
                            {limitStatus.wordsOver}{' '}
                            {limitStatus.wordsOver === 1 ? 'word' : 'words'} over the{' '}
                            {limitStatus.limit}-word limit. Nothing has been cut.
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopyText(detail.key, value)}
                              className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-surface)] px-3.5 text-xs font-semibold text-[var(--color-ink)]"
                            >
                              {copiedField === detail.key ? 'Copied' : 'Copy text'}
                            </button>
                            {value !== lastValidValues[detail.key] && (
                              <button
                                type="button"
                                onClick={() => onUndoField(detail.key)}
                                className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-danger)] px-3.5 text-xs font-semibold text-white"
                              >
                                Undo change
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                      {topicId === 'relationship' &&
                        detail.key === 'd1' &&
                        onOpenMeetingInLifeStory && (
                          <button
                            type="button"
                            onClick={onOpenMeetingInLifeStory}
                            className="inline-flex min-h-[44px] items-center gap-1 pt-1 text-xs font-semibold text-[var(--color-accent)] underline underline-offset-4"
                          >
                            <span>Open in Life Story</span>
                            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
        )}

        {/* Actions: creation vs post-activation direct edit */}
        {isCreation ? (
          <section className="space-y-3 pt-1">
            {onStartChatting && (
              <button
                type="button"
                onClick={onStartChatting}
                className="flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-[var(--color-accent)] px-6 text-base font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)]"
              >
                Start chatting
              </button>
            )}

            <div className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
              <button
                type="button"
                onClick={onNextOrDone}
                className="flex min-h-[56px] w-full items-center justify-between gap-4 py-2.5 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
              >
                <span className="text-[0.9375rem] font-medium text-[var(--color-ink)]">
                  {isGuided && nextGuidedId
                    ? `Next · ${TOPIC_DEFINITIONS[nextGuidedId].title}`
                    : isGuided && topicId === 'behaviour'
                      ? 'Edit details · Choose another topic'
                      : 'Done · Choose another topic'}
                </span>
                <ChevronRight
                  className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
                  aria-hidden="true"
                />
              </button>

              {isGuided && topicId !== 'behaviour' && onOpenEditDetails && (
                <button
                  type="button"
                  onClick={onOpenEditDetails}
                  className="flex min-h-[56px] w-full items-center justify-between gap-4 py-2.5 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
                >
                  <span className="text-[0.9375rem] font-medium text-[var(--color-ink)]">
                    Edit details · Choose any topic
                  </span>
                  <ChevronRight
                    className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
          </section>
        ) : (
          <section className="pt-1">
            <button
              type="button"
              onClick={onSaveActive}
              className="flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-[var(--color-accent)] px-6 text-base font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)]"
            >
              Save
            </button>
          </section>
        )}

        <footer className="mt-auto flex items-center justify-between gap-4 pt-2">
          <span className="text-xs text-[var(--color-ink-muted)]">
            {mode === 'active-edit'
              ? hasPendingPrivateDraft
                ? 'Private draft saved locally'
                : 'Matches saved profile'
              : 'Optional · Saved on this phone'}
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
