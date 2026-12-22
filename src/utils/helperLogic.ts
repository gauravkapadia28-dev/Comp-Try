import {
  WEEKDAY_NAMES,
  formatShiftSummary,
  formatTimeLabel,
  type WeekdayIndex,
} from '../constants/schedule';
import type {
  CareerActivity,
  CustomDetail,
  HelperCorrectionRecord,
  HelperMemory,
  HelperReviewSession,
  HelperSnapshot,
  HelperSuggestionItem,
  HelperTextSpan,
  PersonEntry,
  RoutineShift,
} from '../types/companion';
import { createEmptyActivity, createEmptyShift } from './companionLogic';
import { createEmptyCustomDetail, createEmptyPerson } from './profileLogic';

export function createEmptyHelperMemory(): HelperMemory {
  return {
    corrections: [],
    dismissedFingerprints: [],
    composer: null,
  };
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function toTitleCase(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

const WEEKDAY_WORD_TO_INDEX: Record<string, WeekdayIndex> = {
  monday: 0,
  mondays: 0,
  mon: 0,
  tuesday: 1,
  tuesdays: 1,
  tue: 1,
  wednesday: 2,
  wednesdays: 2,
  wed: 2,
  thursday: 3,
  thursdays: 3,
  thu: 3,
  thurs: 3,
  friday: 4,
  fridays: 4,
  fri: 4,
  saturday: 5,
  saturdays: 5,
  sat: 5,
  sunday: 6,
  sundays: 6,
  sun: 6,
};

/**
 * Converts phrases like "9 pm", "5:30 pm", "13:00", "9am" into 24-hour "HH:MM".
 * Returns empty string if input cannot be parsed reliably.
 */
export function parseTimePhrase(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/\./g, '');
  const m12 = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/.exec(cleaned);
  if (m12) {
    let h = Number(m12[1]);
    const mins = m12[2] ? Number(m12[2]) : 0;
    if (h < 1 || h > 12 || mins < 0 || mins > 59) return '';
    if (m12[3] === 'pm' && h !== 12) h += 12;
    if (m12[3] === 'am' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  }
  const m24 = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(cleaned);
  if (m24) {
    return `${String(Number(m24[1])).padStart(2, '0')}:${m24[2]}`;
  }
  return '';
}

interface SentenceChunk {
  text: string;
  start: number;
  end: number;
}

function splitSentencesWithOffsets(text: string, offsetBase: number): SentenceChunk[] {
  const chunks: SentenceChunk[] = [];
  const regex = /[^.!?\n]+[.!?]?/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const raw = match[0];
    const leadTrim = raw.length - raw.trimStart().length;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const start = offsetBase + match.index + leadTrim;
    const end = start + trimmed.length;
    chunks.push({ text: trimmed, start, end });
  }
  return chunks;
}

export function normalizeActivityKey(title: string): string {
  const slug = slugify(title.replace(/^the\s+/i, ''));
  if (slug === 'shop') return 'bookshop';
  return slug;
}

function findMatchingActivity(
  title: string,
  activities: CareerActivity[]
): CareerActivity | undefined {
  const targetKey = normalizeActivityKey(title);
  if (!targetKey) return undefined;
  return activities.find((a) => normalizeActivityKey(a.title) === targetKey);
}

function findShiftsForActivity(
  activity: CareerActivity | undefined,
  activityTitle: string,
  shifts: RoutineShift[]
): RoutineShift[] {
  const targetKey = normalizeActivityKey(activityTitle);
  return shifts.filter((s) => {
    if (activity && s.activityId === activity.id) return true;
    const labelKey = normalizeActivityKey(s.label);
    return Boolean(targetKey && labelKey === targetKey);
  });
}

function findMatchingCorrection(
  item: {
    fingerprint: string;
    originalQuote: string;
    shiftProposal?: { activityTitle: string; dayOfWeek: WeekdayIndex | null; endTime: string };
  },
  corrections: HelperCorrectionRecord[]
): HelperCorrectionRecord | undefined {
  const normQuote = item.originalQuote.trim().toLowerCase();
  const actSlug = item.shiftProposal
    ? normalizeActivityKey(item.shiftProposal.activityTitle)
    : '';
  return corrections.find((c) => {
    if (c.targetType !== 'shift') return false;
    if (c.fingerprint === item.fingerprint) return true;
    if (normQuote && c.originalQuote.trim().toLowerCase() === normQuote) return true;
    if (
      actSlug &&
      c.fingerprint.startsWith(`shift:${actSlug}:`) &&
      c.originalDay === item.shiftProposal?.dayOfWeek
    ) {
      return true;
    }
    return false;
  });
}

const CORRECTION_CUE = /\b(?:correction|actually|i meant|i got that wrong|scratch that)\b/i;

/** First weekday the sentence states, skipping ones it rules out ("Thursdays, not Fridays"). */
function findStatedDay(text: string): WeekdayIndex | null {
  const days = /(\bnot\s+(?:on\s+)?)?\b((?:mon|tues|wednes|thurs|fri|satur|sun)days?)\b/gi;
  for (const match of text.matchAll(days)) {
    if (!match[1]) return WEEKDAY_WORD_TO_INDEX[match[2].toLowerCase()] ?? null;
  }
  return null;
}

/**
 * Lets a later sentence correct an earlier shift, so a long Bio that ends with
 * "Correction: the bookshop shift is Thursdays" never proposes both days. The
 * suggestion then points at the correction as its source.
 */
function applyWrittenCorrections(
  items: HelperSuggestionItem[],
  sentences: Array<{ text: string; start: number; end: number }>
): { items: HelperSuggestionItem[]; usedStarts: Set<number> } {
  let result = items;
  const usedStarts = new Set<number>();
  for (const sentence of sentences) {
    if (!CORRECTION_CUE.test(sentence.text)) continue;
    const shifts = result.filter(
      (item) => item.shiftProposal && item.sourceSpan.start <= sentence.start
    );
    const own = shifts.find((item) => item.sourceSpan.start === sentence.start);
    const earlier = shifts.filter((item) => item !== own);
    const placeOf = (item: HelperSuggestionItem) =>
      normalizeActivityKey(item.shiftProposal!.activityTitle);
    const words = sentence.text.toLowerCase();
    let targets = earlier.filter((item) =>
      own
        ? placeOf(item) === placeOf(own)
        : words.includes(item.shiftProposal!.activityTitle.toLowerCase()) ||
          (placeOf(item) === 'bookshop' && /\bshop\b/.test(words))
    );
    // "Actually, Thursdays" is clear enough when there is only one place it could mean.
    if (targets.length === 0 && !own && new Set(earlier.map(placeOf)).size === 1) {
      targets = earlier;
    }
    const target = targets[targets.length - 1];
    const day = findStatedDay(sentence.text);
    const until = /\b(?:until|till)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm))/i.exec(sentence.text);
    if (!target || (day === null && !until)) continue;

    const before = target.shiftProposal!;
    const proposal = {
      ...before,
      dayOfWeek: day ?? before.dayOfWeek,
      startTime: own?.shiftProposal?.startTime || before.startTime,
      endTime: until ? parseTimePhrase(until[1]) : before.endTime,
    };
    const daySlug =
      proposal.dayOfWeek !== null ? WEEKDAY_NAMES[proposal.dayOfWeek].toLowerCase() : 'any';
    const corrected: HelperSuggestionItem = {
      ...target,
      id: `sug-shift-${placeOf(target)}-${daySlug}`,
      fingerprint: `shift:${placeOf(target)}:${daySlug}:${proposal.startTime || 'nostart'}-${proposal.endTime || 'noend'}`,
      originalQuote: sentence.text,
      sourceSpan: { start: sentence.start, end: sentence.end },
      shiftProposal: proposal,
    };
    const replaced = new Set([...targets, ...(own ? [own] : [])]);
    result = [...result.filter((item) => !replaced.has(item)), corrected];
    usedStarts.add(sentence.start);
  }
  return { items: result, usedStarts };
}

