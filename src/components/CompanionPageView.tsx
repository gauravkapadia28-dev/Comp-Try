import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CHAT_CURRENT_DAY_INDEX, formatShiftTodayDetail } from '../constants/schedule';
import { TOPIC_DEFINITIONS, type EditableTopicId, type TopicId } from '../constants/topics';
import type { AcceptedProfile, PendingEdits } from '../types/companion';
import { countWords, getShiftDisplayTitle } from '../utils/companionLogic';
import { BottomSheet } from './BottomSheet';
import { SampleAvatar } from './SampleAvatar';

type PageScopeKey = 'you-two' | 'who-they-are';

interface CompanionPageViewProps {
  profile: AcceptedProfile;
  pendingEdits: PendingEdits;
  onBack: () => void;
  onOpenEditDetails: () => void;
  onOpenToday: () => void;
  onOpenTopicDirect: (topicId: EditableTopicId) => void;
  onOpenPrototype: () => void;
}

const SCOPE_COPY: Record<PageScopeKey, { title: string; body: string }> = {
  'you-two': {
    title: 'You two',
    body: 'Memories, follow-ups and closeness arrive in later passes. Use Relationship below to describe who they are to you now.',
  },
  'who-they-are': {
    title: 'Who they are',
    body: 'Pictures management, shareable Profile, Feelings and Edit history arrive in later passes. Use Character or Edit details to revise what is saved now.',
  },
};

