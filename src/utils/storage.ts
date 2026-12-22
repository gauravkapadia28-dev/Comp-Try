import { BUILD_ID, STORAGE_KEY } from '../constants/build';
import type { ProviderId } from '../constants/providers';
import type { WeekdayIndex } from '../constants/schedule';
import { ALL_TOPIC_IDS, type EditableTopicId, type TopicId } from '../constants/topics';
import type {
  CareerActivity,
  CharacterDraft,
  ChatMessage,
  CustomDetail,
  HeightEntry,
  HeightUnit,
  HelperComposerDraft,
  HelperCorrectionRecord,
  HelperMemory,
  HelperReviewSession,
  HelperSuggestionItem,
  HelperTextSpan,
  LinkedRoutineEntry,
  LoadStateResult,
  NavStackFrame,
  PendingCharacterEdit,
  PendingEdits,
  PersistedAppState,
  PersonEntry,
  PhysicalMark,
  ProfileSharedExtras,
  ProviderAssignments,
  RoutineShift,
  ScreenId,
  SearchReturnState,
  StorageAdapter,
  StorageSaveResult,
  StoryEvent,
  TextingPreference,
  TextsFirstValue,
  TopicData,
  TopicMap,
} from '../types/companion';
import {
  DEFAULT_RESUME_META,
  createEmptyState,
  hasAnyPersistedData,
  isBlankDraft,
  isBlankTopicData,
} from './companionLogic';

const VALID_PROVIDER_IDS = new Set<string>(['openrouter', 'deepseek', 'refuseless']);

function getDefaultAdapter(): StorageAdapter | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseProviderId(value: unknown): ProviderId | null {
  return typeof value === 'string' && VALID_PROVIDER_IDS.has(value)
    ? (value as ProviderId)
    : null;
}

function parseTopicData(value: unknown): TopicData | null {
  if (!isRecord(value)) return null;
  const openDetail =
    value.openDetail === 'd1' || value.openDetail === 'd2' || value.openDetail === 'd3'
      ? value.openDetail
      : null;
  return {
    primary: typeof value.primary === 'string' ? value.primary : '',
    d1: typeof value.d1 === 'string' ? value.d1 : '',
    d2: typeof value.d2 === 'string' ? value.d2 : '',
    d3: typeof value.d3 === 'string' ? value.d3 : '',
    openDetail,
    updatedAt:
      typeof value.updatedAt === 'string' ? value.updatedAt : new Date().toISOString(),
  };
}

function parseTopicMap(value: unknown): TopicMap {
  const result: TopicMap = {};
  if (!isRecord(value)) return result;
  for (const id of ALL_TOPIC_IDS) {
    const parsed = parseTopicData(value[id]);
    if (parsed && !isBlankTopicData(parsed)) {
      result[id] = parsed;
    }
  }
  return result;
}

function parseWeekday(value: unknown): WeekdayIndex | null {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 6) {
    return value as WeekdayIndex;
  }
  return null;
}

function parseActivities(value: unknown): CareerActivity[] {
  if (!Array.isArray(value)) return [];
  const list: CareerActivity[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.id !== 'string') continue;
    list.push({
      id: item.id,
      title: typeof item.title === 'string' ? item.title : '',
      whatItsLike: typeof item.whatItsLike === 'string' ? item.whatItsLike : '',
      whatNext: typeof item.whatNext === 'string' ? item.whatNext : '',
      updatedAt:
        typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
    });
  }
  return list;
}

function parseStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function parsePeople(value: unknown): PersonEntry[] {
  if (!Array.isArray(value)) return [];
  const list: PersonEntry[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.id !== 'string') continue;
    list.push({
      id: item.id,
      name: typeof item.name === 'string' ? item.name : '',
      note: typeof item.note === 'string' ? item.note : '',
      isFriend: Boolean(item.isFriend),
      isFamily: Boolean(item.isFamily),
      whatTogether: typeof item.whatTogether === 'string' ? item.whatTogether : '',
      whatsChanged: typeof item.whatsChanged === 'string' ? item.whatsChanged : '',
      callsEachOther: typeof item.callsEachOther === 'string' ? item.callsEachOther : '',
      countsOn: typeof item.countsOn === 'string' ? item.countsOn : '',
      updatedAt:
        typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
    });
  }
  return list;
}

