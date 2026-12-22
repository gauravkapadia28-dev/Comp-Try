import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { SAMPLE_PICTURES, type SamplePictureId } from '../constants/samplePictures';
import type {
  CharacterDraft,
  EditableCharacterField,
  HelperTextSpan,
} from '../types/companion';
import {
  getBioLimitStatus,
  getMoreSummary,
  getUnsavedFieldLabels,
} from '../utils/companionLogic';
import { fitTextareaHeight } from '../utils/autoGrow';
import { BottomSheet } from './BottomSheet';
import { SampleAvatar } from './SampleAvatar';

export type CharacterSheet =
  | 'none'
  | 'picture'
  | 'unsaved-leave';

interface CharacterViewProps {
  mode: 'creation' | 'active-edit';
  returnToTopicTitle?: string | null;
  draft: CharacterDraft;
  savedDraft: CharacterDraft | null;
  lastValidBio: string;
  hasPendingPrivateDraft?: boolean;
  saveError: string | null;
  nameError: string | null;
  bioError: string | null;
  isDirtyFromSave: boolean;
  onUpdateField: <K extends keyof CharacterDraft>(
    field: K,
    value: CharacterDraft[K]
  ) => void;
  onUndoBio: () => void;
  onRecordResume: (patch: Partial<CharacterDraft['resume']>) => void;
  onRetrySave: () => void;
  onStartChatting: () => void;
  onSaveActive?: () => void;
  onCancelActive?: () => void;
  onOpenNextRelationship: () => void;
  onOpenEditDetails: () => void;
  onBackConfirmed: () => void;
  onRequestBack: () => void;
  onSkip: () => void;
  onOpenPrototype: () => void;
  activeSheet: CharacterSheet;
  onSetActiveSheet: (sheet: CharacterSheet) => void;
  focusRequest: { field: EditableCharacterField; nonce: number } | null;
  helperWorking?: boolean;
  helperPendingCount?: number;
  helperHasReopenable?: boolean;
  highlightedBioSpan?: { span: HelperTextSpan; quote: string } | null;
  onOpenHelperOrganise?: (selection: { span: HelperTextSpan | null; text: string }) => void;
  onOpenHelperReview?: () => void;
  onReturnToHelperReview?: () => void;
  returnBarLabel?: string;
  onDismissBioHighlight?: () => void;
  onOpenAddDetail?: (seed?: { sourceQuote: string; sourceSpan: HelperTextSpan }) => void;
  onOpenSearch?: () => void;
  onOpenPhysicalFeatures?: () => void;
}

