import { BIO_WORD_LIMIT, BUILD_ID } from '../constants/build';
import { getProviderName } from '../constants/providers';
import {
  CHAT_CURRENT_DAY_INDEX,
  SAMPLE_WEEK_DAYS,
  formatShiftSummary,
  formatTimeLabel,
  type WeekdayIndex,
} from '../constants/schedule';
import {
  ALL_TOPIC_IDS,
  GUIDED_TOPIC_ORDER,
  TOPIC_DEFINITIONS,
  type EditableTopicId,
  type TopicId,
} from '../constants/topics';
import type {
  AcceptedProfile,
  CareerActivity,
  CharacterDraft,
  CustomDetail,
  HeightEntry,
  LinkedRoutineEntry,
  PendingCharacterEdit,
  PendingEdits,
  PersistedAppState,
  PersonEntry,
  PhysicalMark,
  ProfileSharedExtras,
  ProviderAssignments,
  ResumeMeta,
  RoutineShift,
  ScreenId,
  StoryEvent,
  TextingPreference,
  TopicData,
  TopicMap,
} from '../types/companion';
import {
  formatHeightSummary,
  getMarkDisplayTitle,
  getStoryDisplayTitle,
  getTextsFirstCredit,
  getTextsFirstLabel,
} from './profileLogic';

export const DEFAULT_RESUME_META: ResumeMeta = {
  lastField: null,
  selectionStart: null,
  selectionEnd: null,
  scrollY: 0,
  moreOpen: false,
};

export function createEmptyTopicData(nowIso = new Date().toISOString()): TopicData {
  return {
    primary: '',
    d1: '',
    d2: '',
    d3: '',
    openDetail: null,
    updatedAt: nowIso,
  };
}

export function createEmptyActivity(
  id: string,
  title = '',
  nowIso = new Date().toISOString()
): CareerActivity {
  return {
    id,
    title,
    whatItsLike: '',
    whatNext: '',
    updatedAt: nowIso,
  };
}

export function createEmptyShift(
  id: string,
  options?: { activityId?: string | null; label?: string; dayOfWeek?: WeekdayIndex | null },
  nowIso = new Date().toISOString()
): RoutineShift {
  return {
    id,
    activityId: options?.activityId ?? null,
    label: options?.label ?? '',
    dayOfWeek: options?.dayOfWeek ?? null,
    startTime: '',
    endTime: '',
    note: '',
    updatedAt: nowIso,
  };
}

export function createEmptyDraft(nowIso = new Date().toISOString()): CharacterDraft {
  return {
    name: '',
    bio: '',
    pictureId: null,
    age: '',
    gender: '',
    pronouns: '',
    appearance: '',
    updatedAt: nowIso,
    resume: { ...DEFAULT_RESUME_META },
    topics: {},
    activities: [],
    shifts: [],
    lastTopic: 'character',
    editDetailsFocus: 'guided',
  };
}

export function createEmptyState(nowIso = new Date().toISOString()): PersistedAppState {
  return {
    schemaVersion: 1,
    buildId: BUILD_ID,
    draft: null,
    activeProfile: null,
    pendingEdits: { topics: {} },
    providerAssignments: { chat: null, help: null },
    messages: [],
    unsentMessage: '',
    helperReview: null,
    helperMemory: {
      corrections: [],
      dismissedFingerprints: [],
      composer: null,
    },
    navStack: [],
    searchReturn: null,
    updatedAt: nowIso,
  };
}

/**
 * Counts words reliably across spaces, newlines, punctuation, and unicode text.
 * Never trims or truncates the original string.
 */
export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export interface WordLimitStatus {
  wordCount: number;
  limit: number;
  isOverLimit: boolean;
  wordsOver: number;
}

export function getWordLimitStatus(text: string, limit: number): WordLimitStatus {
  const wordCount = countWords(text);
  const wordsOver = Math.max(0, wordCount - limit);
  return {
    wordCount,
    limit,
    isOverLimit: wordsOver > 0,
    wordsOver,
  };
}

export function getBioLimitStatus(text: string, limit = BIO_WORD_LIMIT): WordLimitStatus {
  return getWordLimitStatus(text, limit);
}

export function isBlankTopicData(data: TopicData | null | undefined): boolean {
  if (!data) return true;
  return (
    data.primary.trim().length === 0 &&
    data.d1.trim().length === 0 &&
    data.d2.trim().length === 0 &&
    data.d3.trim().length === 0
  );
}

export function hasAnyTopicContent(topics: TopicMap | undefined): boolean {
  if (!topics) return false;
  return ALL_TOPIC_IDS.some((id) => !isBlankTopicData(topics[id]));
}