export interface ExtractionOutput {
  items: HelperSuggestionItem[];
  unsupportedNote: string | null;
}

/**
 * Deterministic rule-based extractor for the Pass 4 sample patterns.
 * Never fabricates analysis of arbitrary text — unmatched passages are explained honestly.
 */
export function extractBioSuggestions(
  sourceText: string,
  offsetBase: number,
  snapshot: HelperSnapshot,
  memory: HelperMemory
): ExtractionOutput {
  const sentences = splitSentencesWithOffsets(sourceText, offsetBase);
  const found: HelperSuggestionItem[] = [];
  const seenFingerprints = new Set<string>();
  const unmatched: Array<{ text: string; start: number }> = [];

  for (const sentence of sentences) {
    let matchedAnything = false;
    const text = sentence.text;

    // Pattern 1: "studies <course>" (e.g. "Mina studies accounting.")
    const studyMatch =
      /\bstudies\s+([a-z][a-z\s&-]{1,36}?)(?=[.,;!?\n]|\s+(?:and|while|at|on|in)\b|$)/i.exec(
        text
      );
    if (studyMatch) {
      const title = toTitleCase(studyMatch[1].replace(/\s+at\s+.*/i, ''));
      const slug = normalizeActivityKey(title);
      if (slug) {
        const fp = `activity:${slug}`;
        if (!seenFingerprints.has(fp)) {
          seenFingerprints.add(fp);
          found.push({
            id: `sug-act-${slug}`,
            fingerprint: fp,
            group: 'career',
            kind: 'activity',
            status: 'pending',
            originalQuote: text,
            sourceSpan: { start: sentence.start, end: sentence.end },
            activityTitle: title,
          });
        }
        matchedAnything = true;
      }
    }

    // Pattern 2: "works at [the] <place>" (+ optional weekday and start/end times)
    const workMatch =
      /\bworks?\s+(?:at|in)\s+(?:the\s+)?([a-z][a-z\s&-]{1,36}?)(?=[.,;!?\n]|\s+(?:until|till|from|on|every|and|in)\b|$)/i.exec(
        text
      );
    if (workMatch) {
      const placeTitle = toTitleCase(workMatch[1]);
      const placeSlug = normalizeActivityKey(placeTitle);
      if (placeSlug) {
        const actFp = `activity:${placeSlug}`;
        if (!seenFingerprints.has(actFp)) {
          seenFingerprints.add(actFp);
          found.push({
            id: `sug-act-${placeSlug}`,
            fingerprint: actFp,
            group: 'career',
            kind: 'activity',
            status: 'pending',
            originalQuote: text,
            sourceSpan: { start: sentence.start, end: sentence.end },
            activityTitle: placeTitle,
          });
        }
        matchedAnything = true;

        // Parse optional weekly shift info in the same sentence
        const dayMatch =
          /\b(?:on|every)\s+(mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?)\b|\b(mondays|tuesdays|wednesdays|thursdays|fridays|saturdays|sundays)\b/i.exec(
            text
          );
        const rawDay = (dayMatch?.[1] ?? dayMatch?.[2] ?? '').toLowerCase();
        const dayOfWeek = rawDay ? (WEEKDAY_WORD_TO_INDEX[rawDay] ?? null) : null;

        let startTime = '';
        let endTime = '';
        const rangeMatch =
          /\bfrom\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s*(?:to|until|till|-|–)\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm))/i.exec(
            text
          );
        if (rangeMatch) {
          const endParsed = parseTimePhrase(rangeMatch[2]);
          const startRaw = /[ap]m/i.test(rangeMatch[1])
            ? rangeMatch[1]
            : `${rangeMatch[1]} ${/pm/i.test(rangeMatch[2]) ? 'pm' : 'am'}`;
          startTime = parseTimePhrase(startRaw);
          endTime = endParsed;
        } else {
          const untilMatch = /\b(?:until|till)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm))/i.exec(
            text
          );
          if (untilMatch) {
            endTime = parseTimePhrase(untilMatch[1]);
          }
          const fromMatch = /\bfrom\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm))/i.exec(text);
          if (fromMatch) {
            startTime = parseTimePhrase(fromMatch[1]);
          }
        }

        if (dayOfWeek !== null || startTime || endTime) {
          const daySlug = dayOfWeek !== null ? WEEKDAY_NAMES[dayOfWeek].toLowerCase() : 'any';
          const shiftFp = `shift:${placeSlug}:${daySlug}:${startTime || 'nostart'}-${endTime || 'noend'}`;
          if (!seenFingerprints.has(shiftFp)) {
            seenFingerprints.add(shiftFp);
            found.push({
              id: `sug-shift-${placeSlug}-${daySlug}`,
              fingerprint: shiftFp,
              group: 'routines',
              kind: 'shift',
              status: 'pending',
              originalQuote: text,
              sourceSpan: { start: sentence.start, end: sentence.end },
              shiftProposal: {
                activityTitle: placeTitle,
                label: placeTitle,
                dayOfWeek,
                startTime,
                endTime,
                note: '',
              },
            });
          }
        }
      }
    }

    // Pattern 3: "keeps <item> in [a/an/the] <container>" (e.g. blue tin keepsake)
    const keepsMatch =
      /\bkeeps?\s+(.+?)\s+in\s+(?:a|an|the)\s+([^.!?\n]+)/i.exec(text);
    if (keepsMatch) {
      const itemPart = keepsMatch[1].trim();
      const containerPart = keepsMatch[2].trim().replace(/[.!?]+$/, '');
      const fullPhrase = `Keeps ${itemPart} in a ${containerPart}.`;
      const personMatch = /\bwith\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/.exec(itemPart);
      const personName = personMatch ? personMatch[1].trim() : null;
      const tags: string[] = [];
      if (/\b(train|rail|ticket|trip|trips)\b/i.test(text)) {
        tags.push('rail trips');
      }
      const fp = `keepsake:${slugify(containerPart)}:${slugify(itemPart).slice(0, 32)}`;
      if (!seenFingerprints.has(fp)) {
        seenFingerprints.add(fp);
        found.push({
          id: `sug-keep-${slugify(containerPart) || 'item'}`,
          fingerprint: fp,
          group: 'keepsakes',
          kind: 'keepsake',
          status: 'pending',
          originalQuote: text,
          sourceSpan: { start: sentence.start, end: sentence.end },
          keepsakeProposal: {
            fieldName: 'Keepsakes',
            text: fullPhrase,
            tags,
            personName,
          },
        });
      }
      matchedAnything = true;
    }

    if (!matchedAnything) {
      unmatched.push({ text, start: sentence.start });
    }
  }

  const { items, usedStarts } = applyWrittenCorrections(found, sentences);
  const unsupportedSentences = unmatched.filter((entry) => !usedStarts.has(entry.start));

  let unsupportedNote: string | null = null;
  if (sentences.length === 0) {
    unsupportedNote =
      'Add a short sentence to organise. Nothing was changed or sent.';
  } else if (items.length === 0) {
    unsupportedNote =
      'This local demo only extracts study, workplace, weekly shift, and keepsake patterns (e.g. “keeps the train tickets ... in a blue tin.”). Your original text is kept unchanged.';
  } else if (unsupportedSentences.length > 0) {
    unsupportedNote = `Some wording wasn’t matched by this local demo and was left untouched in your Bio (${unsupportedSentences.length} ${unsupportedSentences.length === 1 ? 'sentence' : 'sentences'}).`;
  }

  const reconciled = reconcileSuggestionsWithLiveState(
    items,
    snapshot,
    snapshot.activities,
    snapshot.shifts,
    memory.corrections,
    memory.dismissedFingerprints,
    snapshot.customDetails ?? []
  );

  return { items: reconciled, unsupportedNote };
}