export function CompanionPageView({
  profile,
  pendingEdits,
  onBack,
  onOpenEditDetails,
  onOpenToday,
  onOpenTopicDirect,
  onOpenPrototype,
}: CompanionPageViewProps) {
  const [openScope, setOpenScope] = useState<PageScopeKey | null>(null);
  const youTwoRef = useRef<HTMLButtonElement>(null);
  const whoRef = useRef<HTMLButtonElement>(null);

  const bioWords = countWords(profile.bio);
  const activeRel = profile.topics.relationship?.primary.trim() || '';
  const pendingTopicSet = new Set<TopicId>(
    Object.keys(pendingEdits.topics) as TopicId[]
  );
  if (pendingEdits.activities !== undefined) pendingTopicSet.add('career');
  if (pendingEdits.shifts !== undefined) pendingTopicSet.add('routines');
  const pendingTopics = Array.from(pendingTopicSet);
  const hasUnfinished = Boolean(pendingEdits.character) || pendingTopics.length > 0;

  const fridayShifts = (profile.shifts ?? []).filter(
    (s) => s.dayOfWeek === CHAT_CURRENT_DAY_INDEX
  );
  const theirLifeSubtitle =
    fridayShifts.length > 0
      ? `Today · ${getShiftDisplayTitle(fridayShifts[0], profile.activities)} · ${formatShiftTodayDetail(fridayShifts[0])}`
      : 'Today, routines and sample week';

  const closeScope = () => {
    const key = openScope;
    setOpenScope(null);
    window.setTimeout(() => {
      if (key === 'you-two') youTwoRef.current?.focus();
      if (key === 'who-they-are') whoRef.current?.focus();
    }, 0);
  };

  return (
    <div className="pt-safe pb-safe mx-auto flex min-h-[100dvh] w-full max-w-[460px] flex-col">
      <header className="sticky top-0 z-20 flex min-h-[56px] items-center justify-between gap-2 border-b border-[var(--color-hairline)] bg-[var(--color-canvas)]/95 px-2 backdrop-blur-sm">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Chat"
          className="inline-flex min-h-[48px] min-w-[48px] items-center gap-0.5 rounded-xl px-2 text-sm font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-subtle)]"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          <span>Chat</span>
        </button>

        <h1 className="truncate text-base font-semibold tracking-tight text-[var(--color-ink)]">
          {profile.name}
        </h1>

        <span className="w-[48px]" aria-hidden="true" />
      </header>

      <main className="flex flex-1 flex-col gap-7 px-5 pt-6 pb-10">
        {/* Saved identity summary */}
        <section className="flex items-center gap-4">
          <SampleAvatar pictureId={profile.pictureId} name={profile.name} size="lg" />
          <div className="min-w-0 space-y-1">
            <p
              className="truncate text-2xl font-normal tracking-tight text-[var(--color-ink)]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {profile.name}
            </p>
            <p className="text-xs leading-relaxed text-[var(--color-ink-muted)] tabular-nums">
              {bioWords > 0
                ? `${bioWords.toLocaleString()} ${bioWords === 1 ? 'word' : 'words'} in Bio`
                : 'Started with a name'}
              {activeRel ? ` · ${activeRel}` : ''}
            </p>
          </div>
        </section>

        {/* Unfinished private edits made after activation */}
        {hasUnfinished && (
          <section className="space-y-2" aria-labelledby="page-unfinished-heading">
            <h2
              id="page-unfinished-heading"
              className="text-sm font-semibold text-[var(--color-caution)]"
            >
              Unfinished edits
            </h2>
            <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
              Kept private on this phone until you save them. Chat still uses what was
              already saved.
            </p>
            <div className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
              {pendingEdits.character && (
                <button
                  type="button"
                  onClick={() => onOpenTopicDirect('character')}
                  className="flex min-h-[60px] w-full items-center justify-between gap-4 py-2.5 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
                >
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium text-[var(--color-ink)]">
                      Character
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-[var(--color-caution)]">
                      Resume unfinished draft
                    </span>
                  </span>
                  <ChevronRight
                    className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
                    aria-hidden="true"
                  />
                </button>
              )}
              {pendingTopics.map((topicId) => (
                <button
                  key={topicId}
                  type="button"
                  onClick={() => onOpenTopicDirect(topicId)}
                  className="flex min-h-[60px] w-full items-center justify-between gap-4 py-2.5 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
                >
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium text-[var(--color-ink)]">
                      {TOPIC_DEFINITIONS[topicId].title}
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-[var(--color-caution)]">
                      Resume unfinished draft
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

        {/* Primary PRD destinations for Their page */}
        <nav
          aria-label="Companion sections"
          className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]"
        >
          <button
            type="button"
            onClick={onOpenEditDetails}
            className="flex min-h-[68px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
          >
            <span className="min-w-0">
              <span className="block text-[15px] font-medium text-[var(--color-ink)]">
                Edit details
              </span>
              <span className="mt-0.5 block truncate text-[13px] text-[var(--color-ink-muted)]">
                Character and 11 topics
              </span>
            </span>
            <ChevronRight
              className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={onOpenToday}
            className="flex min-h-[68px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
          >
            <span className="min-w-0">
              <span className="block text-[15px] font-medium text-[var(--color-ink)]">
                Their life
              </span>
              <span className="mt-0.5 block truncate text-[13px] text-[var(--color-ink-muted)] tabular-nums">
                {theirLifeSubtitle}
              </span>
            </span>
            <ChevronRight
              className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
              aria-hidden="true"
            />
          </button>

          <button
            ref={youTwoRef}
            type="button"
            onClick={() => setOpenScope('you-two')}
            className="flex min-h-[68px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
          >
            <span className="min-w-0">
              <span className="block text-[15px] font-medium text-[var(--color-ink)]">
                You two
              </span>
              <span className="mt-0.5 block truncate text-[13px] text-[var(--color-ink-muted)]">
                {activeRel
                  ? `Relationship · ${activeRel}`
                  : 'Memories, follow-ups and closeness'}
              </span>
            </span>
            <ChevronRight
              className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
              aria-hidden="true"
            />
          </button>

          <button
            ref={whoRef}
            type="button"
            onClick={() => setOpenScope('who-they-are')}
            className="flex min-h-[68px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
          >
            <span className="min-w-0">
              <span className="block text-[15px] font-medium text-[var(--color-ink)]">
                Who they are
              </span>
              <span className="mt-0.5 block truncate text-[13px] text-[var(--color-ink-muted)]">
                Pictures, profile, voice, feelings and history
              </span>
            </span>
            <ChevronRight
              className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
              aria-hidden="true"
            />
          </button>
        </nav>

        <footer className="mt-auto flex items-center justify-between gap-4 pt-2">
          <span className="text-xs text-[var(--color-ink-muted)]">
            App permissions stay in Settings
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

      <BottomSheet
        open={openScope !== null}
        title={openScope ? SCOPE_COPY[openScope].title : ''}
        onClose={closeScope}
      >
        {openScope && (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
              {SCOPE_COPY[openScope].body}
            </p>
            <div className="space-y-2.5">
              {openScope === 'you-two' && (
                <button
                  type="button"
                  onClick={() => {
                    setOpenScope(null);
                    onOpenTopicDirect('relationship');
                  }}
                  className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--color-accent)] px-5 text-sm font-semibold text-white"
                >
                  Open Relationship
                </button>
              )}
              {openScope === 'who-they-are' && (
                <button
                  type="button"
                  onClick={() => {
                    setOpenScope(null);
                    onOpenTopicDirect('character');
                  }}
                  className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--color-accent)] px-5 text-sm font-semibold text-white"
                >
                  Open Character
                </button>
              )}
              <button
                type="button"
                onClick={closeScope}
                className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[var(--color-hairline)] px-5 text-sm font-medium text-[var(--color-ink)]"
              >
                Return to {profile.name}
              </button>
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