export function isBlankActivity(activity: CareerActivity | null | undefined): boolean {
  if (!activity) return true;
  return (
    activity.title.trim().length === 0 &&
    activity.whatItsLike.trim().length === 0 &&
    activity.whatNext.trim().length === 0
  );
}

export function isBlankShift(shift: RoutineShift | null | undefined): boolean {
  if (!shift) return true;
  return (
    shift.label.trim().length === 0 &&
    shift.dayOfWeek === null &&
    shift.startTime.trim().length === 0 &&
    shift.endTime.trim().length === 0 &&
    shift.note.trim().length === 0
  );
}

/**
 * A blank visit leaves no draft. Spaces alone in text fields count as blank.
 */
export function isBlankDraft(draft: CharacterDraft | null | undefined): boolean {
  if (!draft) return true;
  const charBlank =
    draft.name.trim().length === 0 &&
    draft.bio.trim().length === 0 &&
    draft.pictureId === null &&
    draft.age.trim().length === 0 &&
    draft.gender.trim().length === 0 &&
    draft.pronouns.trim().length === 0 &&
    draft.appearance.trim().length === 0;
  const hasActivities = (draft.activities ?? []).some((a) => !isBlankActivity(a));
  const hasShifts = (draft.shifts ?? []).some((s) => !isBlankShift(s));
  const hasPeople = (draft.people ?? []).some((p) => p.name.trim().length > 0 || p.note.trim().length > 0);
  const hasStories = (draft.stories ?? []).some((s) => s.title.trim().length > 0 || s.account.trim().length > 0);
  const hasResidents = (draft.residentPersonIds ?? []).length > 0;
  const hasHeight = Boolean(draft.height && (draft.height.value.trim() || draft.height.note.trim()));
  const hasMarks = (draft.marks ?? []).some((m) => m.label.trim().length > 0 || m.location.trim().length > 0 || m.note.trim().length > 0);
  const hasBehaviourTags = (draft.behaviourTags ?? []).some((t) => t.trim().length > 0);
  const hasTextingPref = Boolean(draft.textingPref && draft.textingPref.source !== 'default');
  const hasFamilyEntries = (draft.familyEntries ?? []).some((e) => e.title.trim().length > 0 || e.detail.trim().length > 0);
  const hasInterestEntries = (draft.interestEntries ?? []).some((e) => e.title.trim().length > 0 || e.detail.trim().length > 0);
  const hasCustomDetails = (draft.customDetails ?? []).some((d) => d.text.trim().length > 0 || d.tags.length > 0);
  return (
    charBlank &&
    !hasAnyTopicContent(draft.topics) &&
    !hasActivities &&
    !hasShifts &&
    !hasPeople &&
    !hasStories &&
    !hasResidents &&
    !hasHeight &&
    !hasMarks &&
    !hasBehaviourTags &&
    !hasTextingPref &&
    !hasFamilyEntries &&
    !hasInterestEntries &&
    !hasCustomDetails
  );
}

/**
 * Compact unboxed summary for collapsed "More about them" row.
 */
export function getMoreSummary(draft: Pick<CharacterDraft, 'age' | 'gender' | 'pronouns' | 'appearance'>): string {
  const parts: string[] = [];
  if (draft.age.trim()) parts.push(draft.age.trim());
  if (draft.gender.trim()) parts.push(draft.gender.trim());
  if (draft.pronouns.trim()) parts.push(draft.pronouns.trim());
  if (draft.appearance.trim()) parts.push(draft.appearance.trim());
  if (parts.length === 0) return 'Age, gender, pronouns and appearance';
  return parts.join(' · ');
}

export function getActivityDisplayTitle(activity: CareerActivity): string {
  return activity.title.trim() || 'Untitled activity';
}

export function getShiftDisplayTitle(
  shift: RoutineShift,
  activities: CareerActivity[] = []
): string {
  if (shift.label.trim()) return shift.label.trim();
  if (shift.activityId) {
    const linked = activities.find((a) => a.id === shift.activityId);
    if (linked && linked.title.trim()) return linked.title.trim();
  }
  return 'Untitled shift';
}

export interface TopicSummaryExtras {
  people?: PersonEntry[];
  stories?: StoryEvent[];
  residentPersonIds?: string[];
  height?: HeightEntry;
  marks?: PhysicalMark[];
  behaviourTags?: string[];
  textingPref?: TextingPreference;
  familyEntries?: LinkedRoutineEntry[];
  interestEntries?: LinkedRoutineEntry[];
  appearance?: string;
}