function parseStories(value: unknown): StoryEvent[] {
  if (!Array.isArray(value)) return [];
  const list: StoryEvent[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.id !== 'string') continue;
    list.push({
      id: item.id,
      title: typeof item.title === 'string' ? item.title : '',
      account: typeof item.account === 'string' ? item.account : '',
      whenWhere: typeof item.whenWhere === 'string' ? item.whenWhere : '',
      whatStayed: typeof item.whatStayed === 'string' ? item.whatStayed : '',
      personIds: parseStringArray(item.personIds),
      updatedAt:
        typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
    });
  }
  return list;
}

function parseHeight(value: unknown): HeightEntry | undefined {
  if (!isRecord(value)) return undefined;
  const unit: HeightUnit =
    value.unit === 'ft-in' || value.unit === 'in' ? value.unit : 'cm';
  return {
    value: typeof value.value === 'string' ? value.value : '',
    inches: typeof value.inches === 'string' ? value.inches : '',
    unit,
    note: typeof value.note === 'string' ? value.note : '',
  };
}

function parseMarks(value: unknown): PhysicalMark[] {
  if (!Array.isArray(value)) return [];
  const list: PhysicalMark[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.id !== 'string') continue;
    list.push({
      id: item.id,
      label: typeof item.label === 'string' ? item.label : '',
      location: typeof item.location === 'string' ? item.location : '',
      note: typeof item.note === 'string' ? item.note : '',
      storyId: typeof item.storyId === 'string' ? item.storyId : null,
      updatedAt:
        typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
    });
  }
  return list;
}

function parseTextingPref(value: unknown): TextingPreference | undefined {
  if (!isRecord(value)) return undefined;
  const textsFirst: TextsFirstValue =
    value.textsFirst === 'rarely' || value.textsFirst === 'often'
      ? value.textsFirst
      : 'sometimes';
  const source: TextingPreference['source'] =
    value.source === 'quiet-texter' || value.source === 'manual'
      ? value.source
      : 'default';
  const quietTexterDecision: TextingPreference['quietTexterDecision'] =
    value.quietTexterDecision === 'keep-only' || value.quietTexterDecision === 'approved'
      ? value.quietTexterDecision
      : 'none';
  return {
    textsFirst,
    source,
    quietTexterDecision,
    manualAfterTag: Boolean(value.manualAfterTag),
  };
}

function parseLinkedEntries(value: unknown): LinkedRoutineEntry[] {
  if (!Array.isArray(value)) return [];
  const list: LinkedRoutineEntry[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.id !== 'string') continue;
    list.push({
      id: item.id,
      title: typeof item.title === 'string' ? item.title : '',
      detail: typeof item.detail === 'string' ? item.detail : '',
      extra: typeof item.extra === 'string' ? item.extra : '',
      routineShiftId:
        typeof item.routineShiftId === 'string' ? item.routineShiftId : null,
      updatedAt:
        typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
    });
  }
  return list;
}

function parseCustomDetails(value: unknown): CustomDetail[] {
  if (!Array.isArray(value)) return [];
  const list: CustomDetail[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.id !== 'string') continue;
    list.push({
      id: item.id,
      fieldName: typeof item.fieldName === 'string' ? item.fieldName : '',
      text: typeof item.text === 'string' ? item.text : '',
      tags: parseStringArray(item.tags),
      linkedPersonIds: parseStringArray(item.linkedPersonIds),
      linkedStoryIds: parseStringArray(item.linkedStoryIds),
      linkedShiftId: typeof item.linkedShiftId === 'string' ? item.linkedShiftId : null,
      sourceQuote: typeof item.sourceQuote === 'string' ? item.sourceQuote : null,
      sourceSpan: parseSpan(item.sourceSpan),
      updatedAt:
        typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
    });
  }
  return list;
}

