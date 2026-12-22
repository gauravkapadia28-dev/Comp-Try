import type { SamplePictureId } from '../constants/samplePictures';
import type { ProviderId } from '../constants/providers';
import type { WeekdayIndex } from '../constants/schedule';
import type { EditableTopicId, TopicId } from '../constants/topics';

export type ScreenId =
  | 'first-visit'
  | 'character'
  | 'edit-details'
  | 'topic'
  | 'companion-page'
  | 'today'
  | 'settings'
  | 'connect-keys'
  | 'chat';

export type EditableCharacterField =
  | 'name'
  | 'bio'
  | 'age'
  | 'gender'
  | 'pronouns'
  | 'appearance';

export interface ResumeMeta {
  lastField: EditableCharacterField | null;
  selectionStart: number | null;
  selectionEnd: number | null;
  scrollY: number;
  moreOpen: boolean;
}

export interface TopicData {
  primary: string;
  d1: string;
  d2: string;
  d3: string;
  openDetail: 'd1' | 'd2' | 'd3' | null;
  updatedAt: string;
}

export type TopicMap = Partial<Record<TopicId, TopicData>>;

/**
 * Independent activity under Career / Student Life (e.g. Accounting, Bookshop).
 * Never forces a single main occupation.
 */
export interface CareerActivity {
  id: string;
  title: string;
  whatItsLike: string;
  whatNext: string;
  updatedAt: string;
}

/**
 * Shared weekly shift referenced by Career -> Hours, Routines, Today, and Chat.
 * Start time is optional so shifts like "Friday until 9 pm" stay honest.
 */
export interface RoutineShift {
  id: string;
  activityId: string | null;
  label: string;
  dayOfWeek: WeekdayIndex | null;
  startTime: string;
  endTime: string;
  note: string;
  updatedAt: string;
}

export interface PersonEntry {
  id: string;
  name: string;
  note: string;
  isFriend: boolean;
  isFamily: boolean;
  whatTogether: string;
  whatsChanged: string;
  callsEachOther: string;
  countsOn: string;
  updatedAt: string;
}

export interface StoryEvent {
  id: string;
  title: string;
  account: string;
  whenWhere: string;
  whatStayed: string;
  personIds: string[];
  updatedAt: string;
}

export type HeightUnit = 'cm' | 'ft-in' | 'in';

export interface HeightEntry {
  value: string;
  inches: string;
  unit: HeightUnit;
  note: string;
}

export interface PhysicalMark {
  id: string;
  label: string;
  location: string;
  note: string;
  storyId: string | null;
  updatedAt: string;
}

export type TextsFirstValue = 'sometimes' | 'rarely' | 'often';

export interface TextingPreference {
  textsFirst: TextsFirstValue;
  source: 'default' | 'quiet-texter' | 'manual';
  quietTexterDecision: 'none' | 'keep-only' | 'approved';
  manualAfterTag: boolean;
}

export interface LinkedRoutineEntry {
  id: string;
  title: string;
  detail: string;
  extra: string;
  routineShiftId: string | null;
  updatedAt: string;
}

export interface CustomDetail {
  id: string;
  /** Empty string means Unfiled; otherwise named field e.g. "Keepsakes" */
  fieldName: string;
  text: string;
  tags: string[];
  linkedPersonIds: string[];
  linkedStoryIds: string[];
  linkedShiftId: string | null;
  sourceQuote: string | null;
  sourceSpan: HelperTextSpan | null;
  updatedAt: string;
}

export interface NavStackFrame {
  screen: ScreenId;
  topicId?: EditableTopicId;
  routeMode?: 'creation-guided' | 'creation-direct' | 'active-edit';
  focusId?: string | null;
  openDetail?: 'd1' | 'd2' | 'd3' | null;
}

export interface SearchReturnState {
  query: string;
  topicFilter: string;
  tagFilter: string;
  personFilter: string;
  selectedEntryId: string | null;
}

export interface ProfileSharedExtras {
  people?: PersonEntry[];
  stories?: StoryEvent[];
  residentPersonIds?: string[];
  height?: HeightEntry;
  marks?: PhysicalMark[];
  behaviourTags?: string[];
  textingPref?: TextingPreference;
  familyEntries?: LinkedRoutineEntry[];
  interestEntries?: LinkedRoutineEntry[];
  customDetails?: CustomDetail[];
  /** Optional story linked directly from Relationship -> How you met */
  meetingStoryId?: string | null;
}

export interface CharacterDraft extends ProfileSharedExtras {
  name: string;
  bio: string;
  pictureId: SamplePictureId | null;
  age: string;
  gender: string;
  pronouns: string;
  appearance: string;
  updatedAt: string;
  resume: ResumeMeta;
  topics?: TopicMap;
  activities?: CareerActivity[];
  shifts?: RoutineShift[];
  lastTopic?: EditableTopicId;
  editDetailsFocus?: 'guided' | 'optional';
  lastFocusId?: string | null;
}

/**
 * Distinct from unfinished CharacterDraft and private pendingEdits.
 * Updated only upon activation or explicit Save in a direct post-activation editor.
 */