export function getTopicSummary(
  topicId: TopicId,
  data: TopicData | undefined,
  activities: CareerActivity[] = [],
  shifts: RoutineShift[] = [],
  extras?: TopicSummaryExtras
): string {
  if (topicId === 'career') {
    const named = activities.filter((a) => !isBlankActivity(a)).map(getActivityDisplayTitle);
    if (named.length > 0) return named.join(' · ');
  }
  if (topicId === 'routines') {
    const activeShifts = shifts.filter((s) => !isBlankShift(s));
    if (activeShifts.length > 0) {
      const first = activeShifts[0];
      const title = getShiftDisplayTitle(first, activities);
      const summary = `${title} · ${formatShiftSummary(first)}`;
      return activeShifts.length > 1
        ? `${summary} (+${activeShifts.length - 1})`
        : summary;
    }
  }
  if (topicId === 'physical-features' && extras) {
    const parts: string[] = [];
    const h = formatHeightSummary(extras.height);
    if (h) parts.push(h);
    const marks = (extras.marks ?? []).filter((m) => m.label.trim() || m.location.trim());
    if (marks.length === 1) parts.push(getMarkDisplayTitle(marks[0]));
    else if (marks.length > 1) parts.push(`${marks.length} marks`);
    if (parts.length === 0 && extras.appearance?.trim()) {
      const a = extras.appearance.trim();
      parts.push(a.length > 52 ? `${a.slice(0, 52).trim()}…` : a);
    }
    if (parts.length > 0) return parts.join(' · ');
  }
  if (topicId === 'life-story' && extras?.stories?.length) {
    const named = extras.stories.filter((s) => s.title.trim() || s.account.trim());
    if (named.length > 0) {
      const first = getStoryDisplayTitle(named[0]);
      return named.length > 1 ? `${first} (+${named.length - 1})` : first;
    }
  }
  if (topicId === 'friends' && extras?.people?.length) {
    const friends = extras.people.filter((p) => p.isFriend && p.name.trim());
    if (friends.length > 0) return friends.map((p) => p.name.trim()).join(' · ');
  }
  if (topicId === 'family' && extras) {
    const parts: string[] = [];
    const fam = (extras.people ?? []).filter((p) => p.isFamily && p.name.trim());
    if (fam.length > 0) parts.push(...fam.map((p) => p.name.trim()));
    const entries = (extras.familyEntries ?? []).filter((e) => e.title.trim());
    if (entries.length > 0) parts.push(...entries.map((e) => e.title.trim()));
    if (parts.length > 0) return parts.join(' · ');
  }
  if (topicId === 'residence' && extras?.residentPersonIds?.length) {
    const names = extras.residentPersonIds
      .map((id) => extras.people?.find((p) => p.id === id)?.name.trim())
      .filter(Boolean) as string[];
    const base = data?.primary.trim();
    if (names.length > 0) {
      return base ? `${base} · With ${names.join(', ')}` : `With ${names.join(', ')}`;
    }
  }
  if (topicId === 'behaviour' && extras?.behaviourTags?.length) {
    const tagStr = extras.behaviourTags.filter(Boolean).join(' · ');
    if (tagStr) {
      const primary = data?.primary.trim();
      return primary ? `${tagStr} · ${primary}` : tagStr;
    }
  }
  if (topicId === 'how-they-text' && extras?.textingPref && extras.textingPref.source !== 'default') {
    const label = `Texts first · ${getTextsFirstLabel(extras.textingPref.textsFirst)}`;
    const credit = getTextsFirstCredit(extras.textingPref);
    return credit ? `${label} (${credit})` : label;
  }
  if (topicId === 'interests' && extras?.interestEntries?.length) {
    const named = extras.interestEntries.filter((e) => e.title.trim()).map((e) => e.title.trim());
    if (named.length > 0) return named.join(' · ');
  }
  if (!data || isBlankTopicData(data)) {
    return TOPIC_DEFINITIONS[topicId].question;
  }
  const primary = data.primary.trim();
  if (primary) {
    return primary.length > 68 ? `${primary.slice(0, 68).trim()}…` : primary;
  }
  const extrasText = [data.d1, data.d2, data.d3].map((v) => v.trim()).filter(Boolean);
  if (extrasText.length > 0) {
    const first = extrasText[0];
    return first.length > 68 ? `${first.slice(0, 68).trim()}…` : first;
  }
  return TOPIC_DEFINITIONS[topicId].question;
}

export function getCharacterSummary(
  source: Pick<CharacterDraft, 'name' | 'bio' | 'pictureId' | 'age' | 'gender' | 'pronouns' | 'appearance'> | null
): string {
  if (!source) return 'Name, Bio and optional picture';
  const parts: string[] = [];
  if (source.name.trim()) parts.push(source.name.trim());
  const bioWords = countWords(source.bio);
  if (bioWords > 0) parts.push(`${bioWords.toLocaleString()} ${bioWords === 1 ? 'word' : 'words'} in Bio`);
  if (source.pictureId) parts.push('Sample picture');
  if (parts.length === 0) return 'Name, Bio and optional picture';
  return parts.join(' · ');
}