function parseSharedExtras(raw: Record<string, unknown>, keepUndefined: boolean): ProfileSharedExtras {
  const result: ProfileSharedExtras = {};
  if (!keepUndefined || Array.isArray(raw.people)) result.people = parsePeople(raw.people);
  if (!keepUndefined || Array.isArray(raw.stories)) result.stories = parseStories(raw.stories);
  if (!keepUndefined || Array.isArray(raw.residentPersonIds)) {
    result.residentPersonIds = parseStringArray(raw.residentPersonIds);
  }
  if (!keepUndefined || isRecord(raw.height)) result.height = parseHeight(raw.height);
  if (!keepUndefined || Array.isArray(raw.marks)) result.marks = parseMarks(raw.marks);
  if (!keepUndefined || Array.isArray(raw.behaviourTags)) {
    result.behaviourTags = parseStringArray(raw.behaviourTags);
  }
  if (!keepUndefined || isRecord(raw.textingPref)) {
    result.textingPref = parseTextingPref(raw.textingPref);
  }
  if (!keepUndefined || Array.isArray(raw.familyEntries)) {
    result.familyEntries = parseLinkedEntries(raw.familyEntries);
  }
  if (!keepUndefined || Array.isArray(raw.interestEntries)) {
    result.interestEntries = parseLinkedEntries(raw.interestEntries);
  }
  if (!keepUndefined || Array.isArray(raw.customDetails)) {
    result.customDetails = parseCustomDetails(raw.customDetails);
  }
  if (!keepUndefined || raw.meetingStoryId !== undefined) {
    result.meetingStoryId = typeof raw.meetingStoryId === 'string' ? raw.meetingStoryId : null;
  }
  return result;
}

const VALID_SCREENS = new Set<string>([
  'first-visit',
  'character',
  'edit-details',
  'topic',
  'companion-page',
  'today',
  'settings',
  'connect-keys',
  'chat',
]);

function parseNavStack(value: unknown): NavStackFrame[] {
  if (!Array.isArray(value)) return [];
  const list: NavStackFrame[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.screen !== 'string' || !VALID_SCREENS.has(item.screen)) {
      continue;
    }
    const topicId =
      item.topicId === 'character' ||
      (typeof item.topicId === 'string' && ALL_TOPIC_IDS.includes(item.topicId as TopicId))
        ? (item.topicId as EditableTopicId)
        : undefined;
    const routeMode =
      item.routeMode === 'creation-guided' ||
      item.routeMode === 'creation-direct' ||
      item.routeMode === 'active-edit'
        ? item.routeMode
        : undefined;
    const openDetail =
      item.openDetail === 'd1' || item.openDetail === 'd2' || item.openDetail === 'd3'
        ? item.openDetail
        : null;
    list.push({
      screen: item.screen as ScreenId,
      topicId,
      routeMode,
      focusId: typeof item.focusId === 'string' ? item.focusId : null,
      openDetail,
    });
  }
  return list.slice(-24);
}

function parseSearchReturn(value: unknown): SearchReturnState | null {
  if (!isRecord(value)) return null;
  return {
    query: typeof value.query === 'string' ? value.query : '',
    topicFilter: typeof value.topicFilter === 'string' ? value.topicFilter : '',
    tagFilter: typeof value.tagFilter === 'string' ? value.tagFilter : '',
    personFilter: typeof value.personFilter === 'string' ? value.personFilter : '',
    selectedEntryId:
      typeof value.selectedEntryId === 'string' ? value.selectedEntryId : null,
  };
}

function parseShifts(value: unknown): RoutineShift[] {
  if (!Array.isArray(value)) return [];
  const list: RoutineShift[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.id !== 'string') continue;
    list.push({
      id: item.id,
      activityId: typeof item.activityId === 'string' ? item.activityId : null,
      label: typeof item.label === 'string' ? item.label : '',
      dayOfWeek: parseWeekday(item.dayOfWeek),
      startTime: typeof item.startTime === 'string' ? item.startTime : '',
      endTime: typeof item.endTime === 'string' ? item.endTime : '',
      note: typeof item.note === 'string' ? item.note : '',
      updatedAt:
        typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
    });
  }
  return list;
}

function isValidDraft(value: unknown): value is CharacterDraft {
  if (!isRecord(value)) return false;
  return (
    typeof value.name === 'string' &&
    typeof value.bio === 'string' &&
    (value.pictureId === null || typeof value.pictureId === 'string') &&
    typeof value.age === 'string' &&
    typeof value.gender === 'string' &&
    typeof value.pronouns === 'string' &&
    typeof value.appearance === 'string'
  );
}