export interface AcceptedProfile extends ProfileSharedExtras {
  name: string;
  bio: string;
  pictureId: SamplePictureId | null;
  age: string;
  gender: string;
  pronouns: string;
  appearance: string;
  activatedAt: string;
  topics: TopicMap;
  activities: CareerActivity[];
  shifts: RoutineShift[];
}

/**
 * Private unfinished edits made after activation.
 * Never shown to Chat or Today until Save succeeds.
 */
export interface PendingCharacterEdit {
  name: string;
  bio: string;
  pictureId: SamplePictureId | null;
  age: string;
  gender: string;
  pronouns: string;
  appearance: string;
  updatedAt: string;
  moreOpen: boolean;
}

export interface PendingEdits extends ProfileSharedExtras {
  character?: PendingCharacterEdit;
  topics: TopicMap;
  activities?: CareerActivity[];
  shifts?: RoutineShift[];
}

export interface ProviderAssignments {
  chat: ProviderId | null;
  help: ProviderId | null;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'companion';
  text: string;
  createdAt: string;
  simulated?: boolean;
  providerLabel?: string;
}

/**
 * Records a deliberate correction made during helper review (e.g. Friday -> Thursday)
 * so the original quote stays attached and repeat helper runs respect the correction.
 */
export interface HelperCorrectionRecord {
  id: string;
  fingerprint: string;
  targetType: 'shift' | 'activity';
  targetId: string;
  originalQuote: string;
  originalDay: WeekdayIndex | null;
  correctedDay: WeekdayIndex | null;
  originalEndTime: string;
  correctedEndTime: string;
  reason: string;
  createdAt: string;
}

export type HelperSuggestionStatus =
  | 'pending'
  | 'accepted'
  | 'dismissed'
  | 'already-there'
  | 'stale';

export interface HelperTextSpan {
  start: number;
  end: number;
}

export interface HelperSuggestionItem {
  id: string;
  fingerprint: string;
  group: 'career' | 'routines' | 'keepsakes';
  kind: 'activity' | 'shift' | 'keepsake';
  status: HelperSuggestionStatus;
  originalQuote: string;
  sourceSpan: HelperTextSpan;
  /** Proposed activity title (for kind === 'activity') */
  activityTitle?: string;
  /** Proposed shift fields (for kind === 'shift') */
  shiftProposal?: {
    activityTitle: string;
    label: string;
    dayOfWeek: WeekdayIndex | null;
    startTime: string;
    endTime: string;
    note: string;
  };
  /** Proposed keepsake / custom detail fields (for kind === 'keepsake') */
  keepsakeProposal?: {
    fieldName: string;
    text: string;
    tags: string[];
    personName?: string | null;
  };
  /** User-edited overrides inside review before accepting */
  editedTitle?: string;
  editedShift?: {
    label: string;
    dayOfWeek: WeekdayIndex | null;
    startTime: string;
    endTime: string;
    note: string;
  };
  editedKeepsake?: {
    fieldName: string;
    text: string;
    tags: string[];
  };
  /** Original extracted weekday when a user corrects it inside review */
  correctedFromDay?: WeekdayIndex | null;
  correctionNote?: string;
  /** Matched existing activity/shift id when reused or already present */
  matchedId?: string;
  /** Human-readable reason when stale, reused, or skipped by correction */
  statusReason?: string;
}

export interface HelperSnapshot {
  activities: CareerActivity[];
  shifts: RoutineShift[];
  customDetails?: CustomDetail[];
  people?: PersonEntry[];
}

export interface HelperComposerDraft {
  scope: 'selection' | 'whole-bio';
  selectionRange: HelperTextSpan | null;
  selectedText: string;
  instructions: string;
}

export interface HelperReviewSession {
  requestId: string;
  status: 'working' | 'ready' | 'failed' | 'unsupported' | 'cancelled';
  scope: 'selection' | 'whole-bio';
  sourceText: string;
  selectionRange: HelperTextSpan | null;
  instructions: string;
  providerId: ProviderId | null;
  snapshot: HelperSnapshot;
  items: HelperSuggestionItem[];
  unsupportedNote: string | null;
  errorMessage: string | null;
  focusedItemId: string | null;
  createdAt: string;
}

export interface HelperMemory {
  corrections: HelperCorrectionRecord[];
  dismissedFingerprints: string[];
  composer: HelperComposerDraft | null;
}

export interface PersistedAppState {
  schemaVersion: 1;
  buildId: string;
  draft: CharacterDraft | null;
  activeProfile: AcceptedProfile | null;
  pendingEdits: PendingEdits;
  providerAssignments: ProviderAssignments;
  messages: ChatMessage[];
  unsentMessage: string;
  helperReview?: HelperReviewSession | null;
  helperMemory?: HelperMemory;
  navStack?: NavStackFrame[];
  searchReturn?: SearchReturnState | null;
  updatedAt: string;
}

export type LoadStateResult =
  | { status: 'empty'; state: PersistedAppState }
  | { status: 'ok'; state: PersistedAppState }
  | { status: 'corrupted'; reason: string };

export interface StorageSaveResult {
  ok: boolean;
  error?: string;
  simulated?: boolean;
}

export interface StorageAdapter {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}