export function getNextGuidedTopic(current: EditableTopicId): TopicId | null {
  if (current === 'character') return GUIDED_TOPIC_ORDER[0];
  const idx = GUIDED_TOPIC_ORDER.indexOf(current);
  if (idx === -1) return null;
  return GUIDED_TOPIC_ORDER[idx + 1] ?? null;
}

export function getPreviousGuidedTopic(current: EditableTopicId): EditableTopicId | 'first-visit' {
  if (current === 'character') return 'first-visit';
  const idx = GUIDED_TOPIC_ORDER.indexOf(current);
  if (idx === 0) return 'character';
  if (idx > 0) return GUIDED_TOPIC_ORDER[idx - 1];
  return 'character';
}

export function validateTopicData(
  topicId: TopicId,
  data: TopicData
): { ok: true } | { ok: false; field: 'primary' | 'd1' | 'd2' | 'd3'; message: string } {
  const def = TOPIC_DEFINITIONS[topicId];
  if (def.primaryMaxWords) {
    const status = getWordLimitStatus(data.primary, def.primaryMaxWords);
    if (status.isOverLimit) {
      const unit = status.wordsOver === 1 ? 'word' : 'words';
      return {
        ok: false,
        field: 'primary',
        message: `${status.wordsOver} ${unit} over the ${def.primaryMaxWords}-word limit. Shorten, copy, or undo before saving.`,
      };
    }
  }
  for (const d of def.details) {
    if (d.maxWords) {
      const status = getWordLimitStatus(data[d.key], d.maxWords);
      if (status.isOverLimit) {
        const unit = status.wordsOver === 1 ? 'word' : 'words';
        return {
          ok: false,
          field: d.key,
          message: `${d.title} is ${status.wordsOver} ${unit} over the ${d.maxWords}-word limit. Shorten, copy, or undo before saving.`,
        };
      }
    }
  }
  return { ok: true };
}

export type ActivationValidation =
  | { ok: true; trimmedName: string }
  | { ok: false; field: 'name' | 'bio'; message: string };

/**
 * Start chatting requires a nonblank name and Bio within the 2,000-word limit.
 * Never infers anything from a name and never silently truncates Bio.
 */
export function validateActivation(draft: CharacterDraft): ActivationValidation {
  const trimmedName = draft.name.trim();
  if (!trimmedName) {
    return {
      ok: false,
      field: 'name',
      message: 'Add a name to start chatting.',
    };
  }
  const bioStatus = getBioLimitStatus(draft.bio);
  if (bioStatus.isOverLimit) {
    const unit = bioStatus.wordsOver === 1 ? 'word' : 'words';
    return {
      ok: false,
      field: 'bio',
      message: `Your Bio is ${bioStatus.wordsOver.toLocaleString()} ${unit} over the ${BIO_WORD_LIMIT.toLocaleString()}-word limit. Shorten, copy, or undo before starting.`,
    };
  }
  return { ok: true, trimmedName };
}

/**
 * Applies the Character screen's own fields to the latest saved draft. Character saves run
 * after a short delay, so writing the whole draft would undo topics, jobs or people added
 * in the meantime.
 */
export function mergeCharacterFields(
  saved: CharacterDraft | null,
  character: CharacterDraft
): CharacterDraft {
  return {
    ...(saved ?? character),
    name: character.name,
    bio: character.bio,
    pictureId: character.pictureId,
    age: character.age,
    gender: character.gender,
    pronouns: character.pronouns,
    appearance: character.appearance,
    resume: character.resume,
    updatedAt: character.updatedAt,
    lastTopic: 'character',
  };
}

/**
 * Promotes a valid draft into the distinct AcceptedProfile.
 * Preserves authored Bio and entered topics verbatim and never infers empty fields.
 */