function normalizeDraft(draft: CharacterDraft): CharacterDraft {
  const resume = isRecord(draft.resume) ? draft.resume : DEFAULT_RESUME_META;
  const rawLastTopic = draft.lastTopic;
  const lastTopic: EditableTopicId =
    rawLastTopic === 'character' ||
    (typeof rawLastTopic === 'string' && ALL_TOPIC_IDS.includes(rawLastTopic as TopicId))
      ? (rawLastTopic as EditableTopicId)
      : 'character';
  const rawRecord = draft as unknown as Record<string, unknown>;
  return {
    ...draft,
    topics: parseTopicMap(draft.topics),
    activities: parseActivities(draft.activities),
    shifts: parseShifts(draft.shifts),
    ...parseSharedExtras(rawRecord, false),
    lastTopic,
    lastFocusId: typeof draft.lastFocusId === 'string' ? draft.lastFocusId : null,
    editDetailsFocus:
      draft.editDetailsFocus === 'optional' ? 'optional' : 'guided',
    resume: {
      lastField:
        typeof resume.lastField === 'string'
          ? (resume.lastField as CharacterDraft['resume']['lastField'])
          : null,
      selectionStart:
        typeof resume.selectionStart === 'number' ? resume.selectionStart : null,
      selectionEnd:
        typeof resume.selectionEnd === 'number' ? resume.selectionEnd : null,
      scrollY: typeof resume.scrollY === 'number' ? resume.scrollY : 0,
      moreOpen: typeof resume.moreOpen === 'boolean' ? resume.moreOpen : false,
    },
  };
}

function parsePendingCharacterEdit(value: unknown): PendingCharacterEdit | undefined {
  if (!isRecord(value) || typeof value.name !== 'string') return undefined;
  return {
    name: value.name,
    bio: typeof value.bio === 'string' ? value.bio : '',
    pictureId:
      typeof value.pictureId === 'string'
        ? (value.pictureId as NonNullable<CharacterDraft['pictureId']>)
        : null,
    age: typeof value.age === 'string' ? value.age : '',
    gender: typeof value.gender === 'string' ? value.gender : '',
    pronouns: typeof value.pronouns === 'string' ? value.pronouns : '',
    appearance: typeof value.appearance === 'string' ? value.appearance : '',
    updatedAt:
      typeof value.updatedAt === 'string' ? value.updatedAt : new Date().toISOString(),
    moreOpen: typeof value.moreOpen === 'boolean' ? value.moreOpen : false,
  };
}

function parseMessages(value: unknown): ChatMessage[] {
  if (!Array.isArray(value)) return [];
  const list: ChatMessage[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    if (typeof item.id !== 'string' || typeof item.text !== 'string') continue;
    if (item.role !== 'user' && item.role !== 'companion') continue;
    list.push({
      id: item.id,
      role: item.role,
      text: item.text,
      createdAt:
        typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      simulated: typeof item.simulated === 'boolean' ? item.simulated : undefined,
      providerLabel:
        typeof item.providerLabel === 'string' ? item.providerLabel : undefined,
    });
  }
  return list;
}

function parseSpan(value: unknown): HelperTextSpan | null {
  if (!isRecord(value)) return null;
  if (typeof value.start !== 'number' || typeof value.end !== 'number') return null;
  return { start: value.start, end: value.end };
}

function parseCorrections(value: unknown): HelperCorrectionRecord[] {
  if (!Array.isArray(value)) return [];
  const list: HelperCorrectionRecord[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.targetId !== 'string') {
      continue;
    }
    list.push({
      id: item.id,
      fingerprint: typeof item.fingerprint === 'string' ? item.fingerprint : '',
      targetType: item.targetType === 'activity' ? 'activity' : 'shift',
      targetId: item.targetId,
      originalQuote: typeof item.originalQuote === 'string' ? item.originalQuote : '',
      originalDay: parseWeekday(item.originalDay),
      correctedDay: parseWeekday(item.correctedDay),
      originalEndTime: typeof item.originalEndTime === 'string' ? item.originalEndTime : '',
      correctedEndTime: typeof item.correctedEndTime === 'string' ? item.correctedEndTime : '',
      reason: typeof item.reason === 'string' ? item.reason : '',
      createdAt:
        typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
    });
  }
  return list;
}

function parseComposer(value: unknown): HelperComposerDraft | null {
  if (!isRecord(value)) return null;
  return {
    scope: value.scope === 'selection' ? 'selection' : 'whole-bio',
    selectionRange: parseSpan(value.selectionRange),
    selectedText: typeof value.selectedText === 'string' ? value.selectedText : '',
    instructions: typeof value.instructions === 'string' ? value.instructions : '',
  };
}