/**
 * Checks every suggestion against LIVE state (both when showing results and before applying).
 * - Reuses existing activities (never duplicates Bookshop or Accounting).
 * - Respects saved corrections from earlier reviews.
 * - Respects dismissed fingerprints across repeat runs.
 * - Marks shift proposals stale with an honest reason if the live shift moved while waiting.
 */
export function reconcileSuggestionsWithLiveState(
  items: HelperSuggestionItem[],
  snapshot: HelperSnapshot,
  liveActivities: CareerActivity[],
  liveShifts: RoutineShift[],
  corrections: HelperCorrectionRecord[],
  dismissedFingerprints: string[],
  liveCustomDetails: CustomDetail[] = []
): HelperSuggestionItem[] {
  const dismissedSet = new Set(dismissedFingerprints);

  return items.map((item) => {
    if (item.status === 'accepted' || item.status === 'dismissed') {
      return item;
    }

    if (item.kind === 'keepsake' && item.keepsakeProposal) {
      const effectiveText = (item.editedKeepsake?.text ?? item.keepsakeProposal.text)
        .trim()
        .toLowerCase();
      const existing = liveCustomDetails.find((d) => {
        const dt = d.text.trim().toLowerCase();
        const dq = (d.sourceQuote ?? '').trim().toLowerCase();
        return (
          (effectiveText && dt === effectiveText) ||
          (dq && dq === item.originalQuote.trim().toLowerCase())
        );
      });
      if (existing) {
        return {
          ...item,
          status: 'already-there' as const,
          matchedId: existing.id,
          statusReason: 'Already saved in Keepsakes',
        };
      }
      if (dismissedSet.has(item.fingerprint) && item.status === 'pending') {
        return {
          ...item,
          status: 'dismissed' as const,
          statusReason: 'Dismissed earlier',
        };
      }
      return item;
    }

    if (item.kind === 'activity') {
      const targetTitle = (item.editedTitle ?? item.activityTitle ?? '').trim();
      const existing = findMatchingActivity(targetTitle, liveActivities);
      if (existing) {
        return {
          ...item,
          status: 'already-there' as const,
          matchedId: existing.id,
          statusReason: 'Already there — will reuse existing entry',
        };
      }
      if (dismissedSet.has(item.fingerprint) && item.status === 'pending') {
        return {
          ...item,
          status: 'dismissed' as const,
          statusReason: 'Dismissed earlier',
        };
      }
      return item;
    }

    // kind === 'shift'
    const proposal = item.shiftProposal;
    if (!proposal) return item;

    const effective = item.editedShift ?? proposal;
    const matchedAct = findMatchingActivity(proposal.activityTitle, liveActivities);
    const liveLinkedShifts = findShiftsForActivity(
      matchedAct,
      proposal.activityTitle,
      liveShifts
    );
    const snapshotAct = findMatchingActivity(proposal.activityTitle, snapshot.activities);
    const snapshotLinkedShifts = findShiftsForActivity(
      snapshotAct,
      proposal.activityTitle,
      snapshot.shifts
    );

    // 1. Check persisted correction memory (e.g. Friday -> Thursday corrected earlier)
    const priorCorrection = findMatchingCorrection(item, corrections);
    if (priorCorrection) {
      const correctedShift = liveShifts.find((s) => s.id === priorCorrection.targetId);
      const corrDayName =
        priorCorrection.correctedDay !== null
          ? WEEKDAY_NAMES[priorCorrection.correctedDay]
          : 'your chosen day';
      const origDayName =
        priorCorrection.originalDay !== null
          ? WEEKDAY_NAMES[priorCorrection.originalDay]
          : 'original';
      if (correctedShift || priorCorrection.correctedDay !== null) {
        return {
          ...item,
          status: 'already-there' as const,
          matchedId: correctedShift?.id ?? priorCorrection.targetId,
          statusReason: `Respects your correction to ${corrDayName}s (original wording said ${origDayName}s)`,
        };
      }
    }

    // 2. Check if user edited the actual shift while this helper request was running/held
    if (snapshotLinkedShifts.length > 0 && liveLinkedShifts.length > 0) {
      const liveShift = liveLinkedShifts[0];
      const snapShift = snapshotLinkedShifts[0];
      const changedWhileWaiting =
        liveShift.dayOfWeek !== snapShift.dayOfWeek ||
        liveShift.startTime !== snapShift.startTime ||
        liveShift.endTime !== snapShift.endTime;
      if (changedWhileWaiting) {
        const origLabel =
          proposal.dayOfWeek !== null ? WEEKDAY_NAMES[proposal.dayOfWeek] : 'Original';
        const chosenLabel =
          liveShift.dayOfWeek !== null ? WEEKDAY_NAMES[liveShift.dayOfWeek] : 'updated';
        return {
          ...item,
          status: 'stale' as const,
          matchedId: liveShift.id,
          statusReason: `${origLabel} hours left out · You chose ${chosenLabel}`,
        };
      }
    }

    // 3. Check live shift matching or differing from the proposed shift
    if (liveLinkedShifts.length > 0) {
      const liveShift = liveLinkedShifts[0];
      const sameExactShift =
        liveShift.dayOfWeek === effective.dayOfWeek &&
        liveShift.startTime === effective.startTime &&
        liveShift.endTime === effective.endTime;
      if (sameExactShift) {
        return {
          ...item,
          status: 'already-there' as const,
          matchedId: liveShift.id,
          statusReason: `Already saved (${formatShiftSummary(liveShift)})`,
        };
      }

      // Live shift exists on a DIFFERENT day/time and user did not edit inside review
      if (!item.editedShift) {
        const origLabel =
          proposal.dayOfWeek !== null ? WEEKDAY_NAMES[proposal.dayOfWeek] : 'Original';
        const liveLabel =
          liveShift.dayOfWeek !== null
            ? WEEKDAY_NAMES[liveShift.dayOfWeek]
            : formatShiftSummary(liveShift);
        return {
          ...item,
          status: 'stale' as const,
          matchedId: liveShift.id,
          statusReason: `${origLabel} hours left out · Saved shift is ${liveLabel}`,
        };
      }
    }

    if (dismissedSet.has(item.fingerprint) && item.status === 'pending') {
      return {
        ...item,
        status: 'dismissed' as const,
        statusReason: 'Dismissed earlier',
      };
    }

    return item;
  });
}