export function buildActiveProfileFromDraft(
  draft: CharacterDraft,
  nowIso = new Date().toISOString()
): AcceptedProfile {
  const cleanedTopics: TopicMap = {};
  if (draft.topics) {
    for (const id of ALL_TOPIC_IDS) {
      const entry = draft.topics[id];
      if (entry && !isBlankTopicData(entry)) {
        cleanedTopics[id] = { ...entry };
      }
    }
  }
  const cleanedActivities = (draft.activities ?? [])
    .filter((a) => !isBlankActivity(a))
    .map((a) => ({ ...a }));
  const cleanedShifts = (draft.shifts ?? [])
    .filter((s) => !isBlankShift(s))
    .map((s) => ({ ...s }));
  return {
    name: draft.name.trim(),
    bio: draft.bio,
    pictureId: draft.pictureId,
    age: draft.age.trim(),
    gender: draft.gender.trim(),
    pronouns: draft.pronouns.trim(),
    appearance: draft.appearance.trim(),
    activatedAt: nowIso,
    topics: cleanedTopics,
    activities: cleanedActivities,
    shifts: cleanedShifts,
    people: (draft.people ?? []).map((p) => ({ ...p })),
    stories: (draft.stories ?? []).map((s) => ({ ...s, personIds: [...s.personIds] })),
    residentPersonIds: [...(draft.residentPersonIds ?? [])],
    height: draft.height ? { ...draft.height } : undefined,
    marks: (draft.marks ?? []).map((m) => ({ ...m })),
    behaviourTags: [...(draft.behaviourTags ?? [])],
    textingPref: draft.textingPref ? { ...draft.textingPref } : undefined,
    familyEntries: (draft.familyEntries ?? []).map((e) => ({ ...e })),
    interestEntries: (draft.interestEntries ?? []).map((e) => ({ ...e })),
    customDetails: (draft.customDetails ?? []).map((d) => ({
      ...d,
      tags: [...d.tags],
      linkedPersonIds: [...d.linkedPersonIds],
      linkedStoryIds: [...d.linkedStoryIds],
    })),
    meetingStoryId: draft.meetingStoryId ?? null,
  };
}

export function buildPendingCharacterFromProfile(
  profile: AcceptedProfile,
  nowIso = new Date().toISOString()
): PendingCharacterEdit {
  return {
    name: profile.name,
    bio: profile.bio,
    pictureId: profile.pictureId,
    age: profile.age,
    gender: profile.gender,
    pronouns: profile.pronouns,
    appearance: profile.appearance,
    updatedAt: nowIso,
    moreOpen: false,
  };
}

export function isCharacterEditDifferent(
  edit: PendingCharacterEdit | CharacterDraft,
  profile: AcceptedProfile
): boolean {
  return (
    edit.name !== profile.name ||
    edit.bio !== profile.bio ||
    edit.pictureId !== profile.pictureId ||
    edit.age !== profile.age ||
    edit.gender !== profile.gender ||
    edit.pronouns !== profile.pronouns ||
    edit.appearance !== profile.appearance
  );
}

export function isTopicEditDifferent(
  edit: TopicData,
  saved: TopicData | undefined
): boolean {
  const base = saved ?? createEmptyTopicData();
  return (
    edit.primary !== base.primary ||
    edit.d1 !== base.d1 ||
    edit.d2 !== base.d2 ||
    edit.d3 !== base.d3
  );
}

export function areActivitiesEqual(
  a: CareerActivity[] | undefined,
  b: CareerActivity[] | undefined
): boolean {
  const listA = a ?? [];
  const listB = b ?? [];
  if (listA.length !== listB.length) return false;
  return listA.every((item, i) => {
    const other = listB[i];
    return (
      item.id === other.id &&
      item.title === other.title &&
      item.whatItsLike === other.whatItsLike &&
      item.whatNext === other.whatNext
    );
  });
}

export function areShiftsEqual(
  a: RoutineShift[] | undefined,
  b: RoutineShift[] | undefined
): boolean {
  const listA = a ?? [];
  const listB = b ?? [];
  if (listA.length !== listB.length) return false;
  return listA.every((item, i) => {
    const other = listB[i];
    return (
      item.id === other.id &&
      item.activityId === other.activityId &&
      item.label === other.label &&
      item.dayOfWeek === other.dayOfWeek &&
      item.startTime === other.startTime &&
      item.endTime === other.endTime &&
      item.note === other.note
    );
  });
}

export function areCustomDetailsEqual(
  a: CustomDetail[] | undefined,
  b: CustomDetail[] | undefined
): boolean {
  return JSON.stringify(a ?? []) === JSON.stringify(b ?? []);
}

type SharedExtraKey = Exclude<keyof ProfileSharedExtras, 'customDetails'>;

/**
 * Shared details each topic can edit, including people or stories created from it.
 * Saving a topic applies these and leaves every other topic's private draft alone.
 */
const TOPIC_SHARED_EXTRAS: Partial<Record<TopicId, SharedExtraKey[]>> = {
  relationship: ['meetingStoryId', 'stories', 'people'],
  'physical-features': ['height', 'marks'],
  'life-story': ['stories', 'people'],
  residence: ['residentPersonIds', 'people'],
  behaviour: ['behaviourTags', 'textingPref'],
  friends: ['people'],
  family: ['people', 'familyEntries'],
  interests: ['interestEntries'],
  'how-they-text': ['textingPref'],
};