function parseHelperMemory(value: unknown): HelperMemory {
  if (!isRecord(value)) {
    return { corrections: [], dismissedFingerprints: [], composer: null };
  }
  const dismissed = Array.isArray(value.dismissedFingerprints)
    ? value.dismissedFingerprints.filter((v): v is string => typeof v === 'string')
    : [];
  return {
    corrections: parseCorrections(value.corrections),
    dismissedFingerprints: dismissed,
    composer: parseComposer(value.composer),
  };
}

function parseSuggestionItems(value: unknown): HelperSuggestionItem[] {
  if (!Array.isArray(value)) return [];
  const validStatuses = new Set(['pending', 'accepted', 'dismissed', 'already-there', 'stale']);
  const list: HelperSuggestionItem[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.fingerprint !== 'string') {
      continue;
    }
    const group: HelperSuggestionItem['group'] =
      item.group === 'routines'
        ? 'routines'
        : item.group === 'keepsakes'
          ? 'keepsakes'
          : 'career';
    const kind: HelperSuggestionItem['kind'] =
      item.kind === 'shift'
        ? 'shift'
        : item.kind === 'keepsake'
          ? 'keepsake'
          : 'activity';
    const status =
      typeof item.status === 'string' && validStatuses.has(item.status)
        ? (item.status as HelperSuggestionItem['status'])
        : 'pending';
    const span = parseSpan(item.sourceSpan) ?? { start: 0, end: 0 };

    let shiftProposal: HelperSuggestionItem['shiftProposal'];
    if (isRecord(item.shiftProposal)) {
      shiftProposal = {
        activityTitle:
          typeof item.shiftProposal.activityTitle === 'string'
            ? item.shiftProposal.activityTitle
            : '',
        label: typeof item.shiftProposal.label === 'string' ? item.shiftProposal.label : '',
        dayOfWeek: parseWeekday(item.shiftProposal.dayOfWeek),
        startTime:
          typeof item.shiftProposal.startTime === 'string' ? item.shiftProposal.startTime : '',
        endTime:
          typeof item.shiftProposal.endTime === 'string' ? item.shiftProposal.endTime : '',
        note: typeof item.shiftProposal.note === 'string' ? item.shiftProposal.note : '',
      };
    }

    let keepsakeProposal: HelperSuggestionItem['keepsakeProposal'];
    if (isRecord(item.keepsakeProposal)) {
      keepsakeProposal = {
        fieldName:
          typeof item.keepsakeProposal.fieldName === 'string'
            ? item.keepsakeProposal.fieldName
            : 'Keepsakes',
        text:
          typeof item.keepsakeProposal.text === 'string' ? item.keepsakeProposal.text : '',
        tags: parseStringArray(item.keepsakeProposal.tags),
        personName:
          typeof item.keepsakeProposal.personName === 'string'
            ? item.keepsakeProposal.personName
            : null,
      };
    }

    let editedShift: HelperSuggestionItem['editedShift'];
    if (isRecord(item.editedShift)) {
      editedShift = {
        label: typeof item.editedShift.label === 'string' ? item.editedShift.label : '',
        dayOfWeek: parseWeekday(item.editedShift.dayOfWeek),
        startTime:
          typeof item.editedShift.startTime === 'string' ? item.editedShift.startTime : '',
        endTime:
          typeof item.editedShift.endTime === 'string' ? item.editedShift.endTime : '',
        note: typeof item.editedShift.note === 'string' ? item.editedShift.note : '',
      };
    }

    let editedKeepsake: HelperSuggestionItem['editedKeepsake'];
    if (isRecord(item.editedKeepsake)) {
      editedKeepsake = {
        fieldName:
          typeof item.editedKeepsake.fieldName === 'string'
            ? item.editedKeepsake.fieldName
            : 'Keepsakes',
        text: typeof item.editedKeepsake.text === 'string' ? item.editedKeepsake.text : '',
        tags: parseStringArray(item.editedKeepsake.tags),
      };
    }

    list.push({
      id: item.id,
      fingerprint: item.fingerprint,
      group,
      kind,
      status,
      originalQuote: typeof item.originalQuote === 'string' ? item.originalQuote : '',
      sourceSpan: span,
      activityTitle: typeof item.activityTitle === 'string' ? item.activityTitle : undefined,
      shiftProposal,
      keepsakeProposal,
      editedTitle: typeof item.editedTitle === 'string' ? item.editedTitle : undefined,
      editedShift,
      editedKeepsake,
      correctedFromDay:
        item.correctedFromDay === undefined ? undefined : parseWeekday(item.correctedFromDay),
      correctionNote:
        typeof item.correctionNote === 'string' ? item.correctionNote : undefined,
      matchedId: typeof item.matchedId === 'string' ? item.matchedId : undefined,
      statusReason: typeof item.statusReason === 'string' ? item.statusReason : undefined,
    });
  }
  return list;
}