export function getSuggestionDisplayTitle(item: HelperSuggestionItem): string {
  if (item.kind === 'activity') {
    const title = (item.editedTitle ?? item.activityTitle ?? '').trim() || 'Activity';
    return item.status === 'already-there' ? title : `Add ${title}`;
  }
  if (item.kind === 'keepsake') {
    const field = (item.editedKeepsake?.fieldName ?? item.keepsakeProposal?.fieldName ?? 'Keepsakes').trim() || 'Keepsakes';
    const text = (item.editedKeepsake?.text ?? item.keepsakeProposal?.text ?? '').trim();
    const short = text.length > 54 ? `${text.slice(0, 54).trim()}…` : text;
    return short ? `${field} · ${short}` : field;
  }
  const effective = item.editedShift ?? item.shiftProposal;
  if (!effective) return 'Shift';
  return `${effective.label || item.shiftProposal?.activityTitle || 'Shift'} · ${formatShiftSummary(effective)}`;
}

export function getShiftCorrectionBadge(
  item: HelperSuggestionItem
): string | null {
  if (item.kind !== 'shift' || !item.shiftProposal) return null;
  const effective = item.editedShift ?? item.shiftProposal;
  const origDay = item.shiftProposal.dayOfWeek;
  const newDay = effective.dayOfWeek;
  const parts: string[] = [];
  if (origDay !== newDay && newDay !== null && origDay !== null) {
    parts.push(`${WEEKDAY_NAMES[newDay]} (Bio says ${WEEKDAY_NAMES[origDay]}s)`);
  } else if (item.shiftProposal.endTime !== effective.endTime) {
    const endLabel = formatTimeLabel(effective.endTime) || 'unset';
    parts.push(`End time ${endLabel}`);
  }
  if (parts.length === 0) return null;
  return parts.join(' · ');
}