/** Moves one topic's private shared edits into the saved profile. */
export function commitTopicSharedEdits(
  topicId: TopicId,
  profile: AcceptedProfile,
  pendingEdits: PendingEdits
): { profile: AcceptedProfile; pendingEdits: PendingEdits } {
  const nextProfile: AcceptedProfile = { ...profile };
  const nextPending: PendingEdits = { ...pendingEdits };

  for (const key of TOPIC_SHARED_EXTRAS[topicId] ?? []) {
    if (nextPending[key] === undefined) continue;
    Object.assign(nextProfile, { [key]: nextPending[key] });
    delete nextPending[key];
  }

  // The appearance sketch is shared with Character, whose other edits stay private.
  if (topicId === 'physical-features' && nextPending.character) {
    nextProfile.appearance = nextPending.character.appearance.trim();
    const rest = { ...nextPending.character, appearance: nextProfile.appearance };
    nextPending.character = isCharacterEditDifferent(rest, nextProfile) ? rest : undefined;
  }

  return { profile: nextProfile, pendingEdits: nextPending };
}

/** Topics holding private edits that haven't been saved to the profile yet. */
export function getPendingTopicIds(
  pendingEdits: PendingEdits,
  profile: AcceptedProfile | null
): TopicId[] {
  const savedPeople = profile?.people ?? [];
  const pendingPeople = pendingEdits.people;
  // People are shared by Friends and Family, so list only the side that changed.
  const changedPeople = (pendingPeople ?? []).filter((person) => {
    const saved = savedPeople.find((p) => p.id === person.id);
    return !saved || JSON.stringify(saved) !== JSON.stringify(person);
  });
  const removedPeople = savedPeople.filter(
    (saved) => pendingPeople && !pendingPeople.some((p) => p.id === saved.id)
  );
  const touched = [...changedPeople, ...removedPeople].map((person) => {
    const saved = savedPeople.find((p) => p.id === person.id);
    return {
      friend: person.isFriend || Boolean(saved?.isFriend),
      family: person.isFamily || Boolean(saved?.isFamily),
    };
  });

  const hasShared: Partial<Record<TopicId, boolean>> = {
    relationship: pendingEdits.meetingStoryId !== undefined,
    'physical-features':
      pendingEdits.height !== undefined || pendingEdits.marks !== undefined,
    'life-story': pendingEdits.stories !== undefined,
    residence: pendingEdits.residentPersonIds !== undefined,
    behaviour: pendingEdits.behaviourTags !== undefined,
    friends: touched.some((t) => t.friend),
    family: touched.some((t) => t.family) || pendingEdits.familyEntries !== undefined,
    interests: pendingEdits.interestEntries !== undefined,
    career: pendingEdits.activities !== undefined,
    'how-they-text': pendingEdits.textingPref !== undefined,
    routines: pendingEdits.shifts !== undefined,
  };
  return ALL_TOPIC_IDS.filter((id) => Boolean(pendingEdits.topics[id]) || hasShared[id]);
}

export function getPendingEditTopicIds(state: PersistedAppState): EditableTopicId[] {
  const topics = getPendingTopicIds(state.pendingEdits, state.activeProfile);
  return state.pendingEdits.character ? ['character', ...topics] : topics;
}

/**
 * Human-readable list of fields that differ between visible working draft and last saved draft.
 */
export function getUnsavedFieldLabels(
  working: CharacterDraft,
  saved: CharacterDraft | null
): string[] {
  const base = saved ?? createEmptyDraft(working.updatedAt);
  const changed: string[] = [];
  if (working.name !== base.name) changed.push('Name');
  if (working.bio !== base.bio) changed.push('Bio');
  if (working.pictureId !== base.pictureId) changed.push('Picture');
  if (working.age !== base.age) changed.push('Age');
  if (working.gender !== base.gender) changed.push('Gender');
  if (working.pronouns !== base.pronouns) changed.push('Pronouns');
  if (working.appearance !== base.appearance) changed.push('Appearance');
  return changed;
}

/**
 * Determines which screen a fresh launch should open on.
 * Active companion -> Chat; readable unfinished draft -> last topic or Character; otherwise -> First visit.
 */
export function getInitialScreen(
  state: PersistedAppState,
  isCorrupted: boolean
): ScreenId {
  if (isCorrupted) return 'first-visit';
  if (state.activeProfile) return 'chat';
  if (state.draft && !isBlankDraft(state.draft)) {
    const last = state.draft.lastTopic;
    if (last && last !== 'character' && ALL_TOPIC_IDS.includes(last)) {
      return 'topic';
    }
    return 'character';
  }
  return 'first-visit';
}

export function getFirstVisitPrimaryLabel(draft: CharacterDraft | null): string {
  if (!draft || isBlankDraft(draft)) return 'Create someone';
  const trimmedName = draft.name.trim();
  if (trimmedName) return `Continue setting up ${trimmedName}`;
  return 'Continue setup';
}