function parseHelperReview(value: unknown): HelperReviewSession | null {
  if (!isRecord(value) || typeof value.requestId !== 'string') return null;
  const validStatuses = new Set(['working', 'ready', 'failed', 'unsupported', 'cancelled']);
  const status =
    typeof value.status === 'string' && validStatuses.has(value.status)
      ? (value.status as HelperReviewSession['status'])
      : 'ready';
  // A 'working' session reloaded after a full restart has no live in-memory promise,
  // so mark it cleanly as failed/interrupted for explicit Retry rather than hanging forever.
  const effectiveStatus = status === 'working' ? 'failed' : status;
  const rawSnap = isRecord(value.snapshot) ? value.snapshot : {};
  return {
    requestId: value.requestId,
    status: effectiveStatus,
    scope: value.scope === 'selection' ? 'selection' : 'whole-bio',
    sourceText: typeof value.sourceText === 'string' ? value.sourceText : '',
    selectionRange: parseSpan(value.selectionRange),
    instructions: typeof value.instructions === 'string' ? value.instructions : '',
    providerId: parseProviderId(value.providerId),
    snapshot: {
      activities: parseActivities(rawSnap.activities),
      shifts: parseShifts(rawSnap.shifts),
      customDetails: parseCustomDetails(rawSnap.customDetails),
      people: parsePeople(rawSnap.people),
    },
    items: parseSuggestionItems(value.items),
    unsupportedNote:
      typeof value.unsupportedNote === 'string' ? value.unsupportedNote : null,
    errorMessage:
      status === 'working'
        ? 'The app closed before this request finished. Retry to run it again using your latest Bio.'
        : typeof value.errorMessage === 'string'
          ? value.errorMessage
          : null,
    focusedItemId: typeof value.focusedItemId === 'string' ? value.focusedItemId : null,
    createdAt:
      typeof value.createdAt === 'string' ? value.createdAt : new Date().toISOString(),
  };
}

/**
 * Loads persisted state (migrating Pass 1 records cleanly) without overwriting unreadable data.
 */