export interface ApplySuggestionsResult {
  nextActivities: CareerActivity[];
  nextShifts: RoutineShift[];
  nextCorrections: HelperCorrectionRecord[];
  nextCustomDetails: CustomDetail[];
  nextPeople: PersonEntry[];
  updatedItems: HelperSuggestionItem[];
  appliedCount: number;
  skippedCount: number;
}

/**
 * Atomically applies selected pending suggestions against LIVE state.
 * Never duplicates existing activities or people, and never overwrites newer shifts.
 */
export function applyAcceptedSuggestions(
  allItems: HelperSuggestionItem[],
  idsToApply: string[],
  snapshot: HelperSnapshot,
  liveActivities: CareerActivity[],
  liveShifts: RoutineShift[],
  liveCorrections: HelperCorrectionRecord[],
  dismissedFingerprints: string[],
  nowIso = new Date().toISOString(),
  liveCustomDetails: CustomDetail[] = [],
  livePeople: PersonEntry[] = []
): ApplySuggestionsResult {
  // Always reconcile right before mutating so concurrent edits win!
  const reconciled = reconcileSuggestionsWithLiveState(
    allItems,
    snapshot,
    liveActivities,
    liveShifts,
    liveCorrections,
    dismissedFingerprints,
    liveCustomDetails
  );

  const idSet = new Set(idsToApply);
  const nextActivities = liveActivities.map((a) => ({ ...a }));
  const nextShifts = liveShifts.map((s) => ({ ...s }));
  const nextCorrections = liveCorrections.map((c) => ({ ...c }));
  const nextCustomDetails = liveCustomDetails.map((d) => ({
    ...d,
    tags: [...d.tags],
    linkedPersonIds: [...d.linkedPersonIds],
    linkedStoryIds: [...d.linkedStoryIds],
  }));
  const nextPeople = livePeople.map((p) => ({ ...p }));
  let appliedCount = 0;
  let skippedCount = 0;

  // Apply activities first so shifts can link cleanly to newly created OR reused activities
  const orderedIds = [
    ...reconciled.filter((i) => i.kind === 'activity' && idSet.has(i.id)).map((i) => i.id),
    ...reconciled.filter((i) => i.kind === 'shift' && idSet.has(i.id)).map((i) => i.id),
    ...reconciled.filter((i) => i.kind === 'keepsake' && idSet.has(i.id)).map((i) => i.id),
  ];

  const updatedById = new Map<string, HelperSuggestionItem>(
    reconciled.map((item) => [item.id, item])
  );

  for (const id of orderedIds) {
    const item = updatedById.get(id);
    if (!item) continue;
    if (item.status !== 'pending') {
      skippedCount += 1;
      continue;
    }

    if (item.kind === 'activity') {
      const title = (item.editedTitle ?? item.activityTitle ?? '').trim();
      if (!title) {
        skippedCount += 1;
        continue;
      }
      const existing = findMatchingActivity(title, nextActivities);
      if (existing) {
        updatedById.set(id, {
          ...item,
          status: 'already-there',
          matchedId: existing.id,
          statusReason: 'Already there — reused existing entry',
        });
        skippedCount += 1;
        continue;
      }
      const newAct = createEmptyActivity(
        `act-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        title,
        nowIso
      );
      nextActivities.push(newAct);
      appliedCount += 1;
      updatedById.set(id, {
        ...item,
        status: 'accepted',
        matchedId: newAct.id,
        statusReason: `Added ${title} to Career / Student Life`,
      });
    } else if (item.kind === 'shift' && item.shiftProposal) {
      const proposal = item.shiftProposal;
      const effective = item.editedShift ?? proposal;
      // Ensure linked activity exists or reuse it (never duplicate Bookshop!)
      let linkedAct = findMatchingActivity(proposal.activityTitle, nextActivities);
      if (!linkedAct) {
        linkedAct = createEmptyActivity(
          `act-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
          proposal.activityTitle,
          nowIso
        );
        nextActivities.push(linkedAct);
        // Also mark any matching pending activity item as accepted/reused
        for (const [otherId, other] of updatedById.entries()) {
          if (
            other.kind === 'activity' &&
            other.status === 'pending' &&
            normalizeActivityKey(other.editedTitle ?? other.activityTitle ?? '') ===
              normalizeActivityKey(proposal.activityTitle)
          ) {
            updatedById.set(otherId, {
              ...other,
              status: 'accepted',
              matchedId: linkedAct.id,
              statusReason: `Added ${linkedAct.title} to Career / Student Life`,
            });
          }
        }
      }

      const existingLinkedShifts = findShiftsForActivity(
        linkedAct,
        proposal.activityTitle,
        nextShifts
      );
      if (existingLinkedShifts.length > 0 && !item.editedShift) {
        const existingShift = existingLinkedShifts[0];
        const origLabel =
          proposal.dayOfWeek !== null ? WEEKDAY_NAMES[proposal.dayOfWeek] : 'Original';
        const liveLabel =
          existingShift.dayOfWeek !== null
            ? WEEKDAY_NAMES[existingShift.dayOfWeek]
            : formatShiftSummary(existingShift);
        updatedById.set(id, {
          ...item,
          status: 'stale',
          matchedId: existingShift.id,
          statusReason: `${origLabel} hours left out · You chose ${liveLabel}`,
        });
        skippedCount += 1;
        continue;
      }

      const createdShift = {
        ...createEmptyShift(
          `shift-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
          {
            activityId: linkedAct.id,
            label: effective.label.trim() || linkedAct.title,
            dayOfWeek: effective.dayOfWeek,
          },
          nowIso
        ),
        startTime: effective.startTime,
        endTime: effective.endTime,
        note: effective.note,
      };
      nextShifts.push(createdShift);
      appliedCount += 1;

      const dayChanged = proposal.dayOfWeek !== effective.dayOfWeek;
      const endChanged = proposal.endTime !== effective.endTime;
      if (dayChanged || endChanged) {
        const origDayLabel =
          proposal.dayOfWeek !== null ? WEEKDAY_NAMES[proposal.dayOfWeek] : 'unset';
        const corrDayLabel =
          effective.dayOfWeek !== null ? WEEKDAY_NAMES[effective.dayOfWeek] : 'unset';
        const reason = dayChanged
          ? `${origDayLabel} to ${corrDayLabel} during review`
          : `End time ${formatTimeLabel(proposal.endTime) || 'unset'} to ${formatTimeLabel(effective.endTime) || 'unset'} during review`;
        nextCorrections.push({
          id: `corr-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
          fingerprint: item.fingerprint,
          targetType: 'shift',
          targetId: createdShift.id,
          originalQuote: item.originalQuote,
          originalDay: proposal.dayOfWeek,
          correctedDay: effective.dayOfWeek,
          originalEndTime: proposal.endTime,
          correctedEndTime: effective.endTime,
          reason,
          createdAt: nowIso,
        });
      }

      updatedById.set(id, {
        ...item,
        status: 'accepted',
        matchedId: createdShift.id,
        statusReason: dayChanged
          ? `Saved on ${effective.dayOfWeek !== null ? WEEKDAY_NAMES[effective.dayOfWeek] : 'chosen day'}s · original wording kept`
          : `Added to Routines (${formatShiftSummary(createdShift)})`,
      });
    } else if (item.kind === 'keepsake' && item.keepsakeProposal) {
      const prop = item.keepsakeProposal;
      const effectiveField = (item.editedKeepsake?.fieldName ?? prop.fieldName).trim() || 'Keepsakes';
      const effectiveText = (item.editedKeepsake?.text ?? prop.text).trim();
      const effectiveTags = item.editedKeepsake?.tags ?? prop.tags;
      if (!effectiveText) {
        skippedCount += 1;
        continue;
      }
      const linkedPersonIds: string[] = [];
      if (prop.personName) {
        const target = prop.personName.trim().toLowerCase();
        let existingPerson = nextPeople.find((p) => p.name.trim().toLowerCase() === target);
        if (!existingPerson) {
          existingPerson = createEmptyPerson(
            `person-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
            prop.personName.trim(),
            { isFriend: true },
            nowIso
          );
          nextPeople.push(existingPerson);
        }
        linkedPersonIds.push(existingPerson.id);
      }
      const newDetail = createEmptyCustomDetail(
        `detail-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        {
          fieldName: effectiveField,
          text: effectiveText,
          tags: effectiveTags,
          linkedPersonIds,
          sourceQuote: item.originalQuote,
          sourceSpan: item.sourceSpan,
        },
        nowIso
      );
      nextCustomDetails.push(newDetail);
      appliedCount += 1;
      updatedById.set(id, {
        ...item,
        status: 'accepted',
        matchedId: newDetail.id,
        statusReason: prop.personName
          ? `Added to ${effectiveField} · linked to ${prop.personName}`
          : `Added to ${effectiveField}`,
      });
    }
  }

  return {
    nextActivities,
    nextShifts,
    nextCorrections,
    nextCustomDetails,
    nextPeople,
    updatedItems: reconciled.map((item) => updatedById.get(item.id) ?? item),
    appliedCount,
    skippedCount,
  };
}