export function getProviderSummaryText(assignments: ProviderAssignments): string {
  const chatName = getProviderName(assignments.chat);
  const helpName = getProviderName(assignments.help);
  if (chatName && helpName) {
    return `Chat · ${chatName} · In-app help · ${helpName}`;
  }
  if (helpName && !chatName) {
    return `In-app help · ${helpName}. Choose Chat later.`;
  }
  if (chatName && !helpName) {
    return `Chat · ${chatName}. Choose In-app help later.`;
  }
  return 'OpenRouter, DeepSeek, Refuseless';
}

export function hasAnyPersistedData(state: PersistedAppState): boolean {
  const hasDraft = state.draft !== null && !isBlankDraft(state.draft);
  const hasProfile = state.activeProfile !== null;
  const hasPending =
    Boolean(state.pendingEdits.character) ||
    Object.keys(state.pendingEdits.topics).length > 0 ||
    state.pendingEdits.activities !== undefined ||
    state.pendingEdits.shifts !== undefined ||
    state.pendingEdits.people !== undefined ||
    state.pendingEdits.stories !== undefined ||
    state.pendingEdits.residentPersonIds !== undefined ||
    state.pendingEdits.height !== undefined ||
    state.pendingEdits.marks !== undefined ||
    state.pendingEdits.behaviourTags !== undefined ||
    state.pendingEdits.textingPref !== undefined ||
    state.pendingEdits.familyEntries !== undefined ||
    state.pendingEdits.interestEntries !== undefined ||
    state.pendingEdits.customDetails !== undefined;
  const hasProviders =
    state.providerAssignments.chat !== null ||
    state.providerAssignments.help !== null;
  const hasChat = state.messages.length > 0 || state.unsentMessage.length > 0;
  const hasHelper =
    Boolean(state.helperReview && state.helperReview.status !== 'cancelled') ||
    (state.helperMemory?.corrections.length ?? 0) > 0 ||
    (state.helperMemory?.dismissedFingerprints.length ?? 0) > 0;
  return hasDraft || hasProfile || hasPending || hasProviders || hasChat || hasHelper;
}

const WEEKDAY_PATTERNS: Array<{ index: WeekdayIndex; regex: RegExp }> = [
  { index: 0, regex: /\b(monday|mondays|mon)\b/i },
  { index: 1, regex: /\b(tuesday|tuesdays|tue|tues)\b/i },
  { index: 2, regex: /\b(wednesday|wednesdays|wed)\b/i },
  { index: 3, regex: /\b(thursday|thursdays|thu|thur|thurs)\b/i },
  { index: 4, regex: /\b(friday|fridays|fri)\b/i },
  { index: 5, regex: /\b(saturday|saturdays|sat)\b/i },
  { index: 6, regex: /\b(sunday|sundays|sun)\b/i },
];

const SHIFT_CUE_REGEX =
  /\b(work|working|worked|shift|shifts|hours|schedule|scheduled|shop|bookshop|job|on duty|closing|open|in at)\b/i;

const GENERIC_JOB_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'job',
  'work',
  'shift',
  'study',
  'class',
  'at',
  'on',
  'in',
  'my',
  'your',
]);

export interface ParsedShiftQuestion {
  isShiftQuestion: boolean;
  dayIndex: WeekdayIndex | null;
  explicitDayMentioned: boolean;
  matchedActivity: CareerActivity | null;
  mentionedShopOrJob: boolean;
}

/**
 * Deterministic rule-based matcher for weekday and shop/shift questions.
 * Never fabricates analysis of arbitrary prose — only checks explicit day/job words.
 */