export function CharacterView({
  mode,
  returnToTopicTitle,
  draft,
  savedDraft,
  lastValidBio,
  hasPendingPrivateDraft = false,
  saveError,
  nameError,
  bioError,
  isDirtyFromSave,
  onUpdateField,
  onUndoBio,
  onRecordResume,
  onRetrySave,
  onStartChatting,
  onSaveActive,
  onCancelActive,
  onOpenNextRelationship,
  onOpenEditDetails,
  onBackConfirmed,
  onRequestBack,
  onSkip,
  onOpenPrototype,
  activeSheet,
  onSetActiveSheet,
  focusRequest,
  helperWorking = false,
  helperPendingCount = 0,
  helperHasReopenable = false,
  highlightedBioSpan = null,
  onOpenHelperOrganise,
  onOpenHelperReview,
  onReturnToHelperReview,
  returnBarLabel,
  onDismissBioHighlight,
  onOpenAddDetail,
  onOpenSearch,
  onOpenPhysicalFeatures,
}: CharacterViewProps) {
  const nameRef = useRef<HTMLInputElement>(null);
  const bioRef = useRef<HTMLTextAreaElement>(null);
  const pictureButtonRef = useRef<HTMLButtonElement>(null);
  const nextRelRef = useRef<HTMLButtonElement>(null);
  const editDetailsRef = useRef<HTMLButtonElement>(null);
  const [copiedBio, setCopiedBio] = useState(false);

  const moreOpen = draft.resume.moreOpen;
  const bioStatus = getBioLimitStatus(draft.bio);
  const moreSummary = getMoreSummary(draft);
  const unsavedLabels = getUnsavedFieldLabels(draft, savedDraft);

  // Restore scroll position once on mount without popping open the mobile keyboard.
  useEffect(() => {
    const targetY = draft.resume.scrollY || 0;
    if (targetY > 0) {
      window.setTimeout(() => {
        window.scrollTo({ top: targetY, behavior: 'auto' });
      }, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-grow Bio textarea to keep current line visible and clear of actions.
  useEffect(() => {
    const el = bioRef.current;
    if (!el) return;
    fitTextareaHeight(el, 132);
  }, [draft.bio]);

  // Honor explicit validation focus requests (never auto-focus on initial mount).
  useEffect(() => {
    if (!focusRequest) return;
    if (focusRequest.field === 'name' && nameRef.current) {
      nameRef.current.focus();
      nameRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } else if (focusRequest.field === 'bio' && bioRef.current) {
      bioRef.current.focus();
      bioRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [focusRequest]);

  // Apply exact source selection/highlight when returning from "See original" in helper review
  useEffect(() => {
    if (!highlightedBioSpan || !bioRef.current) return;
    const el = bioRef.current;
    el.focus();
    const maxLen = el.value.length;
    const start = Math.max(0, Math.min(highlightedBioSpan.span.start, maxLen));
    const end = Math.max(start, Math.min(highlightedBioSpan.span.end, maxLen));
    window.setTimeout(() => {
      try {
        el.setSelectionRange(start, end);
      } catch {
        // Safe ignore
      }
      el.scrollIntoView({ block: 'center', behavior: 'auto' });
    }, 30);
  }, [highlightedBioSpan]);

  // Persist scroll position passively when user scrolls.
  useEffect(() => {
    let timer: number | null = null;
    const handleScroll = () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        onRecordResume({ scrollY: window.scrollY });
      }, 220);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [onRecordResume]);

  const restoredSelectionRef = useRef(draft.resume);
  const appliedSelectionRef = useRef<Set<EditableCharacterField>>(new Set());

  const handleFieldFocus = (
    field: EditableCharacterField,
    target?: HTMLInputElement | HTMLTextAreaElement
  ) => {
    const savedMeta = restoredSelectionRef.current;
    if (
      target &&
      savedMeta.lastField === field &&
      !appliedSelectionRef.current.has(field) &&
      savedMeta.selectionStart !== null &&
      savedMeta.selectionEnd !== null
    ) {
      appliedSelectionRef.current.add(field);
      const maxLen = target.value.length;
      const start = Math.min(savedMeta.selectionStart, maxLen);
      const end = Math.min(savedMeta.selectionEnd, maxLen);
      window.setTimeout(() => {
        try {
          target.setSelectionRange(start, end);
        } catch {
          // Safe ignore for input types that disallow selection
        }
      }, 0);
    }
    onRecordResume({ lastField: field });
  };

  const handleFieldSelect = (
    field: EditableCharacterField,
    target: HTMLInputElement | HTMLTextAreaElement
  ) => {
    onRecordResume({
      lastField: field,
      selectionStart: target.selectionStart,
      selectionEnd: target.selectionEnd,
    });
  };

  const handleCopyBio = async () => {
    try {
      await navigator.clipboard.writeText(draft.bio);
      setCopiedBio(true);
      window.setTimeout(() => setCopiedBio(false), 1800);
    } catch {
      // Fallback selects text so user can copy manually if clipboard permission is blocked
      bioRef.current?.focus();
      bioRef.current?.select();
    }
  };

  const handleSelectPicture = (pictureId: SamplePictureId | null) => {
    onUpdateField('pictureId', pictureId);
    onSetActiveSheet('none');
    window.setTimeout(() => pictureButtonRef.current?.focus(), 0);
  };

  return (
    <div className="pt-safe pb-safe mx-auto flex min-h-[100dvh] w-full max-w-[460px] flex-col">
      <header className="app-header sticky top-0 z-20 flex min-h-[56px] items-center justify-between gap-2 border-b border-[var(--color-hairline)] bg-[var(--color-canvas)]/95 px-2 backdrop-blur-sm">
        <button
          type="button"
          onClick={onRequestBack}
          aria-label={
            returnToTopicTitle
              ? `Back to ${returnToTopicTitle}`
              : mode === 'active-edit'
                ? 'Back'
                : 'Back to First visit'
          }
          className="inline-flex min-h-[48px] min-w-[48px] items-center gap-0.5 rounded-xl px-2 text-sm font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-subtle)]"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          <span>Back</span>
        </button>

        <h1 className="app-header-title text-base font-semibold tracking-tight text-[var(--color-ink)]">
          Character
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
              onClick={() => {
                const el = bioRef.current;
                const s = el?.selectionStart ?? null;
                const e = el?.selectionEnd ?? null;
                const hasSel =
                  s !== null &&
                  e !== null &&
                  e > s &&
                  draft.bio.slice(s, e).trim().length > 0;
                onOpenAddDetail(
                  hasSel
                    ? {
                        sourceQuote: draft.bio.slice(s!, e!),
                        sourceSpan: { start: s!, end: e! },
                      }
                    : undefined
                );
              }}
              aria-label="Add a detail"
              className="inline-flex min-h-[48px] min-w-[44px] items-center justify-center rounded-xl text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)]"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          {mode === 'creation' ? (
            <button
              type="button"
              onClick={onSkip}
              aria-label={returnToTopicTitle ? `Skip back to ${returnToTopicTitle}` : 'Skip ahead'}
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
        {returnToTopicTitle && mode === 'creation' && (
          <p className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-4 py-3 text-xs leading-relaxed text-[var(--color-ink-muted)]">
            Add a name to start chatting, or tap Back or Skip to return to{' '}
            <span className="font-medium text-[var(--color-ink)]">{returnToTopicTitle}</span>{' '}
            with your draft intact.
          </p>
        )}

        {mode === 'active-edit' && hasPendingPrivateDraft && (
          <p className="text-xs leading-relaxed text-[var(--color-caution)]">
            Editing private draft — Chat keeps using the saved profile until you tap Save.
            Leaving with Back keeps this draft on their page.
          </p>
        )}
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
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[var(--color-danger)] px-5 text-sm font-semibold text-white transition-opacity hover:opacity-95"
              >
                Retry
              </button>
              <span className="text-xs text-[var(--color-danger)]/90">
                Your latest text is still on screen.
              </span>
            </div>
          </div>
        )}

        {/* Picture + Name row */}
        <section className="flex items-start gap-4" aria-label="Identity">
          <button
            ref={pictureButtonRef}
            type="button"
            onClick={() => onSetActiveSheet('picture')}
            aria-label={draft.pictureId ? 'Change sample picture' : 'Add sample picture'}
            className="group relative flex h-20 w-20 shrink-0 flex-col items-center justify-center overflow-hidden rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] text-[var(--color-ink-muted)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
          >
            {draft.pictureId ? (
              <SampleAvatar pictureId={draft.pictureId} name={draft.name} size="lg" />
            ) : (
              <>
                <ImagePlus className="h-5 w-5" aria-hidden="true" />
                <span className="mt-1 text-xs font-medium">Picture</span>
              </>
            )}
          </button>

          <div className="min-w-0 flex-1 space-y-1.5">
            <label
              htmlFor="character-name"
              className="block text-sm font-semibold text-[var(--color-ink)]"
            >
              Name
            </label>
            <input
              ref={nameRef}
              id="character-name"
              type="text"
              value={draft.name}
              onChange={(e) => onUpdateField('name', e.target.value)}
              onFocus={(e) => handleFieldFocus('name', e.currentTarget)}
              onSelect={(e) => handleFieldSelect('name', e.currentTarget)}
              placeholder="e.g. Mina"
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? 'name-error name-helper' : 'name-helper'}
              autoComplete="off"
              enterKeyHint="next"
              className={`min-h-[48px] w-full rounded-xl border bg-[var(--color-surface)] px-3.5 text-base text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 transition-colors ${
                nameError
                  ? 'border-[var(--color-danger)] focus-visible:outline-[var(--color-danger)]'
                  : 'border-[var(--color-hairline)] focus:border-[var(--color-accent)]'
              }`}
            />
            {nameError ? (
              <p
                id="name-error"
                role="alert"
                className="text-xs font-medium text-[var(--color-danger)]"
              >
                {nameError}
              </p>
            ) : null}
            <p id="name-helper" className="text-xs text-[var(--color-ink-muted)]">
              Only needed to start chatting
            </p>
          </div>
        </section>

        {/* Bio editor with exact 2,000-word counter & zero silent truncation */}
        <section className="space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <label
              htmlFor="character-bio"
              className="text-sm font-semibold text-[var(--color-ink)]"
            >
              Bio
            </label>
            <span
              id="bio-word-count"
              className={`text-xs font-medium tabular-nums ${
                bioStatus.isOverLimit
                  ? 'text-[var(--color-danger)]'
                  : 'text-[var(--color-ink-muted)]'
              }`}
            >
              {bioStatus.wordCount.toLocaleString()} / {bioStatus.limit.toLocaleString()}{' '}
              words
            </span>
          </div>

          <textarea
            ref={bioRef}
            id="character-bio"
            value={draft.bio}
            onChange={(e) => onUpdateField('bio', e.target.value)}
            onFocus={(e) => handleFieldFocus('bio', e.currentTarget)}
            onSelect={(e) => handleFieldSelect('bio', e.currentTarget)}
            placeholder="Write or paste their story…"
            rows={5}
            aria-invalid={bioStatus.isOverLimit || Boolean(bioError)}
            aria-describedby={
              bioStatus.isOverLimit || bioError
                ? 'bio-word-count bio-limit-warning'
                : 'bio-word-count'
            }
            className={`w-full resize-none rounded-2xl border bg-[var(--color-surface)] px-4 py-3.5 text-[0.9688rem] leading-[1.6] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 transition-colors ${
              bioStatus.isOverLimit || bioError
                ? 'border-[var(--color-danger)] focus-visible:outline-[var(--color-danger)]'
                : 'border-[var(--color-hairline)] focus:border-[var(--color-accent)]'
            }`}
          />

          {/* Highlighted original passage return bar when inspecting source from Review */}
          {highlightedBioSpan && (
            <div
              role="region"
              aria-label="Original Bio passage"
              className="space-y-2 rounded-2xl border border-[var(--color-accent)]/40 bg-[var(--color-accent-soft)] p-3.5"
            >
              <p className="text-xs font-semibold text-[var(--color-accent)]">
                Highlighted original passage
              </p>
              <p className="text-xs leading-relaxed text-[var(--color-ink)]">
                “{highlightedBioSpan.quote}”
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {onReturnToHelperReview && (
                  <button
                    type="button"
                    onClick={onReturnToHelperReview}
                    className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[var(--color-accent)] px-4 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)]"
                  >
                    {returnBarLabel || 'Return to review'}
                  </button>
                )}
                {onDismissBioHighlight && (
                  <button
                    type="button"
                    onClick={onDismissBioHighlight}
                    className="inline-flex min-h-[48px] items-center px-3 text-xs font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
                  >
                    Clear highlight
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Inline Bio helper actions (Organise my Bio + Review suggestions / Working…) */}
          {(draft.bio.trim().length > 0 || helperWorking || helperHasReopenable) && (
            <div className="flex flex-wrap items-center gap-2">
              {draft.bio.trim().length > 0 && onOpenHelperOrganise && (
                <button
                  type="button"
                  onClick={() => {
                    const el = bioRef.current;
                    const s = el?.selectionStart ?? null;
                    const e = el?.selectionEnd ?? null;
                    const hasSel =
                      s !== null &&
                      e !== null &&
                      e > s &&
                      draft.bio.slice(s, e).trim().length > 0;
                    onOpenHelperOrganise({
                      span: hasSel ? { start: s!, end: e! } : null,
                      text: hasSel ? draft.bio.slice(s!, e!) : '',
                    });
                  }}
                  className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-xs font-semibold text-[var(--color-accent)] transition-colors hover:bg-[var(--color-surface-subtle)]"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Organise my Bio</span>
                </button>
              )}

              {(helperWorking || helperHasReopenable) && onOpenHelperReview && (
                <button
                  type="button"
                  onClick={onOpenHelperReview}
                  className={`inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors ${
                    helperPendingCount > 0
                      ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                      : 'border-[#E9D7B8] bg-[#FCF7ED] text-[var(--color-caution)]'
                  }`}
                >
                  <span>
                    {helperWorking
                      ? 'Working…'
                      : helperPendingCount > 0
                        ? `Review suggestions (${helperPendingCount})`
                        : 'Review suggestions'}
                  </span>
                </button>
              )}
            </div>
          )}

          {(bioStatus.isOverLimit || bioError) && (
            <div
              id="bio-limit-warning"
              role="alert"
              className="space-y-3 rounded-2xl border border-[#E6CACA] bg-[var(--color-danger-soft)] p-3.5"
            >
              <p className="text-xs leading-relaxed font-medium text-[var(--color-danger)]">
                {bioStatus.isOverLimit
                  ? `${bioStatus.wordsOver.toLocaleString()} ${
                      bioStatus.wordsOver === 1 ? 'word' : 'words'
                    } over the 2,000-word limit. Nothing has been cut. Shorten it, copy it, or undo this change to save.`
                  : bioError}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyBio}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[var(--color-surface)] px-4 text-xs font-semibold text-[var(--color-ink)]"
                >
                  {copiedBio ? 'Copied Bio' : 'Copy Bio'}
                </button>
                {draft.bio !== lastValidBio && (
                  <button
                    type="button"
                    onClick={onUndoBio}
                    className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[var(--color-danger)] px-4 text-xs font-semibold text-white"
                  >
                    Undo change
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Collapsed in-place disclosure: More about them */}
        <section className="border-y border-[var(--color-hairline)]">
          <button
            type="button"
            aria-expanded={moreOpen}
            aria-controls="more-about-them-panel"
            onClick={() => onRecordResume({ moreOpen: !moreOpen })}
            className="flex min-h-[64px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
          >
            <span className="min-w-0">
              <span className="block text-[0.9375rem] font-medium text-[var(--color-ink)]">
                More about them
              </span>
              <span className="mt-0.5 line-clamp-2 text-[0.8125rem] text-[var(--color-ink-muted)]">
                {moreSummary}
              </span>
            </span>
            <ChevronDown
              className={`h-5 w-5 shrink-0 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                moreOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          <div
            id="more-about-them-panel"
            className="disclosure-panel"
            data-open={moreOpen ? 'true' : 'false'}
            aria-hidden={!moreOpen}
          >
            <div className="disclosure-inner">
              <div className="space-y-4 pb-5 pt-2">
                <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
                  Every detail here is optional and independent. Nothing is guessed from
                  a name or picture.
                </p>

                <div className="space-y-1.5">
                  <label
                    htmlFor="character-age"
                    className="block text-sm font-medium text-[var(--color-ink)]"
                  >
                    Age
                  </label>
                  <input
                    id="character-age"
                    type="text"
                    tabIndex={moreOpen ? 0 : -1}
                    value={draft.age}
                    onChange={(e) => onUpdateField('age', e.target.value)}
                    onFocus={(e) => handleFieldFocus('age', e.currentTarget)}
                    onSelect={(e) => handleFieldSelect('age', e.currentTarget)}
                    placeholder="In your own words, optional"
                    className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-base text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="character-gender"
                    className="block text-sm font-medium text-[var(--color-ink)]"
                  >
                    Gender
                  </label>
                  <input
                    id="character-gender"
                    type="text"
                    tabIndex={moreOpen ? 0 : -1}
                    value={draft.gender}
                    onChange={(e) => onUpdateField('gender', e.target.value)}
                    onFocus={(e) => handleFieldFocus('gender', e.currentTarget)}
                    onSelect={(e) => handleFieldSelect('gender', e.currentTarget)}
                    placeholder="Leave open or describe freely"
                    className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-base text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="character-pronouns"
                    className="block text-sm font-medium text-[var(--color-ink)]"
                  >
                    Pronouns
                  </label>
                  <input
                    id="character-pronouns"
                    type="text"
                    tabIndex={moreOpen ? 0 : -1}
                    value={draft.pronouns}
                    onChange={(e) => onUpdateField('pronouns', e.target.value)}
                    onFocus={(e) => handleFieldFocus('pronouns', e.currentTarget)}
                    onSelect={(e) => handleFieldSelect('pronouns', e.currentTarget)}
                    placeholder="e.g. they/them, she/her, optional"
                    className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 text-base text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="character-appearance"
                    className="block text-sm font-medium text-[var(--color-ink)]"
                  >
                    Appearance sketch
                  </label>
                  <textarea
                    id="character-appearance"
                    rows={3}
                    tabIndex={moreOpen ? 0 : -1}
                    value={draft.appearance}
                    onChange={(e) => onUpdateField('appearance', e.target.value)}
                    onFocus={(e) => handleFieldFocus('appearance', e.currentTarget)}
                    onSelect={(e) => handleFieldSelect('appearance', e.currentTarget)}
                    placeholder="Short curls and a scar…"
                    className="w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3.5 py-3 text-[0.9375rem] leading-relaxed text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70"
                  />
                  {onOpenPhysicalFeatures && (
                    <button
                      type="button"
                      onClick={onOpenPhysicalFeatures}
                      className="inline-flex min-h-[44px] items-center gap-1 pt-1 text-xs font-medium text-[var(--color-accent)] underline underline-offset-4"
                    >
                      <span>Open Physical Features</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Primary action & next topics */}
        {mode === 'creation' ? (
          <section className="space-y-3 pt-1">
            <button
              type="button"
              onClick={onStartChatting}
              className="flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-[var(--color-accent)] px-6 text-base font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)] active:scale-[0.99]"
            >
              Start chatting
            </button>

            <div className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
              <button
                ref={nextRelRef}
                type="button"
                onClick={onOpenNextRelationship}
                className="flex min-h-[56px] w-full items-center justify-between gap-4 py-2.5 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/60"
              >
                <span className="text-[0.9375rem] font-medium text-[var(--color-ink)]">
                  Next · Relationship
                </span>
                <ChevronRight
                  className="h-5 w-5 shrink-0 text-[var(--color-ink-muted)]"
                  aria-hidden="true"
                />
              </button>

              <button
                ref={editDetailsRef}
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
            </div>
          </section>
        ) : (
          <section className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={onSaveActive}
              className="flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-[var(--color-accent)] px-6 text-base font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)] active:scale-[0.99]"
            >
              Save
            </button>
            <button
              type="button"
              onClick={onCancelActive}
              className="flex min-h-[48px] w-full items-center justify-center rounded-2xl px-4 text-sm font-medium text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)]"
            >
              Cancel
            </button>
          </section>
        )}

        <footer className="mt-auto flex items-center justify-between gap-4 pt-4">
          <span className="text-xs text-[var(--color-ink-muted)]">
            {mode === 'active-edit'
              ? hasPendingPrivateDraft
                ? 'Private draft saved locally'
                : 'Matches saved profile'
              : isDirtyFromSave
                ? 'Unsaved changes on screen'
                : savedDraft
                  ? 'Draft saved on this phone'
                  : 'Blank until you write'}
          </span>
          <button
            type="button"
            onClick={onOpenPrototype}
            className="inline-flex min-h-[48px] items-center px-2 text-xs font-medium text-[var(--color-ink-muted)] underline decoration-[var(--color-hairline)] underline-offset-4 transition-colors hover:text-[var(--color-ink)] hover:decoration-[var(--color-ink-muted)]"
          >
            Prototype
          </button>
        </footer>
      </main>

      {/* Sample picture chooser sheet */}
      <BottomSheet
        open={activeSheet === 'picture'}
        title="Choose a sample picture"
        onClose={() => onSetActiveSheet('none')}
      >
        <p className="mb-4 text-sm leading-relaxed text-[var(--color-ink-muted)]">
          Local illustrated samples only. File uploads and portrait generation are not
          part of this prototype.
        </p>
        <div className="grid grid-cols-2 gap-3">
          {SAMPLE_PICTURES.map((item) => {
            const selected = draft.pictureId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                onClick={() => handleSelectPicture(item.id)}
                className={`flex min-h-[120px] flex-col items-center gap-2 rounded-2xl border p-3 text-center transition-colors ${
                  selected
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]'
                    : 'border-[var(--color-hairline)] bg-[var(--color-canvas)] hover:bg-[var(--color-surface-subtle)]'
                }`}
              >
                <SampleAvatar pictureId={item.id} size="md" />
                <span className="text-xs font-semibold text-[var(--color-ink)]">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
        {draft.pictureId && (
          <button
            type="button"
            onClick={() => handleSelectPicture(null)}
            className="mt-4 flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[var(--color-hairline)] text-sm font-medium text-[var(--color-danger)] transition-colors hover:bg-[var(--color-danger-soft)]"
          >
            Remove picture
          </button>
        )}
      </BottomSheet>

      {/* Confirm leaving with unsaved changes after failed save */}
      <BottomSheet
        open={activeSheet === 'unsaved-leave'}
        title="Unsaved changes"
        onClose={() => onSetActiveSheet('none')}
      >
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
            {unsavedLabels.length > 0
              ? `These changes could not be saved yet: ${unsavedLabels.join(', ')}. Leaving now returns to the last successful save on restart.`
              : 'Your latest change could not be saved yet. Leaving now keeps the last successful save.'}
          </p>
          <div className="space-y-2.5">
            {!bioStatus.isOverLimit && (
              <button
                type="button"
                onClick={onRetrySave}
                className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--color-accent)] px-4 text-sm font-semibold text-white"
              >
                Retry save
              </button>
            )}
            <button
              type="button"
              onClick={() => onSetActiveSheet('none')}
              className={`flex min-h-[48px] w-full items-center justify-center rounded-xl px-4 text-sm font-medium ${
                bioStatus.isOverLimit
                  ? 'bg-[var(--color-accent)] font-semibold text-white'
                  : 'border border-[var(--color-hairline)] bg-[var(--color-surface)] text-[var(--color-ink)]'
              }`}
            >
              Keep editing
            </button>
            <button
              type="button"
              onClick={onBackConfirmed}
              className="flex min-h-[48px] w-full items-center justify-center rounded-xl text-sm font-medium text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
            >
              Leave without saving
            </button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