export function getPendingSuggestionCount(
  review: HelperReviewSession | null | undefined
): number {
  if (!review || review.status !== 'ready') return 0;
  return review.items.filter((i) => i.status === 'pending').length;
}

export function isHelperReviewReopenable(
  review: HelperReviewSession | null | undefined
): boolean {
  if (!review) return false;
  if (review.status === 'working' || review.status === 'failed' || review.status === 'unsupported') {
    return true;
  }
  if (review.status === 'ready') {
    return review.items.some((i) => i.status === 'pending');
  }
  return false;
}

export function findExactTextRange(
  fullBio: string,
  span: HelperTextSpan,
  quote: string
): HelperTextSpan | null {
  if (!fullBio) return null;
  if (
    span.start >= 0 &&
    span.end <= fullBio.length &&
    span.end > span.start &&
    fullBio.slice(span.start, span.end) === quote
  ) {
    return span;
  }
  const idx = fullBio.indexOf(quote);
  if (idx !== -1) {
    return { start: idx, end: idx + quote.length };
  }
  return null;
}

export function getCorrectionForShift(
  shiftId: string,
  corrections: HelperCorrectionRecord[] | undefined
): HelperCorrectionRecord | undefined {
  if (!corrections || corrections.length === 0) return undefined;
  return corrections.find((c) => c.targetType === 'shift' && c.targetId === shiftId);
}