export function loadAppState(adapter?: StorageAdapter | null): LoadStateResult {
  const store = adapter === undefined ? getDefaultAdapter() : adapter;
  if (!store) {
    return { status: 'empty', state: createEmptyState() };
  }
  let raw: string | null = null;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch {
    return {
      status: 'corrupted',
      reason: 'Could not read saved data on this phone.',
    };
  }
  if (raw === null || raw === '') {
    return { status: 'empty', state: createEmptyState() };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.schemaVersion !== 1) {
      return {
        status: 'corrupted',
        reason: 'Saved data could not be recognized by this build.',
      };
    }

    let draft: CharacterDraft | null = null;
    if (parsed.draft !== null && parsed.draft !== undefined) {
      if (!isValidDraft(parsed.draft)) {
        return {
          status: 'corrupted',
          reason: 'Your saved draft appears damaged.',
        };
      }
      const normalized = normalizeDraft(parsed.draft);
      draft = isBlankDraft(normalized) ? null : normalized;
    }

    let activeProfile: PersistedAppState['activeProfile'] = null;
    if (parsed.activeProfile !== null && parsed.activeProfile !== undefined) {
      if (!isRecord(parsed.activeProfile) || typeof parsed.activeProfile.name !== 'string') {
        return {
          status: 'corrupted',
          reason: 'Your saved companion appears damaged.',
        };
      }
      activeProfile = {
        name: parsed.activeProfile.name,
        bio: typeof parsed.activeProfile.bio === 'string' ? parsed.activeProfile.bio : '',
        pictureId:
          typeof parsed.activeProfile.pictureId === 'string'
            ? (parsed.activeProfile.pictureId as NonNullable<CharacterDraft['pictureId']>)
            : null,
        age: typeof parsed.activeProfile.age === 'string' ? parsed.activeProfile.age : '',
        gender: typeof parsed.activeProfile.gender === 'string' ? parsed.activeProfile.gender : '',
        pronouns:
          typeof parsed.activeProfile.pronouns === 'string' ? parsed.activeProfile.pronouns : '',
        appearance:
          typeof parsed.activeProfile.appearance === 'string'
            ? parsed.activeProfile.appearance
            : '',
        activatedAt:
          typeof parsed.activeProfile.activatedAt === 'string'
            ? parsed.activeProfile.activatedAt
            : new Date().toISOString(),
        topics: parseTopicMap(parsed.activeProfile.topics),
        activities: parseActivities(parsed.activeProfile.activities),
        shifts: parseShifts(parsed.activeProfile.shifts),
        ...parseSharedExtras(parsed.activeProfile, false),
      };
    }

    const rawPending = isRecord(parsed.pendingEdits) ? parsed.pendingEdits : {};
    const pendingEdits: PendingEdits = {
      character: parsePendingCharacterEdit(rawPending.character),
      topics: parseTopicMap(rawPending.topics),
      activities: Array.isArray(rawPending.activities)
        ? parseActivities(rawPending.activities)
        : undefined,
      shifts: Array.isArray(rawPending.shifts)
        ? parseShifts(rawPending.shifts)
        : undefined,
      ...parseSharedExtras(rawPending, true),
    };

    const rawProviders = isRecord(parsed.providerAssignments)
      ? parsed.providerAssignments
      : {};
    const providerAssignments: ProviderAssignments = {
      chat: parseProviderId(rawProviders.chat),
      help: parseProviderId(rawProviders.help),
    };

    const messages = parseMessages(parsed.messages);
    const unsentMessage =
      typeof parsed.unsentMessage === 'string' ? parsed.unsentMessage : '';
    const helperReview = parseHelperReview(parsed.helperReview);
    const helperMemory = parseHelperMemory(parsed.helperMemory);
    const navStack = parseNavStack(parsed.navStack);
    const searchReturn = parseSearchReturn(parsed.searchReturn);

    return {
      status: 'ok',
      state: {
        schemaVersion: 1,
        buildId: typeof parsed.buildId === 'string' ? parsed.buildId : BUILD_ID,
        draft,
        activeProfile,
        pendingEdits,
        providerAssignments,
        messages,
        unsentMessage,
        helperReview,
        helperMemory,
        navStack,
        searchReturn,
        updatedAt:
          typeof parsed.updatedAt === 'string'
            ? parsed.updatedAt
            : new Date().toISOString(),
      },
    };
  } catch {
    return {
      status: 'corrupted',
      reason: 'Saved data could not be read.',
    };
  }
}

export interface SaveControllerOptions {
  failNextSave: boolean;
  onConsumeFailFlag?: () => void;
  adapter?: StorageAdapter | null;
}

/**
 * Attempts to persist state locally.
 * When failNextSave is armed, fails once cleanly without writing and disarms so Retry succeeds.
 */
export function saveAppState(
  state: PersistedAppState,
  options: SaveControllerOptions
): StorageSaveResult {
  if (options.failNextSave) {
    options.onConsumeFailFlag?.();
    return {
      ok: false,
      simulated: true,
      error: "Couldn't save your changes on this phone.",
    };
  }
  const store = options.adapter === undefined ? getDefaultAdapter() : options.adapter;
  if (!store) {
    return {
      ok: false,
      error: "Couldn't save your changes on this phone.",
    };
  }
  try {
    const cleanDraft = state.draft && !isBlankDraft(state.draft) ? state.draft : null;
    const payload: PersistedAppState = {
      ...state,
      buildId: BUILD_ID,
      draft: cleanDraft,
      updatedAt: new Date().toISOString(),
    };
    if (!hasAnyPersistedData(payload)) {
      store.removeItem(STORAGE_KEY);
      return { ok: true };
    }
    store.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Couldn't save your changes on this phone.",
    };
  }
}

export function clearAppState(adapter?: StorageAdapter | null): StorageSaveResult {
  const store = adapter === undefined ? getDefaultAdapter() : adapter;
  if (!store) {
    return { ok: false, error: "Couldn't clear local data on this phone." };
  }
  try {
    store.removeItem(STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false, error: "Couldn't clear local data on this phone." };
  }
}
