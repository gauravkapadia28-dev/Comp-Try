import { TOPIC_DEFINITIONS } from '../constants/topics';
import type {
  CareerActivity,
  CustomDetail,
  HeightEntry,
  HelperTextSpan,
  LinkedRoutineEntry,
  NavStackFrame,
  PersonEntry,
  PhysicalMark,
  RoutineShift,
  StoryEvent,
  TextingPreference,
  TextsFirstValue,
  TopicMap,
} from '../types/companion';
import { formatShiftSummary } from '../constants/schedule';

export function createEmptyHeight(): HeightEntry {
  return {
    value: '',
    inches: '',
    unit: 'cm',
    note: '',
  };
}

export function createDefaultTextingPreference(): TextingPreference {
  return {
    textsFirst: 'sometimes',
    source: 'default',
    quietTexterDecision: 'none',
    manualAfterTag: false,
  };
}

export function createEmptyPerson(
  id: string,
  name = '',
  options?: { isFriend?: boolean; isFamily?: boolean },
  nowIso = new Date().toISOString()
): PersonEntry {
  return {
    id,
    name,
    note: '',
    isFriend: options?.isFriend ?? false,
    isFamily: options?.isFamily ?? false,
    whatTogether: '',
    whatsChanged: '',
    callsEachOther: '',
    countsOn: '',
    updatedAt: nowIso,
  };
}

export function createEmptyStory(
  id: string,
  title = '',
  nowIso = new Date().toISOString()
): StoryEvent {
  return {
    id,
    title,
    account: '',
    whenWhere: '',
    whatStayed: '',
    personIds: [],
    updatedAt: nowIso,
  };
}

export function createEmptyMark(
  id: string,
  label = '',
  location = '',
  nowIso = new Date().toISOString()
): PhysicalMark {
  return {
    id,
    label,
    location,
    note: '',
    storyId: null,
    updatedAt: nowIso,
  };
}

export function createEmptyLinkedEntry(
  id: string,
  title = '',
  nowIso = new Date().toISOString()
): LinkedRoutineEntry {
  return {
    id,
    title,
    detail: '',
    extra: '',
    routineShiftId: null,
    updatedAt: nowIso,
  };
}

export function createEmptyCustomDetail(
  id: string,
  input?: {
    fieldName?: string;
    text?: string;
    tags?: string[];
    linkedPersonIds?: string[];
    linkedStoryIds?: string[];
    linkedShiftId?: string | null;
    sourceQuote?: string | null;
    sourceSpan?: HelperTextSpan | null;
  },
  nowIso = new Date().toISOString()
): CustomDetail {
  return {
    id,
    fieldName: input?.fieldName?.trim() ?? '',
    text: input?.text ?? '',
    tags: input?.tags ?? [],
    linkedPersonIds: input?.linkedPersonIds ?? [],
    linkedStoryIds: input?.linkedStoryIds ?? [],
    linkedShiftId: input?.linkedShiftId ?? null,
    sourceQuote: input?.sourceQuote ?? null,
    sourceSpan: input?.sourceSpan ?? null,
    updatedAt: nowIso,
  };
}

export function formatHeightSummary(height: HeightEntry | undefined): string {
  if (!height) return '';
  const val = height.value.trim();
  const inches = height.inches.trim();
  const parts: string[] = [];
  if (val) {
    if (height.unit === 'ft-in') {
      parts.push(inches ? `${val} ft ${inches} in` : `${val} ft`);
    } else {
      parts.push(`${val} ${height.unit}`);
    }
  }
  if (height.note.trim()) parts.push(height.note.trim());
  return parts.join(' · ');
}