export function parseShiftQuestion(
  userMessage: string,
  profile: AcceptedProfile,
  chatDayIndex: WeekdayIndex = CHAT_CURRENT_DAY_INDEX
): ParsedShiftQuestion {
  const text = userMessage.trim();
  if (!text) {
    return {
      isShiftQuestion: false,
      dayIndex: null,
      explicitDayMentioned: false,
      matchedActivity: null,
      mentionedShopOrJob: false,
    };
  }

  let dayIndex: WeekdayIndex | null = null;
  let explicitDayMentioned = false;
  for (const entry of WEEKDAY_PATTERNS) {
    if (entry.regex.test(text)) {
      dayIndex = entry.index;
      explicitDayMentioned = true;
      break;
    }
  }
  if (!explicitDayMentioned) {
    if (/\btoday\b/i.test(text)) {
      dayIndex = chatDayIndex;
      explicitDayMentioned = true;
    } else if (/\btomorrow\b/i.test(text)) {
      dayIndex = (((chatDayIndex + 1) % 7) as WeekdayIndex);
      explicitDayMentioned = true;
    } else if (/\byesterday\b/i.test(text)) {
      dayIndex = (((chatDayIndex + 6) % 7) as WeekdayIndex);
      explicitDayMentioned = true;
    }
  }

  const lower = text.toLowerCase();
  let matchedActivity: CareerActivity | null = null;
  for (const activity of profile.activities ?? []) {
    const title = activity.title.trim().toLowerCase();
    if (!title) continue;
    if (lower.includes(title)) {
      matchedActivity = activity;
      break;
    }
    const tokens = title
      .split(/[^a-z0-9]+/i)
      .filter((t) => t.length >= 4 && !GENERIC_JOB_WORDS.has(t));
    if (
      tokens.some((tok) => new RegExp(`\\b${tok}\\b`, 'i').test(text)) ||
      (title.includes('bookshop') && /\bshop\b/i.test(text))
    ) {
      matchedActivity = activity;
      break;
    }
  }

  const shiftLabelMatched = (profile.shifts ?? []).some((s) => {
    const lbl = s.label.trim().toLowerCase();
    if (!lbl) return false;
    return (
      lower.includes(lbl) ||
      (lbl.includes('bookshop') && /\bshop\b/i.test(text))
    );
  });

  const hasShiftCue = SHIFT_CUE_REGEX.test(text) || shiftLabelMatched;
  const mentionedShopOrJob = hasShiftCue || matchedActivity !== null;
  const isShiftQuestion = mentionedShopOrJob || (explicitDayMentioned && /\?/.test(text) && (profile.shifts ?? []).length > 0);

  return {
    isShiftQuestion,
    dayIndex: isShiftQuestion ? dayIndex ?? chatDayIndex : null,
    explicitDayMentioned,
    matchedActivity,
    mentionedShopOrJob,
  };
}

function describeSingleShiftTime(shift: RoutineShift): string {
  const start = formatTimeLabel(shift.startTime);
  const end = formatTimeLabel(shift.endTime);
  if (start && end) return `${start}–${end}`;
  if (!start && end) return `until ${end} (start time not recorded)`;
  if (start && !end) return `from ${start} (end time not recorded)`;
  return 'hours not recorded';
}

/**
 * Generates a calm, factual simulated note referencing ONLY accepted profile facts.
 * Never fabricates analysis of arbitrary user text, never leaks pending edits,
 * and never implies that no shift means no other commitments.
 */
export function buildSampleReply(
  profile: AcceptedProfile,
  providerLabel: string,
  userMessage = ''
): string {
  const parsed = parseShiftQuestion(userMessage, profile, CHAT_CURRENT_DAY_INDEX);
  if (parsed.isShiftQuestion && parsed.dayIndex !== null) {
    const dayObj = SAMPLE_WEEK_DAYS[parsed.dayIndex];
    const activeShifts = profile.shifts ?? [];
    const activities = profile.activities ?? [];

    // Filter to matched activity when user asked specifically about it
    const relevantShifts = parsed.matchedActivity
      ? activeShifts.filter((s) => s.activityId === parsed.matchedActivity!.id)
      : activeShifts;

    const matchingDayShifts = relevantShifts.filter(
      (s) => s.dayOfWeek === parsed.dayIndex
    );

    const subjectLabel = parsed.matchedActivity
      ? getActivityDisplayTitle(parsed.matchedActivity)
      : null;

    if (matchingDayShifts.length > 0) {
      const items = matchingDayShifts.map((s) => {
        const title = getShiftDisplayTitle(s, activities);
        return `${title} ${describeSingleShiftTime(s)}`;
      });
      const verb = items.length === 1 ? 'the saved shift is' : 'the saved shifts are';
      return `On ${dayObj.displayDate}, ${verb}: ${items.join('; ')}.`;
    }

    if (parsed.matchedActivity && relevantShifts.length === 0) {
      return `No hours are recorded for ${subjectLabel} yet. That doesn't rule out other plans or commitments.`;
    }

    if (subjectLabel) {
      return `No shift for ${subjectLabel} is recorded on ${dayObj.displayDate}. That doesn't rule out other plans or commitments.`;
    }

    return `No shift is recorded on ${dayObj.displayDate}. That doesn't rule out other plans or commitments.`;
  }

  const rel = profile.topics.relationship?.primary.trim() || '';
  const bioWords = countWords(profile.bio);
  const parts: string[] = [
    `Sample reply simulated locally via ${providerLabel}. No live model was called.`,
  ];
  const factNotes: string[] = [`saved name “${profile.name}”`];
  if (rel) {
    factNotes.push(`saved relationship “${rel}”`);
  }
  if (bioWords > 0) {
    factNotes.push(`${bioWords.toLocaleString()}-word saved Bio`);
  }
  parts.push(`Active profile in view: ${factNotes.join(', ')}.`);
  return parts.join(' ');
}

export function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 1).toUpperCase();
  return (words[0].slice(0, 1) + words[1].slice(0, 1)).toUpperCase();
}