export function normalizeTag(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function hasQuietTexterTag(tags: string[] | undefined): boolean {
  if (!tags) return false;
  return tags.some((t) => t.trim().toLowerCase() === 'quiet texter');
}

export function getTextsFirstLabel(value: TextsFirstValue): string {
  if (value === 'rarely') return 'Rarely';
  if (value === 'often') return 'Often';
  return 'Sometimes';
}

export function getTextsFirstCredit(pref: TextingPreference): string {
  if (pref.source === 'manual') return 'Set by you';
  if (pref.source === 'quiet-texter') return 'From quiet texter';
  return '';
}

export function applyQuietTexterDecision(
  pref: TextingPreference,
  decision: 'keep-only' | 'approved'
): TextingPreference {
  if (decision === 'keep-only') {
    return {
      ...pref,
      quietTexterDecision: 'keep-only',
    };
  }
  return {
    textsFirst: 'rarely',
    source: 'quiet-texter',
    quietTexterDecision: 'approved',
    manualAfterTag: false,
  };
}

export function applyManualTextsFirst(
  pref: TextingPreference,
  value: TextsFirstValue,
  quietTexterTagPresent: boolean
): TextingPreference {
  return {
    ...pref,
    textsFirst: value,
    source: 'manual',
    manualAfterTag: quietTexterTagPresent || pref.manualAfterTag,
  };
}

/**
 * Removes a tag from Behaviour.
 * - If user manually changed Texts first after the tag existed, keep their manual choice!
 * - Otherwise, if quiet texter was approved and never manually overridden, restore Sometimes.
 */
export function removeBehaviourTag(
  tags: string[],
  tagToRemove: string,
  pref: TextingPreference
): { nextTags: string[]; nextPref: TextingPreference } {
  const target = tagToRemove.trim().toLowerCase();
  const nextTags = tags.filter((t) => t.trim().toLowerCase() !== target);
  if (target !== 'quiet texter') {
    return { nextTags, nextPref: pref };
  }
  if (pref.source === 'manual') {
    return {
      nextTags,
      nextPref: {
        ...pref,
        quietTexterDecision: 'none',
      },
    };
  }
  return {
    nextTags,
    nextPref: {
      textsFirst: pref.source === 'quiet-texter' ? 'sometimes' : pref.textsFirst,
      source: 'default',
      quietTexterDecision: 'none',
      manualAfterTag: false,
    },
  };
}

export function findPeopleByName(
  people: PersonEntry[],
  nameQuery: string
): PersonEntry[] {
  const q = nameQuery.trim().toLowerCase();
  if (!q) return people;
  return people.filter((p) => p.name.trim().toLowerCase().includes(q));
}

export function getPersonSubtitle(
  person: PersonEntry,
  residentPersonIds: string[] = []
): string {
  const parts: string[] = [];
  if (person.isFriend) parts.push('Friend');
  if (person.isFamily) parts.push('Family');
  if (residentPersonIds.includes(person.id)) parts.push('Lives with them');
  if (person.note.trim()) parts.push(person.note.trim());
  return parts.join(' · ') || 'Person';
}

export function getMarkDisplayTitle(mark: PhysicalMark): string {
  const loc = mark.location.trim();
  const lbl = mark.label.trim();
  if (loc && lbl) return `${loc} · ${lbl}`;
  if (loc) return loc;
  if (lbl) return lbl;
  return 'Untitled mark';
}

export function getStoryDisplayTitle(story: StoryEvent): string {
  if (story.title.trim()) return story.title.trim();
  const acct = story.account.trim();
  if (acct) return acct.length > 48 ? `${acct.slice(0, 48).trim()}…` : acct;
  return 'Untitled story';
}

export function getCustomDetailFieldLabel(detail: CustomDetail): string {
  return detail.fieldName.trim() || 'Unfiled';
}

export function groupCustomDetailsByField(
  details: CustomDetail[]
): Array<{ fieldName: string; isUnfiled: boolean; items: CustomDetail[] }> {
  const map = new Map<string, CustomDetail[]>();
  for (const item of details) {
    if (!item.text.trim() && item.tags.length === 0) continue;
    const key = item.fieldName.trim();
    const list = map.get(key) ?? [];
    list.push(item);
    map.set(key, list);
  }
  const groups = Array.from(map.entries()).map(([key, items]) => ({
    fieldName: key || 'Unfiled',
    isUnfiled: key.length === 0,
    items,
  }));
  // Keep named fields (like Keepsakes) first, Unfiled last if both exist
  return groups.sort((a, b) => {
    if (a.isUnfiled !== b.isUnfiled) return a.isUnfiled ? 1 : -1;
    return a.fieldName.localeCompare(b.fieldName);
  });
}

export function getAllCustomFieldNames(details: CustomDetail[]): string[] {
  const names = new Set<string>();
  for (const item of details) {
    const trimmed = item.fieldName.trim();
    if (trimmed) names.add(trimmed);
  }
  return Array.from(names).sort((a, b) => a.localeCompare(b));
}

export function getAllProfileTags(details: CustomDetail[], behaviourTags: string[]): string[] {
  const tags = new Set<string>();
  for (const t of behaviourTags) {
    if (t.trim()) tags.add(t.trim());
  }
  for (const d of details) {
    for (const t of d.tags) {
      if (t.trim()) tags.add(t.trim());
    }
  }
  return Array.from(tags).sort((a, b) => a.localeCompare(b));
}

export function pushNavFrame(
  stack: NavStackFrame[] | undefined,
  frame: NavStackFrame
): NavStackFrame[] {
  const base = stack ? [...stack] : [];
  const last = base[base.length - 1];
  if (
    last &&
    last.screen === frame.screen &&
    last.topicId === frame.topicId &&
    last.routeMode === frame.routeMode &&
    last.focusId === frame.focusId
  ) {
    return base;
  }
  base.push(frame);
  return base.slice(-24);
}

export function popNavFrame(
  stack: NavStackFrame[] | undefined
): { popped: NavStackFrame | null; nextStack: NavStackFrame[] } {
  if (!stack || stack.length === 0) {
    return { popped: null, nextStack: [] };
  }
  const nextStack = [...stack];
  const popped = nextStack.pop() ?? null;
  return { popped, nextStack };
}

export interface SearchableProfileSnapshot {
  bio: string;
  appearance: string;
  topics: TopicMap;
  activities: CareerActivity[];
  shifts: RoutineShift[];
  people: PersonEntry[];
  stories: StoryEvent[];
  residentPersonIds: string[];
  height?: HeightEntry;
  marks: PhysicalMark[];
  behaviourTags: string[];
  familyEntries: LinkedRoutineEntry[];
  interestEntries: LinkedRoutineEntry[];
  customDetails: CustomDetail[];
}

export type ProfileSearchResultKind =
  | 'custom-detail'
  | 'bio'
  | 'person'
  | 'story'
  | 'mark'
  | 'activity'
  | 'shift'
  | 'topic'
  | 'family-entry'
  | 'interest-entry';

export interface ProfileSearchResult {
  id: string;
  kind: ProfileSearchResultKind;
  title: string;
  snippet: string;
  topicId: string;
  topicLabel: string;
  tags: string[];
  linkedPersonIds: string[];
  linkedPersonNames: string[];
  entryId?: string;
  sourceQuote?: string | null;
  sourceSpan?: HelperTextSpan | null;
  /** True when the Bio also contains the matching passage */
  alsoInBio?: boolean;
}

export interface ProfileSearchFilters {
  query: string;
  topicFilter: string;
  tagFilter: string;
  personFilter: string;
}

function makeSnippet(text: string, query: string): string {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (clean.length <= 108) return clean;
  const q = query.trim().toLowerCase();
  if (!q) return `${clean.slice(0, 108).trim()}…`;
  const idx = clean.toLowerCase().indexOf(q);
  if (idx === -1) return `${clean.slice(0, 108).trim()}…`;
  const start = Math.max(0, idx - 32);
  const end = Math.min(clean.length, idx + q.length + 52);
  return `${start > 0 ? '…' : ''}${clean.slice(start, end).trim()}${end < clean.length ? '…' : ''}`;
}

/**
 * Deterministic offline search across the entire profile including Unfiled and custom fields.
 * Groups a custom detail with its matching Bio passage when both match.
 */
export function searchProfile(
  snapshot: SearchableProfileSnapshot,
  filters: ProfileSearchFilters
): ProfileSearchResult[] {
  const q = filters.query.trim().toLowerCase();
  const topicFilter = filters.topicFilter.trim().toLowerCase();
  const tagFilter = filters.tagFilter.trim().toLowerCase();
  const personFilter = filters.personFilter.trim();

  const personById = new Map(snapshot.people.map((p) => [p.id, p]));
  const results: ProfileSearchResult[] = [];
  const bioMatchedByDetail = new Set<string>();

  const matchesFilters = (item: {
    haystack: string;
    topicId: string;
    topicLabel: string;
    tags: string[];
    linkedPersonIds: string[];
  }): boolean => {
    if (topicFilter) {
      const tKey = item.topicId.toLowerCase();
      const lKey = item.topicLabel.toLowerCase();
      if (tKey !== topicFilter && lKey !== topicFilter) return false;
    }
    if (tagFilter) {
      if (!item.tags.some((t) => t.trim().toLowerCase() === tagFilter)) return false;
    }
    if (personFilter) {
      if (!item.linkedPersonIds.includes(personFilter)) return false;
    }
    if (q) {
      const tagText = item.tags.join(' ').toLowerCase();
      const personNames = item.linkedPersonIds
        .map((id) => personById.get(id)?.name ?? '')
        .join(' ')
        .toLowerCase();
      const combined = `${item.haystack.toLowerCase()} ${tagText} ${personNames}`;
      if (!combined.includes(q)) return false;
    }
    return true;
  };

  // 1. Custom details (Keepsakes, Unfiled, or any user-created field)
  for (const detail of snapshot.customDetails) {
    const fieldLabel = getCustomDetailFieldLabel(detail);
    const topicId = detail.fieldName.trim()
      ? `field:${detail.fieldName.trim().toLowerCase()}`
      : 'unfiled';
    const bioAlsoMatches =
      Boolean(q) &&
      Boolean(detail.sourceQuote) &&
      detail.sourceQuote!.toLowerCase().includes(q) &&
      snapshot.bio.toLowerCase().includes(q);
    if (
      matchesFilters({
        haystack: `${fieldLabel} ${detail.text} ${detail.sourceQuote ?? ''}`,
        topicId,
        topicLabel: fieldLabel,
        tags: detail.tags,
        linkedPersonIds: detail.linkedPersonIds,
      })
    ) {
      if (bioAlsoMatches && detail.sourceQuote) {
        bioMatchedByDetail.add(detail.sourceQuote.trim().toLowerCase());
      }
      results.push({
        id: `res-detail-${detail.id}`,
        kind: 'custom-detail',
        title: fieldLabel,
        snippet: makeSnippet(detail.text, q),
        topicId,
        topicLabel: fieldLabel,
        tags: detail.tags,
        linkedPersonIds: detail.linkedPersonIds,
        linkedPersonNames: detail.linkedPersonIds
          .map((id) => personById.get(id)?.name ?? '')
          .filter(Boolean),
        entryId: detail.id,
        sourceQuote: detail.sourceQuote,
        sourceSpan: detail.sourceSpan,
        alsoInBio: bioAlsoMatches,
      });
    }
  }

  // 2. Shared People
  for (const p of snapshot.people) {
    const label = p.isFamily && !p.isFriend ? 'Family' : 'Friends';
    const topicId = p.isFamily && !p.isFriend ? 'family' : 'friends';
    const text = [p.name, p.note, p.whatTogether, p.whatsChanged, p.callsEachOther, p.countsOn]
      .filter(Boolean)
      .join(' · ');
    if (
      matchesFilters({
        haystack: text,
        topicId,
        topicLabel: label,
        tags: [],
        linkedPersonIds: [p.id],
      })
    ) {
      results.push({
        id: `res-person-${p.id}`,
        kind: 'person',
        title: p.name.trim() || 'Unnamed person',
        snippet: makeSnippet(getPersonSubtitle(p, snapshot.residentPersonIds), q),
        topicId,
        topicLabel: label,
        tags: [],
        linkedPersonIds: [p.id],
        linkedPersonNames: p.name.trim() ? [p.name.trim()] : [],
        entryId: p.id,
      });
    }
  }

  // 3. Life Story events
  for (const s of snapshot.stories) {
    const text = [s.title, s.account, s.whenWhere, s.whatStayed].filter(Boolean).join(' · ');
    if (
      matchesFilters({
        haystack: text,
        topicId: 'life-story',
        topicLabel: 'Life Story',
        tags: [],
        linkedPersonIds: s.personIds,
      })
    ) {
      results.push({
        id: `res-story-${s.id}`,
        kind: 'story',
        title: getStoryDisplayTitle(s),
        snippet: makeSnippet(s.account || s.whenWhere || s.title, q),
        topicId: 'life-story',
        topicLabel: 'Life Story',
        tags: [],
        linkedPersonIds: s.personIds,
        linkedPersonNames: s.personIds
          .map((id) => personById.get(id)?.name ?? '')
          .filter(Boolean),
        entryId: s.id,
      });
    }
  }

  // 4. Physical marks
  for (const m of snapshot.marks) {
    const text = [m.location, m.label, m.note].filter(Boolean).join(' · ');
    if (
      matchesFilters({
        haystack: text,
        topicId: 'physical-features',
        topicLabel: 'Physical Features',
        tags: [],
        linkedPersonIds: [],
      })
    ) {
      results.push({
        id: `res-mark-${m.id}`,
        kind: 'mark',
        title: getMarkDisplayTitle(m),
        snippet: makeSnippet(m.note || text, q),
        topicId: 'physical-features',
        topicLabel: 'Physical Features',
        tags: [],
        linkedPersonIds: [],
        linkedPersonNames: [],
        entryId: m.id,
      });
    }
  }

  // 5. Career activities
  for (const a of snapshot.activities) {
    const text = [a.title, a.whatItsLike, a.whatNext].filter(Boolean).join(' · ');
    if (
      matchesFilters({
        haystack: text,
        topicId: 'career',
        topicLabel: 'Career / Student Life',
        tags: [],
        linkedPersonIds: [],
      })
    ) {
      results.push({
        id: `res-act-${a.id}`,
        kind: 'activity',
        title: a.title.trim() || 'Untitled activity',
        snippet: makeSnippet(a.whatItsLike || a.whatNext || a.title, q),
        topicId: 'career',
        topicLabel: 'Career / Student Life',
        tags: [],
        linkedPersonIds: [],
        linkedPersonNames: [],
        entryId: a.id,
      });
    }
  }

  // 6. Routine shifts
  for (const sh of snapshot.shifts) {
    const summary = formatShiftSummary(sh);
    const text = [sh.label, summary, sh.note].filter(Boolean).join(' · ');
    if (
      matchesFilters({
        haystack: text,
        topicId: 'routines',
        topicLabel: 'Routines',
        tags: [],
        linkedPersonIds: [],
      })
    ) {
      results.push({
        id: `res-shift-${sh.id}`,
        kind: 'shift',
        title: sh.label.trim() || 'Routine shift',
        snippet: makeSnippet(`${summary}${sh.note ? ` · ${sh.note}` : ''}`, q),
        topicId: 'routines',
        topicLabel: 'Routines',
        tags: [],
        linkedPersonIds: [],
        linkedPersonNames: [],
        entryId: sh.id,
      });
    }
  }

  // 7. Family & Interest structured entries
  for (const fe of snapshot.familyEntries) {
    const text = [fe.title, fe.detail, fe.extra].filter(Boolean).join(' · ');
    if (
      matchesFilters({
        haystack: text,
        topicId: 'family',
        topicLabel: 'Family',
        tags: [],
        linkedPersonIds: [],
      })
    ) {
      results.push({
        id: `res-fam-${fe.id}`,
        kind: 'family-entry',
        title: fe.title.trim() || 'Family entry',
        snippet: makeSnippet(fe.detail || fe.title, q),
        topicId: 'family',
        topicLabel: 'Family',
        tags: [],
        linkedPersonIds: [],
        linkedPersonNames: [],
        entryId: fe.id,
      });
    }
  }

  for (const ie of snapshot.interestEntries) {
    const text = [ie.title, ie.detail, ie.extra].filter(Boolean).join(' · ');
    if (
      matchesFilters({
        haystack: text,
        topicId: 'interests',
        topicLabel: 'Interests',
        tags: [],
        linkedPersonIds: [],
      })
    ) {
      results.push({
        id: `res-int-${ie.id}`,
        kind: 'interest-entry',
        title: ie.title.trim() || 'Interest',
        snippet: makeSnippet(ie.detail || ie.title, q),
        topicId: 'interests',
        topicLabel: 'Interests',
        tags: [],
        linkedPersonIds: [],
        linkedPersonNames: [],
        entryId: ie.id,
      });
    }
  }

  // 8. Topic free-text fields + Behaviour tags + Appearance sketch + Height
  for (const [topicId, data] of Object.entries(snapshot.topics)) {
    if (!data) continue;
    const def = TOPIC_DEFINITIONS[topicId as keyof typeof TOPIC_DEFINITIONS];
    if (!def) continue;
    const extraTags = topicId === 'behaviour' ? snapshot.behaviourTags : [];
    const text = [data.primary, data.d1, data.d2, data.d3].filter(Boolean).join(' · ');
    if (
      text &&
      matchesFilters({
        haystack: text,
        topicId,
        topicLabel: def.title,
        tags: extraTags,
        linkedPersonIds: topicId === 'residence' ? snapshot.residentPersonIds : [],
      })
    ) {
      results.push({
        id: `res-topic-${topicId}`,
        kind: 'topic',
        title: def.title,
        snippet: makeSnippet(text, q),
        topicId,
        topicLabel: def.title,
        tags: extraTags,
        linkedPersonIds: topicId === 'residence' ? snapshot.residentPersonIds : [],
        linkedPersonNames:
          topicId === 'residence'
            ? snapshot.residentPersonIds
                .map((id) => personById.get(id)?.name ?? '')
                .filter(Boolean)
            : [],
      });
    }
  }

  const heightSummary = formatHeightSummary(snapshot.height);
  if (
    (snapshot.appearance.trim() || heightSummary) &&
    matchesFilters({
      haystack: `${snapshot.appearance} ${heightSummary}`,
      topicId: 'physical-features',
      topicLabel: 'Physical Features',
      tags: [],
      linkedPersonIds: [],
    })
  ) {
    results.push({
      id: 'res-char-appearance',
      kind: 'topic',
      title: 'Appearance & height',
      snippet: makeSnippet([snapshot.appearance, heightSummary].filter(Boolean).join(' · '), q),
      topicId: 'physical-features',
      topicLabel: 'Physical Features',
      tags: [],
      linkedPersonIds: [],
      linkedPersonNames: [],
    });
  }

  // 9. Bio passage (when not already grouped into a matching custom detail)
  if (snapshot.bio.trim()) {
    const bioLower = snapshot.bio.toLowerCase();
    const alreadyGrouped =
      Boolean(q) &&
      Array.from(bioMatchedByDetail).some((quote) => quote.includes(q));
    if (
      !alreadyGrouped &&
      matchesFilters({
        haystack: snapshot.bio,
        topicId: 'character',
        topicLabel: 'Bio',
        tags: [],
        linkedPersonIds: [],
      })
    ) {
      const idx = q ? bioLower.indexOf(q) : 0;
      const span =
        idx >= 0 && q
          ? { start: idx, end: idx + q.length }
          : null;
      results.push({
        id: 'res-bio',
        kind: 'bio',
        title: 'Bio',
        snippet: makeSnippet(snapshot.bio, q),
        topicId: 'character',
        topicLabel: 'Bio',
        tags: [],
        linkedPersonIds: [],
        linkedPersonNames: [],
        sourceSpan: span,
        sourceQuote: span ? snapshot.bio.slice(span.start, span.end) : null,
      });
    }
  }

  return results;
}

/**
 * Optional, clearly invented sample ideas for Keepsakes (never prefilled into profiles).
 */
export const INVENTED_KEEPSAKE_IDEAS: Array<{ id: string; text: string; note: string }> = [
  {
    id: 'idea-sketch',
    text: "A customer's sketch of a book cover they could barely remember.",
    note: 'Invented idea',
  },
  {
    id: 'idea-receipt',
    text: 'The receipt from the first book bought with a staff discount.',
    note: 'Invented idea',
  },
  {
    id: 'idea-leaf',
    text: 'A pressed leaf found inside a second-hand atlas.',
    note: 'Invented idea',
  },
];
