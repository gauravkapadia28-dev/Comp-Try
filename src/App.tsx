import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AddDetailSheet, type AddDetailSeed } from './components/AddDetailSheet';
import { CharacterView, type CharacterSheet } from './components/CharacterView';
import { ChatView } from './components/ChatView';
import { CompanionPageView } from './components/CompanionPageView';
import { ConnectKeysView } from './components/ConnectKeysView';
import { EditDetailsView } from './components/EditDetailsView';
import { FirstVisitView } from './components/FirstVisitView';
import { FloatingHelperButton } from './components/FloatingHelperButton';
import { HelperSheet } from './components/HelperSheet';
import { PrototypeSheet } from './components/PrototypeSheet';
import { SearchProfileSheet } from './components/SearchProfileSheet';
import { SettingsView } from './components/SettingsView';
import { TodayView } from './components/TodayView';
import { TopicEditorView } from './components/TopicEditorView';
import {
  getProviderName,
  type ProviderId,
  type ProviderRole,
} from './constants/providers';
import { CHAT_CURRENT_DAY_INDEX, type WeekdayIndex } from './constants/schedule';
import {
  ALL_TOPIC_IDS,
  TOPIC_DEFINITIONS,
  type EditableTopicId,
  type TopicId,
} from './constants/topics';
import type {
  CareerActivity,
  CharacterDraft,
  ChatMessage,
  CustomDetail,
  EditableCharacterField,
  HeightEntry,
  HelperComposerDraft,
  HelperReviewSession,
  HelperSuggestionItem,
  HelperTextSpan,
  LinkedRoutineEntry,
  NavStackFrame,
  PendingCharacterEdit,
  PersistedAppState,
  PersonEntry,
  PhysicalMark,
  ProfileSharedExtras,
  RoutineShift,
  ScreenId,
  SearchReturnState,
  StoryEvent,
  TextingPreference,
  TopicData,
} from './types/companion';
import {
  areActivitiesEqual,
  areShiftsEqual,
  buildActiveProfileFromDraft,
  buildPendingCharacterFromProfile,
  buildSampleReply,
  createEmptyActivity,
  createEmptyDraft,
  createEmptyShift,
  createEmptyState,
  createEmptyTopicData,
  getBioLimitStatus,
  getInitialScreen,
  getNextGuidedTopic,
  getPendingEditTopicIds,
  getPreviousGuidedTopic,
  getWordLimitStatus,
  isBlankActivity,
  isBlankDraft,
  isBlankShift,
  isBlankTopicData,
  isCharacterEditDifferent,
  isTopicEditDifferent,
  validateActivation,
  validateTopicData,
} from './utils/companionLogic';
import {
  applyAcceptedSuggestions,
  createEmptyHelperMemory,
  extractBioSuggestions,
  findExactTextRange,
  getPendingSuggestionCount,
  isHelperReviewReopenable,
  reconcileSuggestionsWithLiveState,
} from './utils/helperLogic';
import {
  createDefaultTextingPreference,
  createEmptyCustomDetail,
  createEmptyPerson,
  createEmptyStory,
  popNavFrame,
  pushNavFrame,
  type ProfileSearchResult,
  type SearchableProfileSnapshot,
} from './utils/profileLogic';
import { clearAppState, loadAppState, saveAppState } from './utils/storage';

type FirstVisitSheet = 'none' | 'scope' | 'confirm-start-over';

interface HistoryPayload {
  screen: ScreenId;
  layer?: 'sheet';
}

function pendingCharToDraftView(
  pending: PendingCharacterEdit,
  moreOpenOverride?: boolean
): CharacterDraft {
  return {
    name: pending.name,
    bio: pending.bio,
    pictureId: pending.pictureId,
    age: pending.age,
    gender: pending.gender,
    pronouns: pending.pronouns,
    appearance: pending.appearance,
    updatedAt: pending.updatedAt,
    resume: {
      lastField: null,
      selectionStart: null,
      selectionEnd: null,
      scrollY: 0,
      moreOpen: moreOpenOverride ?? pending.moreOpen,
    },
  };
}

export default function App() {
  const initialLoad = useMemo(() => loadAppState(), []);

  const [isCorrupted, setIsCorrupted] = useState(initialLoad.status === 'corrupted');
  const [corruptedReason, setCorruptedReason] = useState<string | null>(
    initialLoad.status === 'corrupted' ? initialLoad.reason : null
  );

  const initialState: PersistedAppState =
    initialLoad.status === 'ok' ? initialLoad.state : createEmptyState();

  const [savedState, setSavedState] = useState<PersistedAppState>(initialState);
  const [screen, setScreen] = useState<ScreenId>(() =>
    getInitialScreen(initialState, initialLoad.status === 'corrupted')
  );

  // Active topic editor state
  const [activeTopicId, setActiveTopicId] = useState<TopicId>(() => {
    const last = initialState.draft?.lastTopic;
    if (last && last !== 'character' && ALL_TOPIC_IDS.includes(last)) {
      return last;
    }
    return 'relationship';
  });
  const [topicMode, setTopicMode] = useState<
    'creation-guided' | 'creation-direct' | 'active-edit'
  >(() => {
    if (initialState.activeProfile) return 'active-edit';
    if ((initialState.navStack?.length ?? 0) > 0) return 'creation-direct';
    const last = initialState.draft?.lastTopic;
    if (last && last !== 'character' && ALL_TOPIC_IDS.includes(last)) {
      return TOPIC_DEFINITIONS[last].group === 'optional'
        ? 'creation-direct'
        : 'creation-guided';
    }
    return 'creation-guided';
  });
  const [topicCaller, setTopicCaller] = useState<ScreenId>(() =>
    (initialState.navStack?.length ?? 0) > 0 ? 'topic' : 'character'
  );
  const [characterCaller, setCharacterCaller] = useState<ScreenId>('first-visit');
  const [editDetailsFocus, setEditDetailsFocus] = useState<'guided' | 'optional'>(
    initialState.draft?.editDetailsFocus ?? 'guided'
  );
  const [editDetailsCaller, setEditDetailsCaller] = useState<ScreenId>('character');
  const [missingNameReturnTopic, setMissingNameReturnTopic] = useState<TopicId | null>(
    null
  );

  // Connect API keys return routing
  const [connectKeysCaller, setConnectKeysCaller] = useState<ScreenId>('first-visit');
  const [connectKeysInitialRole, setConnectKeysInitialRole] =
    useState<ProviderRole | null>(null);
  const [connectionNotice, setConnectionNotice] = useState<string | null>(null);

  // Visible working Character draft (used in creation AND post-activation Character edit)
  const [workingDraft, setWorkingDraft] = useState<CharacterDraft>(() => {
    if (initialState.activeProfile && initialState.pendingEdits.character) {
      return pendingCharToDraftView(initialState.pendingEdits.character);
    }
    return initialState.draft ? { ...initialState.draft } : createEmptyDraft();
  });
  const [lastValidBio, setLastValidBio] = useState<string>(() => {
    const bio = initialState.draft?.bio ?? '';
    return getBioLimitStatus(bio).isOverLimit ? '' : bio;
  });

  // Visible working Topic draft
  const [workingTopic, setWorkingTopic] = useState<TopicData>(() => {
    const last = initialState.draft?.lastTopic;
    if (last && last !== 'character' && initialState.draft?.topics?.[last]) {
      return { ...initialState.draft.topics[last]! };
    }
    return createEmptyTopicData();
  });
  const [lastValidTopicValues, setLastValidTopicValues] = useState<{
    primary: string;
    d1: string;
    d2: string;
    d3: string;
  }>({ primary: '', d1: '', d2: '', d3: '' });

  // Visible working Career activities & shared Routine shifts
  const [workingActivities, setWorkingActivities] = useState<CareerActivity[]>(() => {
    if (initialState.activeProfile) {
      return (initialState.pendingEdits.activities ?? initialState.activeProfile.activities ?? []).map(
        (a) => ({ ...a })
      );
    }
    return (initialState.draft?.activities ?? []).map((a) => ({ ...a }));
  });
  const [workingShifts, setWorkingShifts] = useState<RoutineShift[]>(() => {
    if (initialState.activeProfile) {
      return (initialState.pendingEdits.shifts ?? initialState.activeProfile.shifts ?? []).map(
        (s) => ({ ...s })
      );
    }
    return (initialState.draft?.shifts ?? []).map((s) => ({ ...s }));
  });

  // Side-trip focus & Today browsed day (independent from Chat's fixed Friday 15 Jan)
  const [focusActivityId, setFocusActivityId] = useState<string | null>(null);
  const [focusShiftId, setFocusShiftId] = useState<string | null>(null);
  const [focusEntityId, setFocusEntityId] = useState<string | null>(
    initialState.draft?.lastFocusId ?? null
  );
  const [focusDetailId, setFocusDetailId] = useState<string | null>(null);
  const [todayDayIndex, setTodayDayIndex] = useState<WeekdayIndex>(CHAT_CURRENT_DAY_INDEX);
  const [careerReturnActivityId, setCareerReturnActivityId] = useState<string | null>(null);

  // Pass 5 Add a detail, Offline Search, and Keepsakes ideas sheets
  const [addDetailOpen, setAddDetailOpen] = useState(false);
  const [addDetailSeed, setAddDetailSeed] = useState<AddDetailSeed | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchFilters, setSearchFilters] = useState<SearchReturnState>(
    () =>
      initialState.searchReturn ?? {
        query: '',
        topicFilter: '',
        tagFilter: '',
        personFilter: '',
        selectedEntryId: null,
      }
  );
  const [bioReturnTarget, setBioReturnTarget] = useState<
    | null
    | { kind: 'review' }
    | { kind: 'detail'; detailId: string; reopenSearch?: boolean }
    | { kind: 'search' }
  >(null);
  const [keepsakeIdeasStatus, setKeepsakeIdeasStatus] = useState<
    'idle' | 'working' | 'ready'
  >('idle');
  const [keepsakeIdeasHeld, setKeepsakeIdeasHeld] = useState(false);
  const keepsakeIdeasTimerRef = useRef<number | null>(null);
  const keepsakeIdeasReqRef = useRef<string | null>(null);

  // Visible unsent Chat message
  const [workingUnsent, setWorkingUnsent] = useState<string>(
    initialState.unsentMessage
  );

  const [saveError, setSaveError] = useState<string | null>(null);
  const [topicSaveError, setTopicSaveError] = useState<string | null>(null);
  const [topicLimitError, setTopicLimitError] = useState<string | null>(null);
  const [chatSaveError, setChatSaveError] = useState<string | null>(null);
  const [keysSaveError, setKeysSaveError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [bioError, setBioError] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{
    field: EditableCharacterField;
    nonce: number;
  } | null>(null);

  const [failNextSave, setFailNextSave] = useState(false);
  const failNextSaveRef = useRef(false);
  useEffect(() => {
    failNextSaveRef.current = failNextSave;
  }, [failNextSave]);

  const [prototypeOpen, setPrototypeOpen] = useState(false);
  const [firstVisitSheet, setFirstVisitSheet] = useState<FirstVisitSheet>('none');
  const [characterSheet, setCharacterSheet] = useState<CharacterSheet>('none');
  const [swStatus, setSwStatus] = useState<string>('Checking');

  // Pass 4 Bio Helper state (composer persists across In-app help connect detour)
  const [helperSheetOpen, setHelperSheetOpen] = useState(false);
  const [helperSheetMode, setHelperSheetMode] = useState<'request' | 'review'>('request');
  const [helperComposer, setHelperComposer] = useState<HelperComposerDraft>(
    () =>
      initialState.helperMemory?.composer ?? {
        scope: 'whole-bio',
        selectionRange: null,
        selectedText: '',
        instructions: '',
      }
  );
  const [highlightedBioSpan, setHighlightedBioSpan] = useState<{
    span: HelperTextSpan;
    quote: string;
  } | null>(null);
  const [holdNextHelper, setHoldNextHelper] = useState(false);
  const holdNextHelperRef = useRef(false);
  useEffect(() => {
    holdNextHelperRef.current = holdNextHelper;
  }, [holdNextHelper]);
  const [heldHelperCount, setHeldHelperCount] = useState(0);
  const heldHelperQueueRef = useRef<Array<{ requestId: string; deliver: () => void }>>([]);
  const activeHelperRequestIdRef = useRef<string | null>(
    initialState.helperReview?.status === 'working'
      ? initialState.helperReview.requestId
      : null
  );
  const cancelledHelperIdsRef = useRef<Set<string>>(new Set());
  const helperTimerRef = useRef<number | null>(null);
  const returnToHelperAfterConnectRef = useRef(false);

  const draftSaveTimerRef = useRef<number | null>(null);
  const topicSaveTimerRef = useRef<number | null>(null);
  const chatSaveTimerRef = useRef<number | null>(null);

  const workingDraftRef = useRef(workingDraft);
  const workingTopicRef = useRef(workingTopic);
  const workingActivitiesRef = useRef(workingActivities);
  const workingShiftsRef = useRef(workingShifts);
  const activeTopicIdRef = useRef(activeTopicId);
  const topicModeRef = useRef(topicMode);
  const topicCallerRef = useRef(topicCaller);
  const workingUnsentRef = useRef(workingUnsent);
  const savedStateRef = useRef(savedState);
  const screenRef = useRef(screen);
  const sheetStateRef = useRef({
    prototypeOpen,
    helperSheetOpen,
    addDetailOpen,
    searchOpen,
    firstVisitSheet,
    characterSheet,
  });

  useEffect(() => {
    workingDraftRef.current = workingDraft;
  }, [workingDraft]);
  useEffect(() => {
    workingTopicRef.current = workingTopic;
  }, [workingTopic]);
  useEffect(() => {
    workingActivitiesRef.current = workingActivities;
  }, [workingActivities]);
  useEffect(() => {
    workingShiftsRef.current = workingShifts;
  }, [workingShifts]);
  useEffect(() => {
    activeTopicIdRef.current = activeTopicId;
  }, [activeTopicId]);
  useEffect(() => {
    topicModeRef.current = topicMode;
  }, [topicMode]);
  useEffect(() => {
    topicCallerRef.current = topicCaller;
  }, [topicCaller]);
  useEffect(() => {
    workingUnsentRef.current = workingUnsent;
  }, [workingUnsent]);
  useEffect(() => {
    savedStateRef.current = savedState;
  }, [savedState]);
  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);
  useEffect(() => {
    sheetStateRef.current = {
      prototypeOpen,
      helperSheetOpen,
      addDetailOpen,
      searchOpen,
      firstVisitSheet,
      characterSheet,
    };
  }, [
    prototypeOpen,
    helperSheetOpen,
    addDetailOpen,
    searchOpen,
    firstVisitSheet,
    characterSheet,
  ]);

  const hasSheetOpen =
    prototypeOpen ||
    helperSheetOpen ||
    addDetailOpen ||
    searchOpen ||
    firstVisitSheet !== 'none' ||
    characterSheet !== 'none';

  const hasSheetHistoryRef = useRef(false);
  const ignoreNextPopRef = useRef(false);

  // Check service worker status cleanly for Prototype sheet
  useEffect(() => {
    if (!('serviceWorker' in navigator)) {
      setSwStatus('Unavailable');
      return;
    }
    let mounted = true;
    const updateStatus = () => {
      navigator.serviceWorker
        .getRegistration('/')
        .then((reg) => {
          if (!mounted) return;
          if (reg?.active) setSwStatus('Active');
          else if (reg?.installing) setSwStatus('Caching');
          else setSwStatus('Not registered');
        })
        .catch(() => {
          if (mounted) setSwStatus('Unavailable');
        });
    };
    updateStatus();
    const onControllerChange = () => updateStatus();
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    const timer = window.setTimeout(updateStatus, 1800);
    return () => {
      mounted = false;
      window.clearTimeout(timer);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  // Initialize history stack cleanly
  useEffect(() => {
    if (screen === 'chat') {
      window.history.replaceState({ screen: 'chat' } satisfies HistoryPayload, '');
    } else if (screen === 'character' || screen === 'topic') {
      window.history.replaceState({ screen: 'first-visit' } satisfies HistoryPayload, '');
      window.history.pushState({ screen } satisfies HistoryPayload, '');
    } else {
      window.history.replaceState({ screen: 'first-visit' } satisfies HistoryPayload, '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push transient history entry whenever a sheet opens
  useEffect(() => {
    if (hasSheetOpen && !hasSheetHistoryRef.current) {
      window.history.pushState(
        { screen: screenRef.current, layer: 'sheet' } satisfies HistoryPayload,
        ''
      );
      hasSheetHistoryRef.current = true;
    } else if (!hasSheetOpen && hasSheetHistoryRef.current) {
      hasSheetHistoryRef.current = false;
      if (
        window.history.state &&
        (window.history.state as HistoryPayload).layer === 'sheet'
      ) {
        ignoreNextPopRef.current = true;
        window.history.back();
      }
    }
  }, [hasSheetOpen]);

  const consumeFailFlag = useCallback(() => {
    failNextSaveRef.current = false;
    setFailNextSave(false);
  }, []);

  const commitState = useCallback(
    (nextState: PersistedAppState) => {
      const result = saveAppState(nextState, {
        failNextSave: failNextSaveRef.current,
        onConsumeFailFlag: consumeFailFlag,
      });
      if (result.ok) {
        savedStateRef.current = nextState;
        setSavedState(nextState);
        return { ok: true as const };
      }
      return {
        ok: false as const,
        error: result.error || "Couldn't save your changes on this phone.",
      };
    },
    [consumeFailFlag]
  );

  const navigateScreen = useCallback((next: ScreenId, mode: 'push' | 'replace' = 'push') => {
    setScreen(next);
    if (mode === 'push') {
      window.history.pushState({ screen: next } satisfies HistoryPayload, '');
    } else {
      window.history.replaceState({ screen: next } satisfies HistoryPayload, '');
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Persist Character draft (creation OR private post-activation edit)
  const persistCharacterNow = useCallback(
    (draftToSave: CharacterDraft) => {
      if (draftSaveTimerRef.current !== null) {
        window.clearTimeout(draftSaveTimerRef.current);
        draftSaveTimerRef.current = null;
      }
      if (getBioLimitStatus(draftToSave.bio).isOverLimit) {
        return { ok: false as const, skippedOverLimit: true as const };
      }

      const currentSaved = savedStateRef.current;
      // Post-activation direct edit -> save privately in pendingEdits.character
      if (currentSaved.activeProfile) {
        const isDifferent = isCharacterEditDifferent(
          draftToSave,
          currentSaved.activeProfile
        );
        const nextPendingChar: PendingCharacterEdit | undefined = isDifferent
          ? {
              name: draftToSave.name,
              bio: draftToSave.bio,
              pictureId: draftToSave.pictureId,
              age: draftToSave.age,
              gender: draftToSave.gender,
              pronouns: draftToSave.pronouns,
              appearance: draftToSave.appearance,
              updatedAt: new Date().toISOString(),
              moreOpen: draftToSave.resume.moreOpen,
            }
          : undefined;
        const nextState: PersistedAppState = {
          ...currentSaved,
          pendingEdits: {
            ...currentSaved.pendingEdits,
            character: nextPendingChar,
          },
          updatedAt: new Date().toISOString(),
        };
        const res = commitState(nextState);
        if (res.ok) {
          setSaveError(null);
          return { ok: true as const };
        }
        setSaveError(res.error);
        return { ok: false as const, error: res.error };
      }

      // Creation mode -> save into draft
      const mergedDraft: CharacterDraft = {
        ...draftToSave,
        topics: draftToSave.topics ?? currentSaved.draft?.topics ?? {},
        lastTopic: 'character',
      };
      const nextDraft = isBlankDraft(mergedDraft) ? null : mergedDraft;
      const nextState: PersistedAppState = {
        ...currentSaved,
        draft: nextDraft,
        updatedAt: new Date().toISOString(),
      };
      const res = commitState(nextState);
      if (res.ok) {
        setSaveError(null);
        return { ok: true as const };
      }
      setSaveError(res.error);
      return { ok: false as const, error: res.error };
    },
    [commitState]
  );

  const scheduleCharacterSave = useCallback(
    (draftToSave: CharacterDraft) => {
      if (draftSaveTimerRef.current !== null) {
        window.clearTimeout(draftSaveTimerRef.current);
      }
      draftSaveTimerRef.current = window.setTimeout(() => {
        draftSaveTimerRef.current = null;
        persistCharacterNow(draftToSave);
      }, 360);
    },
    [persistCharacterNow]
  );

  // Persist Topic draft (creation OR private post-activation pendingEdits.topics)
  const persistTopicNow = useCallback(
    (topicId: TopicId, data: TopicData, updateLastTopic = true) => {
      if (topicSaveTimerRef.current !== null) {
        window.clearTimeout(topicSaveTimerRef.current);
        topicSaveTimerRef.current = null;
      }
      const validCheck = validateTopicData(topicId, data);
      if (!validCheck.ok) {
        return { ok: false as const, skippedOverLimit: true as const };
      }

      const currentSaved = savedStateRef.current;

      // Post-activation direct edit -> save privately in pendingEdits.topics[topicId]
      if (currentSaved.activeProfile) {
        const activeBase = currentSaved.activeProfile.topics[topicId];
        const diff = isTopicEditDifferent(data, activeBase);
        const nextPendingTopics = { ...currentSaved.pendingEdits.topics };
        if (diff) {
          nextPendingTopics[topicId] = { ...data, updatedAt: new Date().toISOString() };
        } else {
          delete nextPendingTopics[topicId];
        }
        const nextPendingEdits = {
          ...currentSaved.pendingEdits,
          topics: nextPendingTopics,
        };
        if (topicId === 'career') {
          const actList = workingActivitiesRef.current;
          if (!areActivitiesEqual(actList, currentSaved.activeProfile.activities)) {
            nextPendingEdits.activities = actList.map((a) => ({ ...a }));
          } else {
            delete nextPendingEdits.activities;
          }
        }
        if (topicId === 'routines') {
          const shiftList = workingShiftsRef.current;
          if (!areShiftsEqual(shiftList, currentSaved.activeProfile.shifts)) {
            nextPendingEdits.shifts = shiftList.map((s) => ({ ...s }));
          } else {
            delete nextPendingEdits.shifts;
          }
        }
        const nextState: PersistedAppState = {
          ...currentSaved,
          pendingEdits: nextPendingEdits,
          updatedAt: new Date().toISOString(),
        };
        const res = commitState(nextState);
        if (res.ok) {
          setTopicSaveError(null);
          return { ok: true as const };
        }
        setTopicSaveError(res.error);
        return { ok: false as const, error: res.error };
      }

      // Creation mode -> merge into draft.topics + activities + shifts
      const baseDraft = currentSaved.draft
        ? { ...currentSaved.draft }
        : { ...workingDraftRef.current };
      const nextTopics = { ...(baseDraft.topics ?? {}) };
      if (isBlankTopicData(data)) {
        delete nextTopics[topicId];
      } else {
        nextTopics[topicId] = { ...data, updatedAt: new Date().toISOString() };
      }
      const nextActivities = workingActivitiesRef.current.map((a) => ({ ...a }));
      const nextShifts = workingShiftsRef.current.map((s) => ({ ...s }));
      const mergedDraft: CharacterDraft = {
        ...baseDraft,
        topics: nextTopics,
        activities: nextActivities,
        shifts: nextShifts,
        lastTopic: updateLastTopic ? topicId : baseDraft.lastTopic,
        updatedAt: new Date().toISOString(),
      };
      const finalDraft = isBlankDraft(mergedDraft) ? null : mergedDraft;
      const nextState: PersistedAppState = {
        ...currentSaved,
        draft: finalDraft,
        updatedAt: new Date().toISOString(),
      };
      const res = commitState(nextState);
      if (res.ok) {
        setTopicSaveError(null);
        setWorkingDraft((prev) => {
          const synced = {
            ...prev,
            topics: nextTopics,
            activities: nextActivities,
            shifts: nextShifts,
          };
          workingDraftRef.current = synced;
          return synced;
        });
        return { ok: true as const };
      }
      setTopicSaveError(res.error);
      return { ok: false as const, error: res.error };
    },
    [commitState]
  );

  // Persist activities / shifts directly (shared by Career & Routines)
  const persistScheduleListsNow = useCallback(
    (nextActivities: CareerActivity[], nextShifts: RoutineShift[]) => {
      const currentSaved = savedStateRef.current;
      if (currentSaved.activeProfile) {
        const nextPendingEdits = { ...currentSaved.pendingEdits };
        if (!areActivitiesEqual(nextActivities, currentSaved.activeProfile.activities)) {
          nextPendingEdits.activities = nextActivities.map((a) => ({ ...a }));
        } else {
          delete nextPendingEdits.activities;
        }
        if (!areShiftsEqual(nextShifts, currentSaved.activeProfile.shifts)) {
          nextPendingEdits.shifts = nextShifts.map((s) => ({ ...s }));
        } else {
          delete nextPendingEdits.shifts;
        }
        const res = commitState({
          ...currentSaved,
          pendingEdits: nextPendingEdits,
          updatedAt: new Date().toISOString(),
        });
        if (!res.ok) setTopicSaveError(res.error);
        else setTopicSaveError(null);
        return res;
      }

      const baseDraft = currentSaved.draft
        ? { ...currentSaved.draft }
        : { ...workingDraftRef.current };
      const mergedDraft: CharacterDraft = {
        ...baseDraft,
        activities: nextActivities.map((a) => ({ ...a })),
        shifts: nextShifts.map((s) => ({ ...s })),
        lastTopic: activeTopicIdRef.current,
        updatedAt: new Date().toISOString(),
      };
      const res = commitState({
        ...currentSaved,
        draft: isBlankDraft(mergedDraft) ? null : mergedDraft,
        updatedAt: new Date().toISOString(),
      });
      if (res.ok) {
        setTopicSaveError(null);
        setWorkingDraft((prev) => {
          const synced = {
            ...prev,
            activities: nextActivities.map((a) => ({ ...a })),
            shifts: nextShifts.map((s) => ({ ...s })),
          };
          workingDraftRef.current = synced;
          return synced;
        });
      } else {
        setTopicSaveError(res.error);
      }
      return res;
    },
    [commitState]
  );

  const scheduleTopicSave = useCallback(
    (topicId: TopicId, data: TopicData) => {
      if (topicSaveTimerRef.current !== null) {
        window.clearTimeout(topicSaveTimerRef.current);
      }
      topicSaveTimerRef.current = window.setTimeout(() => {
        topicSaveTimerRef.current = null;
        persistTopicNow(topicId, data);
      }, 360);
    },
    [persistTopicNow]
  );

  const persistUnsentNow = useCallback(
    (message: string) => {
      if (chatSaveTimerRef.current !== null) {
        window.clearTimeout(chatSaveTimerRef.current);
        chatSaveTimerRef.current = null;
      }
      const nextState: PersistedAppState = {
        ...savedStateRef.current,
        unsentMessage: message,
        updatedAt: new Date().toISOString(),
      };
      const res = commitState(nextState);
      if (res.ok) {
        setChatSaveError(null);
        return true;
      }
      setChatSaveError(res.error);
      return false;
    },
    [commitState]
  );

  // Open Character (creation or active-edit)
  const openCharacterEditor = useCallback(
    (caller: ScreenId, options?: { focusNameError?: string; returnTopic?: TopicId | null }) => {
      const currentSaved = savedStateRef.current;
      let nextDraft: CharacterDraft;
      if (currentSaved.activeProfile) {
        nextDraft = currentSaved.pendingEdits.character
          ? pendingCharToDraftView(currentSaved.pendingEdits.character)
          : pendingCharToDraftView(
              buildPendingCharacterFromProfile(currentSaved.activeProfile)
            );
      } else {
        nextDraft = currentSaved.draft
          ? { ...currentSaved.draft }
          : { ...workingDraftRef.current };
      }
      setWorkingDraft(nextDraft);
      workingDraftRef.current = nextDraft;
      setLastValidBio(getBioLimitStatus(nextDraft.bio).isOverLimit ? '' : nextDraft.bio);
      setSaveError(null);
      setBioError(null);
      setNameError(options?.focusNameError ?? null);
      setCharacterCaller(caller);
      setMissingNameReturnTopic(options?.returnTopic ?? null);
      navigateScreen('character', 'push');
      if (options?.focusNameError) {
        setFocusRequest((prev) => ({
          field: 'name',
          nonce: (prev?.nonce ?? 0) + 1,
        }));
      } else {
        setFocusRequest(null);
      }
    },
    [navigateScreen]
  );

  // Open any of the 11 non-Character topics
  const openTopicEditor = useCallback(
    (
      topicId: TopicId,
      mode: 'creation-guided' | 'creation-direct' | 'active-edit',
      caller: ScreenId,
      options?: { focusActivityId?: string | null; focusShiftId?: string | null }
    ) => {
      const currentSaved = savedStateRef.current;
      let initialData: TopicData;
      if (mode === 'active-edit' && currentSaved.activeProfile) {
        const pending = currentSaved.pendingEdits.topics[topicId];
        const saved = currentSaved.activeProfile.topics[topicId];
        initialData = pending
          ? { ...pending }
          : saved
            ? { ...saved }
            : createEmptyTopicData();
        const actSource =
          currentSaved.pendingEdits.activities ??
          currentSaved.activeProfile.activities ??
          [];
        const shiftSource =
          currentSaved.pendingEdits.shifts ??
          currentSaved.activeProfile.shifts ??
          [];
        setWorkingActivities(actSource.map((a) => ({ ...a })));
        workingActivitiesRef.current = actSource.map((a) => ({ ...a }));
        setWorkingShifts(shiftSource.map((s) => ({ ...s })));
        workingShiftsRef.current = shiftSource.map((s) => ({ ...s }));
      } else {
        const draftEntry =
          currentSaved.draft?.topics?.[topicId] ??
          workingDraftRef.current.topics?.[topicId];
        initialData = draftEntry ? { ...draftEntry } : createEmptyTopicData();
        const actSource =
          currentSaved.draft?.activities ?? workingActivitiesRef.current ?? [];
        const shiftSource =
          currentSaved.draft?.shifts ?? workingShiftsRef.current ?? [];
        setWorkingActivities(actSource.map((a) => ({ ...a })));
        workingActivitiesRef.current = actSource.map((a) => ({ ...a }));
        setWorkingShifts(shiftSource.map((s) => ({ ...s })));
        workingShiftsRef.current = shiftSource.map((s) => ({ ...s }));
      }

      setActiveTopicId(topicId);
      activeTopicIdRef.current = topicId;
      setTopicMode(mode);
      topicModeRef.current = mode;
      setTopicCaller(caller);
      topicCallerRef.current = caller;
      setFocusActivityId(options?.focusActivityId ?? null);
      setFocusShiftId(options?.focusShiftId ?? null);
      setWorkingTopic(initialData);
      workingTopicRef.current = initialData;
      setLastValidTopicValues({
        primary: initialData.primary,
        d1: initialData.d1,
        d2: initialData.d2,
        d3: initialData.d3,
      });
      setTopicSaveError(null);
      setTopicLimitError(null);

      // Update lastTopic on existing creation draft so relaunch resumes cleanly
      if (mode !== 'active-edit' && currentSaved.draft && !isBlankDraft(currentSaved.draft)) {
        const updatedDraft: CharacterDraft = {
          ...currentSaved.draft,
          lastTopic: topicId,
        };
        commitState({
          ...currentSaved,
          draft: updatedDraft,
          updatedAt: new Date().toISOString(),
        });
      }

      navigateScreen('topic', 'push');
    },
    [commitState, navigateScreen]
  );

  const openEditDetails = useCallback(
    (caller: ScreenId, focus: 'guided' | 'optional' = 'guided') => {
      setEditDetailsCaller(caller);
      setEditDetailsFocus(focus);
      navigateScreen('edit-details', 'push');
    },
    [navigateScreen]
  );

  const openConnectKeys = useCallback(
    (caller: ScreenId, initialRole: ProviderRole | null = null) => {
      setConnectKeysCaller(caller);
      setConnectKeysInitialRole(initialRole);
      setKeysSaveError(null);
      navigateScreen('connect-keys', 'push');
    },
    [navigateScreen]
  );

  // Back from Character (handles missing-name detour, active edit, and creation mode)
  const handleRequestBackFromCharacter = useCallback(() => {
    if (draftSaveTimerRef.current !== null) {
      window.clearTimeout(draftSaveTimerRef.current);
      draftSaveTimerRef.current = null;
      const res = persistCharacterNow(workingDraftRef.current);
      if (!res.ok) {
        setCharacterSheet('unsaved-leave');
        return;
      }
    }
    if (getBioLimitStatus(workingDraftRef.current.bio).isOverLimit) {
      setBioError(
        'Your Bio is over the 2,000-word limit. Shorten, copy, or undo before leaving if you want to save it.'
      );
      setCharacterSheet('unsaved-leave');
      return;
    }
    if (saveError) {
      setCharacterSheet('unsaved-leave');
      return;
    }

    setNameError(null);
    setBioError(null);

    if (missingNameReturnTopic) {
      const returnTopic = missingNameReturnTopic;
      setMissingNameReturnTopic(null);
      openTopicEditor(
        returnTopic,
        TOPIC_DEFINITIONS[returnTopic].group === 'optional'
          ? 'creation-direct'
          : 'creation-guided',
        'edit-details'
      );
      return;
    }

    if (savedStateRef.current.activeProfile) {
      navigateScreen(
        characterCaller === 'companion-page' ? 'companion-page' : 'edit-details',
        'replace'
      );
      return;
    }

    navigateScreen(
      characterCaller === 'edit-details' ? 'edit-details' : 'first-visit',
      'replace'
    );
  }, [
    characterCaller,
    missingNameReturnTopic,
    navigateScreen,
    openTopicEditor,
    persistCharacterNow,
    saveError,
  ]);

  const handleBackConfirmed = useCallback(() => {
    if (draftSaveTimerRef.current !== null) {
      window.clearTimeout(draftSaveTimerRef.current);
      draftSaveTimerRef.current = null;
    }
    const lastSaved = savedStateRef.current;
    if (lastSaved.activeProfile) {
      const fallback = lastSaved.pendingEdits.character
        ? pendingCharToDraftView(lastSaved.pendingEdits.character)
        : pendingCharToDraftView(
            buildPendingCharacterFromProfile(lastSaved.activeProfile)
          );
      setWorkingDraft(fallback);
      setLastValidBio(fallback.bio);
      setSaveError(null);
      setNameError(null);
      setBioError(null);
      setCharacterSheet('none');
      navigateScreen(
        characterCaller === 'companion-page' ? 'companion-page' : 'edit-details',
        'replace'
      );
      return;
    }
    const lastSavedDraft = lastSaved.draft;
    setWorkingDraft(lastSavedDraft ? { ...lastSavedDraft } : createEmptyDraft());
    setLastValidBio(
      lastSavedDraft && !getBioLimitStatus(lastSavedDraft.bio).isOverLimit
        ? lastSavedDraft.bio
        : ''
    );
    setSaveError(null);
    setNameError(null);
    setBioError(null);
    setCharacterSheet('none');
    navigateScreen('first-visit', 'replace');
  }, [characterCaller, navigateScreen]);

  // Back from TopicEditor (keeps private draft alive after activation!)
  const handleBackFromTopic = useCallback(() => {
    if (topicSaveTimerRef.current !== null) {
      window.clearTimeout(topicSaveTimerRef.current);
      topicSaveTimerRef.current = null;
      persistTopicNow(activeTopicIdRef.current, workingTopicRef.current);
    }
    const mode = topicModeRef.current;
    const topicId = activeTopicIdRef.current;
    const caller = topicCallerRef.current;

    // Restart-safe navStack pop for direct side trips (e.g. Friends -> Life Story -> Relationship)
    const saved = savedStateRef.current;
    if (
      (saved.navStack?.length ?? 0) > 0 &&
      (mode === 'creation-direct' || caller === 'topic')
    ) {
      const { popped, nextStack } = popNavFrame(saved.navStack);
      if (popped) {
        const updatedDraft =
          saved.draft && popped.screen === 'topic' && popped.topicId && popped.topicId !== 'character'
            ? {
                ...saved.draft,
                lastTopic: popped.topicId,
                lastFocusId: popped.focusId ?? null,
                topics: popped.openDetail
                  ? {
                      ...(saved.draft.topics ?? {}),
                      [popped.topicId]: {
                        ...(saved.draft.topics?.[popped.topicId] ?? createEmptyTopicData()),
                        openDetail: popped.openDetail,
                      },
                    }
                  : saved.draft.topics,
              }
            : saved.draft;
        commitState({
          ...saved,
          draft: updatedDraft,
          navStack: nextStack,
          updatedAt: new Date().toISOString(),
        });
        if (popped.screen === 'topic' && popped.topicId && popped.topicId !== 'character') {
          openTopicEditor(
            popped.topicId,
            popped.routeMode ?? (saved.activeProfile ? 'active-edit' : 'creation-direct'),
            nextStack.length > 0 ? 'topic' : saved.activeProfile ? 'edit-details' : 'character',
            { focusShiftId: popped.topicId === 'routines' ? popped.focusId ?? null : null }
          );
          setFocusEntityId(popped.focusId ?? null);
          if (popped.openDetail) {
            setWorkingTopic((prev) => {
              const synced = { ...prev, openDetail: popped.openDetail ?? null };
              workingTopicRef.current = synced;
              return synced;
            });
          }
          return;
        }
        if (popped.screen === 'character') {
          openCharacterEditor('first-visit');
          return;
        }
        if (popped.screen === 'edit-details') {
          openEditDetails(saved.activeProfile ? 'companion-page' : 'character', 'optional');
          return;
        }
      }
    }

    // Returning from Routines opened via Career -> Hours or Today
    if (topicId === 'routines' && caller === 'today') {
      navigateScreen('today', 'replace');
      return;
    }
    if (topicId === 'routines' && caller === 'topic') {
      openTopicEditor(
        'career',
        mode === 'active-edit' ? 'active-edit' : 'creation-direct',
        savedStateRef.current.activeProfile ? 'edit-details' : 'character',
        { focusActivityId: careerReturnActivityId }
      );
      return;
    }

    if (mode === 'active-edit') {
      navigateScreen(
        caller === 'companion-page' ? 'companion-page' : 'edit-details',
        'replace'
      );
      return;
    }

    if (mode === 'creation-direct') {
      openEditDetails(
        'character',
        TOPIC_DEFINITIONS[topicId].group === 'optional' ? 'optional' : 'guided'
      );
      return;
    }

    // Guided back retraces guided order
    const prev = getPreviousGuidedTopic(topicId);
    if (prev === 'character' || prev === 'first-visit') {
      openCharacterEditor('first-visit');
    } else {
      openTopicEditor(prev, 'creation-guided', 'character');
    }
  }, [
    careerReturnActivityId,
    commitState,
    navigateScreen,
    openCharacterEditor,
    openEditDetails,
    openTopicEditor,
    persistTopicNow,
  ]);

  // Hardware/browser Back listener
  useEffect(() => {
    const onPopState = () => {
      if (ignoreNextPopRef.current) {
        ignoreNextPopRef.current = false;
        return;
      }
      const sheets = sheetStateRef.current;
      if (sheets.prototypeOpen) {
        hasSheetHistoryRef.current = false;
        setPrototypeOpen(false);
        return;
      }
      if (sheets.helperSheetOpen) {
        hasSheetHistoryRef.current = false;
        setHelperSheetOpen(false);
        return;
      }
      if (sheets.searchOpen) {
        hasSheetHistoryRef.current = false;
        setSearchOpen(false);
        return;
      }
      if (sheets.addDetailOpen) {
        hasSheetHistoryRef.current = false;
        setAddDetailOpen(false);
        return;
      }
      if (sheets.firstVisitSheet !== 'none') {
        hasSheetHistoryRef.current = false;
        setFirstVisitSheet('none');
        return;
      }
      if (sheets.characterSheet !== 'none') {
        hasSheetHistoryRef.current = false;
        setCharacterSheet('none');
        return;
      }

      const cur = screenRef.current;
      if (cur === 'character') {
        handleRequestBackFromCharacter();
      } else if (cur === 'topic') {
        handleBackFromTopic();
      } else if (cur === 'edit-details') {
        if (savedStateRef.current.activeProfile) {
          navigateScreen('companion-page', 'replace');
        } else {
          navigateScreen(editDetailsCaller === 'first-visit' ? 'first-visit' : 'character', 'replace');
        }
      } else if (cur === 'today') {
        navigateScreen('companion-page', 'replace');
      } else if (cur === 'companion-page' || cur === 'settings') {
        navigateScreen('chat', 'replace');
      } else if (cur === 'connect-keys') {
        navigateScreen(connectKeysCaller, 'replace');
      } else if (cur === 'chat') {
        // Back from Chat must NEVER replay creation
        window.history.replaceState({ screen: 'chat' } satisfies HistoryPayload, '');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [
    connectKeysCaller,
    editDetailsCaller,
    handleBackFromTopic,
    handleRequestBackFromCharacter,
    navigateScreen,
  ]);

  // Character field edits
  const handleUpdateDraftField = useCallback(
    <K extends keyof CharacterDraft>(field: K, value: CharacterDraft[K]) => {
      if (field === 'name' && nameError) setNameError(null);
      if (field === 'bio' && typeof value === 'string') {
        const status = getBioLimitStatus(value);
        if (!status.isOverLimit) {
          setLastValidBio(value);
          if (bioError) setBioError(null);
        }
      }
      setWorkingDraft((prev) => {
        const updated: CharacterDraft = {
          ...prev,
          [field]: value,
          updatedAt: new Date().toISOString(),
        };
        workingDraftRef.current = updated;
        scheduleCharacterSave(updated);
        return updated;
      });
    },
    [bioError, nameError, scheduleCharacterSave]
  );

  const handleUndoBio = useCallback(() => {
    setBioError(null);
    setWorkingDraft((prev) => {
      const updated: CharacterDraft = {
        ...prev,
        bio: lastValidBio,
        updatedAt: new Date().toISOString(),
      };
      workingDraftRef.current = updated;
      persistCharacterNow(updated);
      return updated;
    });
  }, [lastValidBio, persistCharacterNow]);

  const handleRecordResume = useCallback(
    (patch: Partial<CharacterDraft['resume']>) => {
      setWorkingDraft((prev) => {
        const updated: CharacterDraft = {
          ...prev,
          resume: {
            ...prev.resume,
            ...patch,
          },
        };
        workingDraftRef.current = updated;
        if (savedStateRef.current.activeProfile || !isBlankDraft(updated)) {
          scheduleCharacterSave(updated);
        }
        return updated;
      });
    },
    [scheduleCharacterSave]
  );

  // Save Character post-activation edit into activeProfile
  const handleSaveActiveCharacter = useCallback(() => {
    if (draftSaveTimerRef.current !== null) {
      window.clearTimeout(draftSaveTimerRef.current);
      draftSaveTimerRef.current = null;
    }
    const current = workingDraftRef.current;
    const validation = validateActivation(current);
    if (!validation.ok) {
      if (validation.field === 'name') {
        setNameError(validation.message);
        setFocusRequest((prev) => ({ field: 'name', nonce: (prev?.nonce ?? 0) + 1 }));
      } else {
        setBioError(validation.message);
        setFocusRequest((prev) => ({ field: 'bio', nonce: (prev?.nonce ?? 0) + 1 }));
      }
      return;
    }
    const saved = savedStateRef.current;
    if (!saved.activeProfile) return;
    const nextState: PersistedAppState = {
      ...saved,
      activeProfile: {
        ...saved.activeProfile,
        name: current.name.trim(),
        bio: current.bio,
        pictureId: current.pictureId,
        age: current.age.trim(),
        gender: current.gender.trim(),
        pronouns: current.pronouns.trim(),
        appearance: current.appearance.trim(),
      },
      pendingEdits: {
        ...saved.pendingEdits,
        character: undefined,
      },
      updatedAt: new Date().toISOString(),
    };
    const res = commitState(nextState);
    if (!res.ok) {
      setSaveError(res.error);
      return;
    }
    setSaveError(null);
    setNameError(null);
    setBioError(null);
    navigateScreen(
      characterCaller === 'companion-page' ? 'companion-page' : 'edit-details',
      'replace'
    );
  }, [characterCaller, commitState, navigateScreen]);

  const handleCancelActiveCharacter = useCallback(() => {
    if (draftSaveTimerRef.current !== null) {
      window.clearTimeout(draftSaveTimerRef.current);
      draftSaveTimerRef.current = null;
    }
    const saved = savedStateRef.current;
    const nextState: PersistedAppState = {
      ...saved,
      pendingEdits: {
        ...saved.pendingEdits,
        character: undefined,
      },
      updatedAt: new Date().toISOString(),
    };
    commitState(nextState);
    setSaveError(null);
    setNameError(null);
    setBioError(null);
    navigateScreen(
      characterCaller === 'companion-page' ? 'companion-page' : 'edit-details',
      'replace'
    );
  }, [characterCaller, commitState, navigateScreen]);

  // Topic field edits
  const handleChangeTopicField = useCallback(
    (field: 'primary' | 'd1' | 'd2' | 'd3', value: string) => {
      const topicId = activeTopicIdRef.current;
      const def = TOPIC_DEFINITIONS[topicId];
      const maxWords =
        field === 'primary'
          ? def.primaryMaxWords
          : def.details.find((d) => d.key === field)?.maxWords;

      if (!maxWords || !getWordLimitStatus(value, maxWords).isOverLimit) {
        setLastValidTopicValues((prev) => ({ ...prev, [field]: value }));
        setTopicLimitError(null);
      }

      setWorkingTopic((prev) => {
        const updated: TopicData = {
          ...prev,
          [field]: value,
          updatedAt: new Date().toISOString(),
        };
        workingTopicRef.current = updated;
        scheduleTopicSave(topicId, updated);
        return updated;
      });
    },
    [scheduleTopicSave]
  );

  const handleUndoTopicField = useCallback(
    (field: 'primary' | 'd1' | 'd2' | 'd3') => {
      const topicId = activeTopicIdRef.current;
      const restoreVal = lastValidTopicValues[field];
      setTopicLimitError(null);
      setWorkingTopic((prev) => {
        const updated: TopicData = {
          ...prev,
          [field]: restoreVal,
          updatedAt: new Date().toISOString(),
        };
        workingTopicRef.current = updated;
        persistTopicNow(topicId, updated);
        return updated;
      });
    },
    [lastValidTopicValues, persistTopicNow]
  );

  const handleToggleTopicDetail = useCallback(
    (key: 'd1' | 'd2' | 'd3') => {
      const topicId = activeTopicIdRef.current;
      setWorkingTopic((prev) => {
        const updated: TopicData = {
          ...prev,
          openDetail: prev.openDetail === key ? null : key,
        };
        workingTopicRef.current = updated;
        if (savedStateRef.current.activeProfile || !isBlankTopicData(updated)) {
          scheduleTopicSave(topicId, updated);
        }
        return updated;
      });
    },
    [scheduleTopicSave]
  );

  // Activity & shift handlers (shared across Career -> Hours, Routines, and Today)
  const handleAddActivity = useCallback(() => {
    const newId = `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const nextActivities = [...workingActivitiesRef.current, createEmptyActivity(newId)];
    workingActivitiesRef.current = nextActivities;
    setWorkingActivities(nextActivities);
    persistScheduleListsNow(nextActivities, workingShiftsRef.current);
    return newId;
  }, [persistScheduleListsNow]);

  const handleUpdateActivity = useCallback(
    (
      id: string,
      patch: Partial<Pick<CareerActivity, 'title' | 'whatItsLike' | 'whatNext'>>
    ) => {
      const nowIso = new Date().toISOString();
      const nextActivities = workingActivitiesRef.current.map((a) =>
        a.id === id ? { ...a, ...patch, updatedAt: nowIso } : a
      );
      workingActivitiesRef.current = nextActivities;
      setWorkingActivities(nextActivities);
      persistScheduleListsNow(nextActivities, workingShiftsRef.current);
    },
    [persistScheduleListsNow]
  );

  const handleRemoveActivity = useCallback(
    (id: string) => {
      const nextActivities = workingActivitiesRef.current.filter((a) => a.id !== id);
      const nextShifts = workingShiftsRef.current.map((s) =>
        s.activityId === id ? { ...s, activityId: null } : s
      );
      workingActivitiesRef.current = nextActivities;
      workingShiftsRef.current = nextShifts;
      setWorkingActivities(nextActivities);
      setWorkingShifts(nextShifts);
      persistScheduleListsNow(nextActivities, nextShifts);
    },
    [persistScheduleListsNow]
  );

  const handleAddShift = useCallback(() => {
    const newId = `shift-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const nextShifts = [...workingShiftsRef.current, createEmptyShift(newId)];
    workingShiftsRef.current = nextShifts;
    setWorkingShifts(nextShifts);
    persistScheduleListsNow(workingActivitiesRef.current, nextShifts);
    return newId;
  }, [persistScheduleListsNow]);

  const handleUpdateShift = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          RoutineShift,
          'activityId' | 'label' | 'dayOfWeek' | 'startTime' | 'endTime' | 'note'
        >
      >
    ) => {
      const nowIso = new Date().toISOString();
      const nextShifts = workingShiftsRef.current.map((s) =>
        s.id === id ? { ...s, ...patch, updatedAt: nowIso } : s
      );
      workingShiftsRef.current = nextShifts;
      setWorkingShifts(nextShifts);
      persistScheduleListsNow(workingActivitiesRef.current, nextShifts);
    },
    [persistScheduleListsNow]
  );

  const handleRemoveShift = useCallback(
    (id: string) => {
      const nextShifts = workingShiftsRef.current.filter((s) => s.id !== id);
      workingShiftsRef.current = nextShifts;
      setWorkingShifts(nextShifts);
      persistScheduleListsNow(workingActivitiesRef.current, nextShifts);
    },
    [persistScheduleListsNow]
  );

  /**
   * Hours on a job opens Routines focused on THAT job's single linked shift.
   * Reuses any existing linked shift so duplicates are never created.
   */
  const handleOpenHoursForActivity = useCallback(
    (activityId: string) => {
      const activity = workingActivitiesRef.current.find((a) => a.id === activityId);
      const existing = workingShiftsRef.current.find((s) => s.activityId === activityId);
      let targetShiftId: string;
      if (existing) {
        targetShiftId = existing.id;
      } else {
        targetShiftId = `shift-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const created = createEmptyShift(targetShiftId, {
          activityId,
          label: activity?.title.trim() || '',
        });
        const nextShifts = [...workingShiftsRef.current, created];
        workingShiftsRef.current = nextShifts;
        setWorkingShifts(nextShifts);
        persistScheduleListsNow(workingActivitiesRef.current, nextShifts);
      }
      setCareerReturnActivityId(activityId);
      const mode = savedStateRef.current.activeProfile ? 'active-edit' : 'creation-direct';
      openTopicEditor('routines', mode, 'topic', { focusShiftId: targetShiftId });
    },
    [openTopicEditor, persistScheduleListsNow]
  );

  const handleSaveActiveTopic = useCallback(() => {
    if (topicSaveTimerRef.current !== null) {
      window.clearTimeout(topicSaveTimerRef.current);
      topicSaveTimerRef.current = null;
    }
    const topicId = activeTopicIdRef.current;
    const caller = topicCallerRef.current;
    const current = workingTopicRef.current;
    const valid = validateTopicData(topicId, current);
    if (!valid.ok) {
      setTopicLimitError(valid.message);
      return;
    }
    const saved = savedStateRef.current;
    if (!saved.activeProfile) return;

    const nextTopics = { ...saved.activeProfile.topics };
    if (isBlankTopicData(current)) {
      delete nextTopics[topicId];
    } else {
      nextTopics[topicId] = { ...current, updatedAt: new Date().toISOString() };
    }
    const nextPendingTopics = { ...saved.pendingEdits.topics };
    delete nextPendingTopics[topicId];

    const nextPendingEdits = {
      ...saved.pendingEdits,
      topics: nextPendingTopics,
    };

    let nextActiveActivities = saved.activeProfile.activities ?? [];
    let nextActiveShifts = saved.activeProfile.shifts ?? [];

    if (topicId === 'career') {
      nextActiveActivities = workingActivitiesRef.current
        .filter((a) => !isBlankActivity(a))
        .map((a) => ({ ...a }));
      delete nextPendingEdits.activities;
    }
    if (topicId === 'routines') {
      nextActiveShifts = workingShiftsRef.current
        .filter((s) => !isBlankShift(s))
        .map((s) => ({ ...s }));
      delete nextPendingEdits.shifts;
    }

    // Commit any Pass 5 shared profile fields edited while active
    const mergedExtras: ProfileSharedExtras = {
      people: saved.pendingEdits.people ?? saved.activeProfile.people ?? [],
      stories: saved.pendingEdits.stories ?? saved.activeProfile.stories ?? [],
      residentPersonIds:
        saved.pendingEdits.residentPersonIds ?? saved.activeProfile.residentPersonIds ?? [],
      height: saved.pendingEdits.height ?? saved.activeProfile.height,
      marks: saved.pendingEdits.marks ?? saved.activeProfile.marks ?? [],
      behaviourTags:
        saved.pendingEdits.behaviourTags ?? saved.activeProfile.behaviourTags ?? [],
      textingPref: saved.pendingEdits.textingPref ?? saved.activeProfile.textingPref,
      familyEntries:
        saved.pendingEdits.familyEntries ?? saved.activeProfile.familyEntries ?? [],
      interestEntries:
        saved.pendingEdits.interestEntries ?? saved.activeProfile.interestEntries ?? [],
      customDetails:
        saved.pendingEdits.customDetails ?? saved.activeProfile.customDetails ?? [],
      meetingStoryId:
        saved.pendingEdits.meetingStoryId ?? saved.activeProfile.meetingStoryId ?? null,
    };
    if (topicId === 'friends' || topicId === 'family') delete nextPendingEdits.people;
    if (topicId === 'life-story') delete nextPendingEdits.stories;
    if (topicId === 'residence') delete nextPendingEdits.residentPersonIds;
    if (topicId === 'physical-features') {
      delete nextPendingEdits.height;
      delete nextPendingEdits.marks;
    }
    if (topicId === 'behaviour') delete nextPendingEdits.behaviourTags;
    if (topicId === 'how-they-text') delete nextPendingEdits.textingPref;
    if (topicId === 'family') delete nextPendingEdits.familyEntries;
    if (topicId === 'interests') delete nextPendingEdits.interestEntries;

    // Preserve earlier Chat messages and unsent composer untouched on every Save
    const nextState: PersistedAppState = {
      ...saved,
      activeProfile: {
        ...saved.activeProfile,
        ...mergedExtras,
        topics: nextTopics,
        activities: nextActiveActivities,
        shifts: nextActiveShifts,
      },
      pendingEdits: nextPendingEdits,
      updatedAt: new Date().toISOString(),
    };
    const res = commitState(nextState);
    if (!res.ok) {
      setTopicSaveError(res.error);
      return;
    }
    if (topicId === 'career') {
      setWorkingActivities(nextActiveActivities);
      workingActivitiesRef.current = nextActiveActivities;
    }
    if (topicId === 'routines') {
      setWorkingShifts(nextActiveShifts);
      workingShiftsRef.current = nextActiveShifts;
    }
    setTopicSaveError(null);
    setTopicLimitError(null);

    if (topicId === 'routines' && caller === 'today') {
      navigateScreen('today', 'replace');
      return;
    }
    if (topicId === 'routines' && caller === 'topic') {
      openTopicEditor('career', 'active-edit', 'edit-details', {
        focusActivityId: careerReturnActivityId,
      });
      return;
    }
    navigateScreen(
      caller === 'companion-page' ? 'companion-page' : 'edit-details',
      'replace'
    );
  }, [careerReturnActivityId, commitState, navigateScreen, openTopicEditor]);

  const handleCancelActiveTopic = useCallback(() => {
    if (topicSaveTimerRef.current !== null) {
      window.clearTimeout(topicSaveTimerRef.current);
      topicSaveTimerRef.current = null;
    }
    const topicId = activeTopicIdRef.current;
    const caller = topicCallerRef.current;
    const saved = savedStateRef.current;
    const nextPendingTopics = { ...saved.pendingEdits.topics };
    delete nextPendingTopics[topicId];
    const nextPendingEdits = {
      ...saved.pendingEdits,
      topics: nextPendingTopics,
    };
    if (topicId === 'career') {
      delete nextPendingEdits.activities;
      const reverted = (saved.activeProfile?.activities ?? []).map((a) => ({ ...a }));
      setWorkingActivities(reverted);
      workingActivitiesRef.current = reverted;
    }
    if (topicId === 'routines') {
      delete nextPendingEdits.shifts;
      const reverted = (saved.activeProfile?.shifts ?? []).map((s) => ({ ...s }));
      setWorkingShifts(reverted);
      workingShiftsRef.current = reverted;
    }
    if (topicId === 'friends' || topicId === 'family') delete nextPendingEdits.people;
    if (topicId === 'life-story') delete nextPendingEdits.stories;
    if (topicId === 'residence') delete nextPendingEdits.residentPersonIds;
    if (topicId === 'physical-features') {
      delete nextPendingEdits.height;
      delete nextPendingEdits.marks;
    }
    if (topicId === 'behaviour') delete nextPendingEdits.behaviourTags;
    if (topicId === 'how-they-text') delete nextPendingEdits.textingPref;
    if (topicId === 'family') delete nextPendingEdits.familyEntries;
    if (topicId === 'interests') delete nextPendingEdits.interestEntries;
    if (topicId === 'relationship') delete nextPendingEdits.meetingStoryId;
    const nextState: PersistedAppState = {
      ...saved,
      pendingEdits: nextPendingEdits,
      updatedAt: new Date().toISOString(),
    };
    commitState(nextState);
    setTopicSaveError(null);
    setTopicLimitError(null);

    if (topicId === 'routines' && caller === 'today') {
      navigateScreen('today', 'replace');
      return;
    }
    if (topicId === 'routines' && caller === 'topic') {
      openTopicEditor('career', 'active-edit', 'edit-details', {
        focusActivityId: careerReturnActivityId,
      });
      return;
    }
    navigateScreen(
      caller === 'companion-page' ? 'companion-page' : 'edit-details',
      'replace'
    );
  }, [careerReturnActivityId, commitState, navigateScreen, openTopicEditor]);

  // Start chatting from ANY creation screen (Character, Topic, Edit details)
  const handleStartChatting = useCallback(
    (source: 'character' | 'topic' | 'edit-details') => {
      if (draftSaveTimerRef.current !== null) {
        window.clearTimeout(draftSaveTimerRef.current);
        draftSaveTimerRef.current = null;
      }
      if (topicSaveTimerRef.current !== null) {
        window.clearTimeout(topicSaveTimerRef.current);
        topicSaveTimerRef.current = null;
      }

      // If coming from a topic editor, flush topic edits first into workingDraft.topics
      const draftBase = savedStateRef.current.draft ?? workingDraftRef.current;
      let combinedDraft: CharacterDraft = {
        ...draftBase,
        name: workingDraftRef.current.name,
        bio: workingDraftRef.current.bio,
        pictureId: workingDraftRef.current.pictureId,
        age: workingDraftRef.current.age,
        gender: workingDraftRef.current.gender,
        pronouns: workingDraftRef.current.pronouns,
        appearance: workingDraftRef.current.appearance,
        resume: workingDraftRef.current.resume,
        topics: {
          ...(savedStateRef.current.draft?.topics ?? {}),
          ...(workingDraftRef.current.topics ?? {}),
        },
        activities: workingActivitiesRef.current.map((a) => ({ ...a })),
        shifts: workingShiftsRef.current.map((s) => ({ ...s })),
      };

      if (source === 'topic') {
        const tid = activeTopicIdRef.current;
        const tData = workingTopicRef.current;
        const tValid = validateTopicData(tid, tData);
        if (!tValid.ok) {
          setTopicLimitError(tValid.message);
          return;
        }
        const nextTopics = { ...(combinedDraft.topics ?? {}) };
        if (isBlankTopicData(tData)) delete nextTopics[tid];
        else nextTopics[tid] = { ...tData };
        combinedDraft = { ...combinedDraft, topics: nextTopics, lastTopic: tid };
        setWorkingDraft(combinedDraft);
        workingDraftRef.current = combinedDraft;
        // Persist topic draft before any missing-name detour so edits are safe!
        if (!isBlankDraft(combinedDraft)) {
          persistTopicNow(tid, tData, true);
        }
      }

      const validation = validateActivation(combinedDraft);
      if (!validation.ok) {
        if (source === 'character') {
          if (validation.field === 'name') {
            setNameError(validation.message);
            setFocusRequest((prev) => ({
              field: 'name',
              nonce: (prev?.nonce ?? 0) + 1,
            }));
          } else {
            setBioError(validation.message);
            setFocusRequest((prev) => ({
              field: 'bio',
              nonce: (prev?.nonce ?? 0) + 1,
            }));
          }
          return;
        }
        // Missing-name detour from Friends / any topic / Edit details -> Character!
        openCharacterEditor(source, {
          focusNameError: validation.message,
          returnTopic: source === 'topic' ? activeTopicIdRef.current : null,
        });
        return;
      }

      const nowIso = new Date().toISOString();
      const profile = buildActiveProfileFromDraft(combinedDraft, nowIso);
      const nextState: PersistedAppState = {
        ...savedStateRef.current,
        draft: null,
        activeProfile: profile,
        pendingEdits: { topics: {} },
        updatedAt: nowIso,
      };
      const res = commitState(nextState);
      if (!res.ok) {
        if (source === 'topic') setTopicSaveError(res.error);
        else setSaveError(res.error);
        return;
      }

      setSaveError(null);
      setTopicSaveError(null);
      setNameError(null);
      setBioError(null);
      setMissingNameReturnTopic(null);
      setWorkingUnsent(nextState.unsentMessage);
      setCharacterSheet('none');
      setConnectionNotice(null);
      // Replace history cleanly so Back from Chat never replays creation
      navigateScreen('chat', 'replace');
    },
    [commitState, navigateScreen, openCharacterEditor, persistTopicNow]
  );

  // Provider assignments (independent roles)
  const handleAssignRole = useCallback(
    (role: ProviderRole, providerId: ProviderId): boolean => {
      const saved = savedStateRef.current;
      const nextState: PersistedAppState = {
        ...saved,
        providerAssignments: {
          ...saved.providerAssignments,
          [role]: providerId,
        },
        updatedAt: new Date().toISOString(),
      };
      const res = commitState(nextState);
      if (!res.ok) {
        setKeysSaveError(res.error);
        return false;
      }
      setKeysSaveError(null);
      if (role === 'chat' && connectKeysCaller === 'chat' && workingUnsentRef.current.trim()) {
        const name = getProviderName(providerId) || providerId;
        setConnectionNotice(
          `Chat connected with ${name} (sample). Your message wasn't sent yet — tap Send when you're ready.`
        );
      }
      return true;
    },
    [commitState, connectKeysCaller]
  );

  const handleClearRole = useCallback(
    (role: ProviderRole): boolean => {
      const saved = savedStateRef.current;
      const nextState: PersistedAppState = {
        ...saved,
        providerAssignments: {
          ...saved.providerAssignments,
          [role]: null,
        },
        updatedAt: new Date().toISOString(),
      };
      const res = commitState(nextState);
      if (!res.ok) {
        setKeysSaveError(res.error);
        return false;
      }
      setKeysSaveError(null);
      return true;
    },
    [commitState]
  );

  // Chat composer & explicit Send
  const handleUpdateUnsent = useCallback(
    (value: string) => {
      setWorkingUnsent(value);
      workingUnsentRef.current = value;
      if (chatSaveTimerRef.current !== null) {
        window.clearTimeout(chatSaveTimerRef.current);
      }
      chatSaveTimerRef.current = window.setTimeout(() => {
        chatSaveTimerRef.current = null;
        persistUnsentNow(value);
      }, 280);
    },
    [persistUnsentNow]
  );

  const handleSendMessage = useCallback(() => {
    const text = workingUnsentRef.current.trim();
    if (!text) return;

    const saved = savedStateRef.current;
    if (!saved.activeProfile) return;

    // Missing Chat role -> preserve unsent message and route straight to Chat role in Connect API keys!
    if (!saved.providerAssignments.chat) {
      persistUnsentNow(workingUnsentRef.current);
      setConnectionNotice(
        'Choose a sample Chat connection to send. Your draft is saved here.'
      );
      openConnectKeys('chat', 'chat');
      return;
    }

    const providerLabel =
      getProviderName(saved.providerAssignments.chat) || saved.providerAssignments.chat;
    const nowIso = new Date().toISOString();
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: workingUnsentRef.current,
      createdAt: nowIso,
    };
    const replyMsg: ChatMessage = {
      id: `c-${Date.now() + 1}`,
      role: 'companion',
      text: buildSampleReply(
        saved.activeProfile,
        providerLabel,
        workingUnsentRef.current
      ),
      createdAt: nowIso,
      simulated: true,
      providerLabel,
    };

    const nextState: PersistedAppState = {
      ...saved,
      messages: [...saved.messages, userMsg, replyMsg],
      unsentMessage: '',
      updatedAt: nowIso,
    };
    const res = commitState(nextState);
    if (!res.ok) {
      setChatSaveError(res.error);
      return;
    }
    setChatSaveError(null);
    setConnectionNotice(null);
    setWorkingUnsent('');
    workingUnsentRef.current = '';
  }, [commitState, openConnectKeys, persistUnsentNow]);

  const handleRetryLoad = useCallback(() => {
    const reloaded = loadAppState();
    if (reloaded.status === 'corrupted') {
      setIsCorrupted(true);
      setCorruptedReason(reloaded.reason);
      return;
    }
    setIsCorrupted(false);
    setCorruptedReason(null);
    savedStateRef.current = reloaded.state;
    setSavedState(reloaded.state);
    setWorkingDraft(
      reloaded.state.draft ? { ...reloaded.state.draft } : createEmptyDraft()
    );
    setWorkingUnsent(reloaded.state.unsentMessage);
    setScreen(getInitialScreen(reloaded.state, false));
  }, []);

  const handleResetToEmpty = useCallback(() => {
    if (draftSaveTimerRef.current !== null) window.clearTimeout(draftSaveTimerRef.current);
    if (topicSaveTimerRef.current !== null) window.clearTimeout(topicSaveTimerRef.current);
    if (chatSaveTimerRef.current !== null) window.clearTimeout(chatSaveTimerRef.current);
    draftSaveTimerRef.current = null;
    topicSaveTimerRef.current = null;
    chatSaveTimerRef.current = null;

    clearAppState();
    const empty = createEmptyState();
    savedStateRef.current = empty;
    setSavedState(empty);
    const blankDraft = createEmptyDraft();
    workingDraftRef.current = blankDraft;
    setWorkingDraft(blankDraft);
    setLastValidBio('');
    const blankTopic = createEmptyTopicData();
    workingTopicRef.current = blankTopic;
    setWorkingTopic(blankTopic);
    workingActivitiesRef.current = [];
    setWorkingActivities([]);
    workingShiftsRef.current = [];
    setWorkingShifts([]);
    setFocusActivityId(null);
    setFocusShiftId(null);
    setCareerReturnActivityId(null);
    setTodayDayIndex(CHAT_CURRENT_DAY_INDEX);
    setLastValidTopicValues({ primary: '', d1: '', d2: '', d3: '' });
    workingUnsentRef.current = '';
    setWorkingUnsent('');
    setIsCorrupted(false);
    setCorruptedReason(null);
    setSaveError(null);
    setTopicSaveError(null);
    setTopicLimitError(null);
    setChatSaveError(null);
    setKeysSaveError(null);
    setNameError(null);
    setBioError(null);
    setConnectionNotice(null);
    setMissingNameReturnTopic(null);
    setFailNextSave(false);
    failNextSaveRef.current = false;
    setHoldNextHelper(false);
    holdNextHelperRef.current = false;
    if (helperTimerRef.current !== null) {
      window.clearTimeout(helperTimerRef.current);
      helperTimerRef.current = null;
    }
    heldHelperQueueRef.current = [];
    setHeldHelperCount(0);
    activeHelperRequestIdRef.current = null;
    cancelledHelperIdsRef.current.clear();
    returnToHelperAfterConnectRef.current = false;
    setHelperComposer({
      scope: 'whole-bio',
      selectionRange: null,
      selectedText: '',
      instructions: '',
    });
    setHighlightedBioSpan(null);
    setBioReturnTarget(null);
    setFocusEntityId(null);
    setFocusDetailId(null);
    setAddDetailOpen(false);
    setAddDetailSeed(null);
    setSearchOpen(false);
    setSearchFilters({
      query: '',
      topicFilter: '',
      tagFilter: '',
      personFilter: '',
      selectedEntryId: null,
    });
    if (keepsakeIdeasTimerRef.current !== null) {
      window.clearTimeout(keepsakeIdeasTimerRef.current);
      keepsakeIdeasTimerRef.current = null;
    }
    keepsakeIdeasReqRef.current = null;
    setKeepsakeIdeasStatus('idle');
    setKeepsakeIdeasHeld(false);
    setHelperSheetOpen(false);
    setHelperSheetMode('request');
    setFirstVisitSheet('none');
    setCharacterSheet('none');
    setPrototypeOpen(false);
    navigateScreen('first-visit', 'replace');
  }, [navigateScreen]);

  // --- Pass 5 Shared profile extras, side trips, Add a detail, Search, Keepsakes ideas ---
  const getLiveExtras = useCallback((): ProfileSharedExtras & {
    bio: string;
    appearance: string;
    topics: Partial<Record<TopicId, TopicData>>;
    activities: CareerActivity[];
    shifts: RoutineShift[];
  } => {
    const saved = savedStateRef.current;
    if (saved.activeProfile) {
      const p = saved.activeProfile;
      const pend = saved.pendingEdits;
      return {
        bio: pend.character?.bio ?? p.bio,
        appearance: pend.character?.appearance ?? p.appearance,
        topics: { ...p.topics, ...pend.topics },
        activities: pend.activities ?? p.activities ?? [],
        shifts: pend.shifts ?? p.shifts ?? [],
        people: pend.people ?? p.people ?? [],
        stories: pend.stories ?? p.stories ?? [],
        residentPersonIds: pend.residentPersonIds ?? p.residentPersonIds ?? [],
        height: pend.height ?? p.height,
        marks: pend.marks ?? p.marks ?? [],
        behaviourTags: pend.behaviourTags ?? p.behaviourTags ?? [],
        textingPref: pend.textingPref ?? p.textingPref ?? createDefaultTextingPreference(),
        familyEntries: pend.familyEntries ?? p.familyEntries ?? [],
        interestEntries: pend.interestEntries ?? p.interestEntries ?? [],
        customDetails: pend.customDetails ?? p.customDetails ?? [],
        meetingStoryId: pend.meetingStoryId ?? p.meetingStoryId ?? null,
      };
    }
    const d = saved.draft ?? workingDraftRef.current;
    return {
      bio: workingDraftRef.current.bio ?? d.bio,
      appearance: workingDraftRef.current.appearance ?? d.appearance,
      topics: d.topics ?? {},
      activities: workingActivitiesRef.current,
      shifts: workingShiftsRef.current,
      people: d.people ?? [],
      stories: d.stories ?? [],
      residentPersonIds: d.residentPersonIds ?? [],
      height: d.height,
      marks: d.marks ?? [],
      behaviourTags: d.behaviourTags ?? [],
      textingPref: d.textingPref ?? createDefaultTextingPreference(),
      familyEntries: d.familyEntries ?? [],
      interestEntries: d.interestEntries ?? [],
      customDetails: d.customDetails ?? [],
      meetingStoryId: d.meetingStoryId ?? null,
    };
  }, []);

  const persistExtrasPatch = useCallback(
    (patch: ProfileSharedExtras & { appearance?: string; lastFocusId?: string | null }) => {
      const saved = savedStateRef.current;
      const nowIso = new Date().toISOString();
      if (saved.activeProfile) {
        const nextPending = { ...saved.pendingEdits };
        if (patch.people !== undefined) nextPending.people = patch.people;
        if (patch.stories !== undefined) nextPending.stories = patch.stories;
        if (patch.residentPersonIds !== undefined) {
          nextPending.residentPersonIds = patch.residentPersonIds;
        }
        if (patch.height !== undefined) nextPending.height = patch.height;
        if (patch.marks !== undefined) nextPending.marks = patch.marks;
        if (patch.behaviourTags !== undefined) nextPending.behaviourTags = patch.behaviourTags;
        if (patch.textingPref !== undefined) nextPending.textingPref = patch.textingPref;
        if (patch.familyEntries !== undefined) nextPending.familyEntries = patch.familyEntries;
        if (patch.interestEntries !== undefined) {
          nextPending.interestEntries = patch.interestEntries;
        }
        if (patch.customDetails !== undefined) nextPending.customDetails = patch.customDetails;
        if (patch.meetingStoryId !== undefined) {
          nextPending.meetingStoryId = patch.meetingStoryId;
        }
        if (patch.appearance !== undefined) {
          nextPending.character = {
            ...(nextPending.character ?? buildPendingCharacterFromProfile(saved.activeProfile)),
            appearance: patch.appearance,
            updatedAt: nowIso,
          };
        }
        commitState({
          ...saved,
          pendingEdits: nextPending,
          updatedAt: nowIso,
        });
        return;
      }

      const baseDraft = saved.draft ?? workingDraftRef.current;
      const nextDraft: CharacterDraft = {
        ...baseDraft,
        ...(patch.appearance !== undefined ? { appearance: patch.appearance } : {}),
        ...(patch.people !== undefined ? { people: patch.people } : {}),
        ...(patch.stories !== undefined ? { stories: patch.stories } : {}),
        ...(patch.residentPersonIds !== undefined
          ? { residentPersonIds: patch.residentPersonIds }
          : {}),
        ...(patch.height !== undefined ? { height: patch.height } : {}),
        ...(patch.marks !== undefined ? { marks: patch.marks } : {}),
        ...(patch.behaviourTags !== undefined ? { behaviourTags: patch.behaviourTags } : {}),
        ...(patch.textingPref !== undefined ? { textingPref: patch.textingPref } : {}),
        ...(patch.familyEntries !== undefined ? { familyEntries: patch.familyEntries } : {}),
        ...(patch.interestEntries !== undefined
          ? { interestEntries: patch.interestEntries }
          : {}),
        ...(patch.customDetails !== undefined ? { customDetails: patch.customDetails } : {}),
        ...(patch.meetingStoryId !== undefined ? { meetingStoryId: patch.meetingStoryId } : {}),
        ...(patch.lastFocusId !== undefined ? { lastFocusId: patch.lastFocusId } : {}),
        updatedAt: nowIso,
      };
      workingDraftRef.current = nextDraft;
      setWorkingDraft(nextDraft);
      commitState({
        ...saved,
        draft: isBlankDraft(nextDraft) ? null : nextDraft,
        updatedAt: nowIso,
      });
    },
    [commitState]
  );

  const pushSideTripToTopic = useCallback(
    (
      targetTopicId: TopicId,
      options?: { focusId?: string | null; callerOpenDetail?: 'd1' | 'd2' | 'd3' | null }
    ) => {
      // Flush current topic text so Back always restores exact wording & disclosure
      if (screenRef.current === 'topic') {
        if (topicSaveTimerRef.current !== null) {
          window.clearTimeout(topicSaveTimerRef.current);
          topicSaveTimerRef.current = null;
        }
        if (!isBlankTopicData(workingTopicRef.current)) {
          persistTopicNow(activeTopicIdRef.current, workingTopicRef.current, false);
        }
      }

      const saved = savedStateRef.current;
      const frame: NavStackFrame =
        screenRef.current === 'topic'
          ? {
              screen: 'topic',
              topicId: activeTopicIdRef.current,
              routeMode: topicModeRef.current,
              focusId: focusEntityId,
              openDetail: options?.callerOpenDetail ?? workingTopicRef.current.openDetail,
            }
          : {
              screen: screenRef.current,
            };

      const nextStack = pushNavFrame(saved.navStack, frame);
      const nowIso = new Date().toISOString();
      const updatedDraft = saved.draft
        ? {
            ...saved.draft,
            lastTopic: targetTopicId,
            lastFocusId: options?.focusId ?? null,
          }
        : saved.draft;
      commitState({
        ...saved,
        draft: updatedDraft,
        navStack: nextStack,
        updatedAt: nowIso,
      });

      setFocusEntityId(options?.focusId ?? null);
      openTopicEditor(
        targetTopicId,
        saved.activeProfile ? 'active-edit' : 'creation-direct',
        'topic'
      );
    },
    [commitState, focusEntityId, openTopicEditor, persistTopicNow]
  );

  const handleOpenMeetingInLifeStory = useCallback(() => {
    const extras = getLiveExtras();
    const stories = [...(extras.stories ?? [])];
    let targetStoryId = extras.meetingStoryId ?? null;
    if (!targetStoryId || !stories.some((s) => s.id === targetStoryId)) {
      targetStoryId = `story-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const meetingText = workingTopicRef.current.d1.trim();
      stories.push({
        ...createEmptyStory(targetStoryId, 'How we met'),
        account: meetingText,
      });
      persistExtrasPatch({ stories, meetingStoryId: targetStoryId });
    }
    pushSideTripToTopic('life-story', {
      focusId: targetStoryId,
      callerOpenDetail: 'd1',
    });
  }, [getLiveExtras, persistExtrasPatch, pushSideTripToTopic]);

  const handleCreateAndLinkPersonInStory = useCallback(
    (storyId: string, name: string) => {
      const extras = getLiveExtras();
      const people = [...(extras.people ?? [])];
      const existing = people.find(
        (p) => p.name.trim().toLowerCase() === name.trim().toLowerCase()
      );
      let personId: string;
      if (existing) {
        personId = existing.id;
      } else {
        personId = `person-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        people.push(createEmptyPerson(personId, name.trim(), { isFriend: true }));
      }
      const stories = (extras.stories ?? []).map((s) =>
        s.id === storyId && !s.personIds.includes(personId)
          ? { ...s, personIds: [...s.personIds, personId], updatedAt: new Date().toISOString() }
          : s
      );
      persistExtrasPatch({ people, stories });
    },
    [getLiveExtras, persistExtrasPatch]
  );

  const handleCreateAndLinkResident = useCallback(
    (name: string) => {
      const extras = getLiveExtras();
      const people = [...(extras.people ?? [])];
      const existing = people.find(
        (p) => p.name.trim().toLowerCase() === name.trim().toLowerCase()
      );
      let personId: string;
      if (existing) {
        personId = existing.id;
      } else {
        personId = `person-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        people.push(createEmptyPerson(personId, name.trim(), { isFriend: true }));
      }
      const residentPersonIds = extras.residentPersonIds ?? [];
      const nextResidents = residentPersonIds.includes(personId)
        ? residentPersonIds
        : [...residentPersonIds, personId];
      persistExtrasPatch({ people, residentPersonIds: nextResidents });
    },
    [getLiveExtras, persistExtrasPatch]
  );

  const handleOpenRoutineForLinkedEntry = useCallback(
    (kind: 'family' | 'interest', entry: LinkedRoutineEntry) => {
      const extras = getLiveExtras();
      const shifts = [...workingShiftsRef.current];
      let targetShiftId = entry.routineShiftId;
      if (!targetShiftId || !shifts.some((s) => s.id === targetShiftId)) {
        targetShiftId = `shift-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        shifts.push(
          createEmptyShift(targetShiftId, {
            label: entry.title.trim() || (kind === 'family' ? 'Family visit' : 'Interest'),
          })
        );
        workingShiftsRef.current = shifts;
        setWorkingShifts(shifts);
        persistScheduleListsNow(workingActivitiesRef.current, shifts);
        if (kind === 'family') {
          const next = (extras.familyEntries ?? []).map((item) =>
            item.id === entry.id ? { ...item, routineShiftId: targetShiftId } : item
          );
          persistExtrasPatch({ familyEntries: next });
        } else {
          const next = (extras.interestEntries ?? []).map((item) =>
            item.id === entry.id ? { ...item, routineShiftId: targetShiftId } : item
          );
          persistExtrasPatch({ interestEntries: next });
        }
      }
      setFocusShiftId(targetShiftId);
      pushSideTripToTopic('routines', { focusId: targetShiftId });
    },
    [getLiveExtras, persistExtrasPatch, persistScheduleListsNow, pushSideTripToTopic]
  );

  const handleSaveNewCustomDetail = useCallback(
    (input: {
      fieldName: string;
      text: string;
      tags: string[];
      linkedPersonIds: string[];
      linkedStoryIds: string[];
      linkedShiftId: string | null;
      sourceQuote: string | null;
      sourceSpan: HelperTextSpan | null;
    }) => {
      const saved = savedStateRef.current;
      const nowIso = new Date().toISOString();
      const newDetail = createEmptyCustomDetail(
        `detail-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        input,
        nowIso
      );
      if (saved.activeProfile) {
        const nextDetails = [...(saved.activeProfile.customDetails ?? []), newDetail];
        commitState({
          ...saved,
          activeProfile: {
            ...saved.activeProfile,
            customDetails: nextDetails,
          },
          pendingEdits: {
            ...saved.pendingEdits,
            customDetails: undefined,
          },
          updatedAt: nowIso,
        });
      } else {
        const extras = getLiveExtras();
        const nextDetails = [...(extras.customDetails ?? []), newDetail];
        persistExtrasPatch({ customDetails: nextDetails });
      }
      setAddDetailOpen(false);
      setAddDetailSeed(null);
      setFocusDetailId(newDetail.id);
    },
    [commitState, getLiveExtras, persistExtrasPatch]
  );

  const handleUpdateCustomDetail = useCallback(
    (detailId: string, patch: Partial<CustomDetail>) => {
      const saved = savedStateRef.current;
      const nowIso = new Date().toISOString();
      if (saved.activeProfile) {
        const nextDetails = (saved.activeProfile.customDetails ?? []).map((d) =>
          d.id === detailId ? { ...d, ...patch, updatedAt: nowIso } : d
        );
        commitState({
          ...saved,
          activeProfile: {
            ...saved.activeProfile,
            customDetails: nextDetails,
          },
          updatedAt: nowIso,
        });
      } else {
        const extras = getLiveExtras();
        const nextDetails = (extras.customDetails ?? []).map((d) =>
          d.id === detailId ? { ...d, ...patch, updatedAt: nowIso } : d
        );
        persistExtrasPatch({ customDetails: nextDetails });
      }
    },
    [commitState, getLiveExtras, persistExtrasPatch]
  );

  const handleRemoveCustomDetail = useCallback(
    (detailId: string) => {
      const saved = savedStateRef.current;
      const nowIso = new Date().toISOString();
      if (saved.activeProfile) {
        const nextDetails = (saved.activeProfile.customDetails ?? []).filter(
          (d) => d.id !== detailId
        );
        commitState({
          ...saved,
          activeProfile: {
            ...saved.activeProfile,
            customDetails: nextDetails,
          },
          updatedAt: nowIso,
        });
      } else {
        const extras = getLiveExtras();
        const nextDetails = (extras.customDetails ?? []).filter((d) => d.id !== detailId);
        persistExtrasPatch({ customDetails: nextDetails });
      }
    },
    [commitState, getLiveExtras, persistExtrasPatch]
  );

  const handleRequestKeepsakeIdeas = useCallback(() => {
    if (keepsakeIdeasTimerRef.current !== null) {
      window.clearTimeout(keepsakeIdeasTimerRef.current);
      keepsakeIdeasTimerRef.current = null;
    }
    const reqId = `ideas-${Date.now()}`;
    keepsakeIdeasReqRef.current = reqId;
    setKeepsakeIdeasStatus('working');

    const deliver = () => {
      if (keepsakeIdeasReqRef.current !== reqId) return;
      keepsakeIdeasReqRef.current = null;
      setKeepsakeIdeasHeld(false);
      setKeepsakeIdeasStatus('ready');
    };

    if (holdNextHelperRef.current) {
      holdNextHelperRef.current = false;
      setHoldNextHelper(false);
      setKeepsakeIdeasHeld(true);
      heldHelperQueueRef.current.push({ requestId: reqId, deliver });
      setHeldHelperCount(heldHelperQueueRef.current.length);
    } else {
      setKeepsakeIdeasHeld(false);
      keepsakeIdeasTimerRef.current = window.setTimeout(() => {
        keepsakeIdeasTimerRef.current = null;
        deliver();
      }, 480);
    }
  }, []);

  const handleCancelKeepsakeIdeas = useCallback(() => {
    keepsakeIdeasReqRef.current = null;
    if (keepsakeIdeasTimerRef.current !== null) {
      window.clearTimeout(keepsakeIdeasTimerRef.current);
      keepsakeIdeasTimerRef.current = null;
    }
    setKeepsakeIdeasHeld(false);
    setKeepsakeIdeasStatus('idle');
  }, []);

  const handleChangeSearchFilters = useCallback(
    (next: SearchReturnState) => {
      setSearchFilters(next);
      commitState({
        ...savedStateRef.current,
        searchReturn: next,
        updatedAt: new Date().toISOString(),
      });
    },
    [commitState]
  );

  const handleOpenSearchResult = useCallback(
    (result: ProfileSearchResult) => {
      const nextFilters: SearchReturnState = {
        ...searchFilters,
        selectedEntryId: result.entryId ?? result.id,
      };
      handleChangeSearchFilters(nextFilters);
      setSearchOpen(false);
      if (result.kind === 'custom-detail') {
        setFocusDetailId(result.entryId ?? null);
        openEditDetails(savedStateRef.current.activeProfile ? 'companion-page' : 'character', 'optional');
      } else if (result.kind === 'bio') {
        if (result.sourceSpan && result.sourceQuote) {
          setHighlightedBioSpan({ span: result.sourceSpan, quote: result.sourceQuote });
          setBioReturnTarget({ kind: 'search' });
        }
        openCharacterEditor(screenRef.current);
      } else if (result.topicId && ALL_TOPIC_IDS.includes(result.topicId as TopicId)) {
        setFocusEntityId(result.entryId ?? null);
        openTopicEditor(
          result.topicId as TopicId,
          savedStateRef.current.activeProfile ? 'active-edit' : 'creation-direct',
          'edit-details',
          {
            focusActivityId: result.kind === 'activity' ? result.entryId ?? null : null,
            focusShiftId: result.kind === 'shift' ? result.entryId ?? null : null,
          }
        );
      }
    },
    [handleChangeSearchFilters, openCharacterEditor, openEditDetails, openTopicEditor, searchFilters]
  );

  const handleSeePassageFromSearch = useCallback(
    (result: ProfileSearchResult) => {
      const extras = getLiveExtras();
      const quote = result.sourceQuote ?? result.snippet;
      const range =
        findExactTextRange(
          extras.bio,
          result.sourceSpan ?? { start: 0, end: 0 },
          quote
        ) ?? { start: 0, end: 0 };
      handleChangeSearchFilters({
        ...searchFilters,
        selectedEntryId: result.entryId ?? result.id,
      });
      setSearchOpen(false);
      setHighlightedBioSpan({ span: range, quote });
      setBioReturnTarget(
        result.kind === 'custom-detail' && result.entryId
          ? { kind: 'detail', detailId: result.entryId, reopenSearch: true }
          : { kind: 'search' }
      );
      if (screenRef.current !== 'character') {
        openCharacterEditor(screenRef.current);
      }
    },
    [getLiveExtras, handleChangeSearchFilters, openCharacterEditor, searchFilters]
  );

  // --- Pass 4 Bio Helper live state helpers & handlers ---
  const getLiveSchedule = useCallback(() => {
    const saved = savedStateRef.current;
    if (saved.activeProfile) {
      return {
        activities: saved.pendingEdits.activities ?? saved.activeProfile.activities ?? [],
        shifts: saved.pendingEdits.shifts ?? saved.activeProfile.shifts ?? [],
      };
    }
    return {
      activities: workingActivitiesRef.current,
      shifts: workingShiftsRef.current,
    };
  }, []);

  const getHelperMemory = useCallback(() => {
    return savedStateRef.current.helperMemory ?? createEmptyHelperMemory();
  }, []);

  const handleOpenHelperOrganise = useCallback(
    (selection: { span: HelperTextSpan | null; text: string }) => {
      const hasSel = Boolean(selection.span && selection.text.trim().length > 0);
      const nextComposer: HelperComposerDraft = {
        scope: hasSel ? 'selection' : 'whole-bio',
        selectionRange: hasSel ? selection.span : null,
        selectedText: hasSel ? selection.text : '',
        instructions: helperComposer.instructions,
      };
      setHelperComposer(nextComposer);
      setHighlightedBioSpan(null);
      setHelperSheetMode('request');
      setHelperSheetOpen(true);
    },
    [helperComposer.instructions]
  );

  const handleOpenHelperFromFloating = useCallback(() => {
    const saved = savedStateRef.current;
    const rev = saved.helperReview;
    if (rev && isHelperReviewReopenable(rev)) {
      // Reconcile pending suggestions against live state when reopening!
      if (rev.status === 'ready') {
        const live = getLiveSchedule();
        const mem = getHelperMemory();
        const reconciled = reconcileSuggestionsWithLiveState(
          rev.items,
          rev.snapshot,
          live.activities,
          live.shifts,
          mem.corrections,
          mem.dismissedFingerprints
        );
        const nextReview: HelperReviewSession = { ...rev, items: reconciled };
        commitState({ ...saved, helperReview: nextReview });
      }
      setHelperSheetMode('review');
      setHelperSheetOpen(true);
      return;
    }
    setHelperSheetMode('request');
    setHelperSheetOpen(true);
  }, [commitState, getHelperMemory, getLiveSchedule]);

  const handleOpenHelperReviewDirect = useCallback(() => {
    const saved = savedStateRef.current;
    const rev = saved.helperReview;
    if (rev && rev.status === 'ready') {
      const live = getLiveSchedule();
      const mem = getHelperMemory();
      const reconciled = reconcileSuggestionsWithLiveState(
        rev.items,
        rev.snapshot,
        live.activities,
        live.shifts,
        mem.corrections,
        mem.dismissedFingerprints
      );
      commitState({ ...saved, helperReview: { ...rev, items: reconciled } });
    }
    setHelperSheetMode('review');
    setHelperSheetOpen(true);
  }, [commitState, getHelperMemory, getLiveSchedule]);

  const handleOpenConnectHelpFromHelper = useCallback(() => {
    const saved = savedStateRef.current;
    // Save current Bio draft before leaving Character so Bio text survives too
    if (!saved.activeProfile && !isBlankDraft(workingDraftRef.current)) {
      persistCharacterNow(workingDraftRef.current);
    }
    const latestSaved = savedStateRef.current;
    const nextMemory = {
      ...(latestSaved.helperMemory ?? createEmptyHelperMemory()),
      composer: { ...helperComposer },
    };
    commitState({ ...latestSaved, helperMemory: nextMemory });
    returnToHelperAfterConnectRef.current = true;
    setHelperSheetOpen(false);
    openConnectKeys('character', 'help');
  }, [commitState, helperComposer, openConnectKeys, persistCharacterNow]);

  const startHelperRequest = useCallback(
    (options?: { forceWholeBio?: boolean }) => {
      const saved = savedStateRef.current;
      const helpProviderId = saved.providerAssignments.help;
      if (!helpProviderId) {
        handleOpenConnectHelpFromHelper();
        return;
      }

      // Cancel any previous in-flight request token before issuing a new one
      if (activeHelperRequestIdRef.current) {
        cancelledHelperIdsRef.current.add(activeHelperRequestIdRef.current);
      }
      if (helperTimerRef.current !== null) {
        window.clearTimeout(helperTimerRef.current);
        helperTimerRef.current = null;
      }

      // Ensure latest Bio draft is flushed before reading offsets
      const currentBio = workingDraftRef.current.bio;
      const useSelection =
        !options?.forceWholeBio &&
        helperComposer.scope === 'selection' &&
        helperComposer.selectionRange !== null &&
        helperComposer.selectedText.trim().length > 0;
      const sourceText = useSelection
        ? helperComposer.selectedText
        : currentBio;
      const selectionRange = useSelection ? helperComposer.selectionRange : null;
      const offsetBase = useSelection && selectionRange ? selectionRange.start : 0;

      const live = getLiveSchedule();
      const snapshot = {
        activities: live.activities.map((a) => ({ ...a })),
        shifts: live.shifts.map((s) => ({ ...s })),
      };
      const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      activeHelperRequestIdRef.current = requestId;

      const workingSession: HelperReviewSession = {
        requestId,
        status: 'working',
        scope: useSelection ? 'selection' : 'whole-bio',
        sourceText,
        selectionRange,
        instructions: helperComposer.instructions,
        providerId: helpProviderId,
        snapshot,
        items: [],
        unsupportedNote: null,
        errorMessage: null,
        focusedItemId: null,
        createdAt: new Date().toISOString(),
      };

      const mem = {
        ...(saved.helperMemory ?? createEmptyHelperMemory()),
        composer: { ...helperComposer },
      };
      commitState({ ...saved, helperReview: workingSession, helperMemory: mem });
      setHelperSheetMode('review');
      setHelperSheetOpen(true);

      const deliver = () => {
        // Silently ignore cancelled or superseded late results!
        if (
          cancelledHelperIdsRef.current.has(requestId) ||
          activeHelperRequestIdRef.current !== requestId
        ) {
          return;
        }
        activeHelperRequestIdRef.current = null;

        const latestSaved = savedStateRef.current;
        const latestLive = getLiveSchedule();
        const latestExtras = getLiveExtras();
        const latestMem = latestSaved.helperMemory ?? createEmptyHelperMemory();

        // Extract against the requested passage, then reconcile against LIVE state
        const extracted = extractBioSuggestions(
          sourceText,
          offsetBase,
          {
            ...snapshot,
            customDetails: latestExtras.customDetails ?? [],
            people: latestExtras.people ?? [],
          },
          latestMem
        );
        const reconciled = reconcileSuggestionsWithLiveState(
          extracted.items,
          snapshot,
          latestLive.activities,
          latestLive.shifts,
          latestMem.corrections,
          latestMem.dismissedFingerprints,
          latestExtras.customDetails ?? []
        );

        const nextStatus = reconciled.length > 0 ? 'ready' : 'unsupported';
        const readySession: HelperReviewSession = {
          ...workingSession,
          status: nextStatus,
          items: reconciled,
          unsupportedNote: extracted.unsupportedNote,
        };
        commitState({ ...latestSaved, helperReview: readySession });
      };

      if (holdNextHelperRef.current) {
        holdNextHelperRef.current = false;
        setHoldNextHelper(false);
        heldHelperQueueRef.current.push({ requestId, deliver });
        setHeldHelperCount(heldHelperQueueRef.current.length);
      } else {
        helperTimerRef.current = window.setTimeout(() => {
          helperTimerRef.current = null;
          deliver();
        }, 420);
      }
    },
    [commitState, getLiveExtras, getLiveSchedule, handleOpenConnectHelpFromHelper, helperComposer]
  );

  const handleReleaseHeldHelper = useCallback(() => {
    const queue = heldHelperQueueRef.current;
    if (queue.length === 0) return;
    const next = queue.shift()!;
    setHeldHelperCount(queue.length);
    next.deliver();
  }, []);

  const handleCancelHelperRequest = useCallback(() => {
    const reqId = activeHelperRequestIdRef.current;
    if (reqId) {
      cancelledHelperIdsRef.current.add(reqId);
      activeHelperRequestIdRef.current = null;
    }
    if (helperTimerRef.current !== null) {
      window.clearTimeout(helperTimerRef.current);
      helperTimerRef.current = null;
    }
    const saved = savedStateRef.current;
    commitState({ ...saved, helperReview: null });
    setHelperSheetMode('request');
  }, [commitState]);

  const handleEditHelperItem = useCallback(
    (
      itemId: string,
      patch: {
        editedTitle?: string;
        editedShift?: HelperSuggestionItem['editedShift'];
        editedKeepsake?: HelperSuggestionItem['editedKeepsake'];
      }
    ) => {
      const saved = savedStateRef.current;
      const rev = saved.helperReview;
      if (!rev) return;
      const nextItems = rev.items.map((item) => {
        if (item.id !== itemId) return item;
        return {
          ...item,
          ...(patch.editedTitle !== undefined ? { editedTitle: patch.editedTitle } : {}),
          ...(patch.editedShift !== undefined
            ? {
                editedShift: patch.editedShift,
                correctedFromDay: item.shiftProposal?.dayOfWeek ?? null,
              }
            : {}),
          ...(patch.editedKeepsake !== undefined
            ? { editedKeepsake: patch.editedKeepsake }
            : {}),
        };
      });
      commitState({ ...saved, helperReview: { ...rev, items: nextItems } });
    },
    [commitState]
  );

  const applyIdsFromReview = useCallback(
    (ids: string[]) => {
      const saved = savedStateRef.current;
      const rev = saved.helperReview;
      if (!rev || ids.length === 0) return;

      const live = getLiveSchedule();
      const extras = getLiveExtras();
      const mem = saved.helperMemory ?? createEmptyHelperMemory();
      const res = applyAcceptedSuggestions(
        rev.items,
        ids,
        rev.snapshot,
        live.activities,
        live.shifts,
        mem.corrections,
        mem.dismissedFingerprints,
        new Date().toISOString(),
        extras.customDetails ?? [],
        extras.people ?? []
      );

      workingActivitiesRef.current = res.nextActivities;
      setWorkingActivities(res.nextActivities);
      workingShiftsRef.current = res.nextShifts;
      setWorkingShifts(res.nextShifts);

      const nextReview: HelperReviewSession = {
        ...rev,
        items: res.updatedItems,
      };
      const nextMemory = {
        ...mem,
        corrections: res.nextCorrections,
      };

      if (saved.activeProfile) {
        const nextPendingEdits = { ...saved.pendingEdits };
        delete nextPendingEdits.activities;
        delete nextPendingEdits.shifts;
        commitState({
          ...saved,
          activeProfile: {
            ...saved.activeProfile,
            activities: res.nextActivities,
            shifts: res.nextShifts,
            customDetails: res.nextCustomDetails,
            people: res.nextPeople,
          },
          pendingEdits: nextPendingEdits,
          helperReview: nextReview,
          helperMemory: nextMemory,
        });
      } else {
        const baseDraft = saved.draft ?? workingDraftRef.current;
        const mergedDraft: CharacterDraft = {
          ...baseDraft,
          activities: res.nextActivities,
          shifts: res.nextShifts,
          customDetails: res.nextCustomDetails,
          people: res.nextPeople,
          updatedAt: new Date().toISOString(),
        };
        workingDraftRef.current = mergedDraft;
        setWorkingDraft(mergedDraft);
        commitState({
          ...saved,
          draft: isBlankDraft(mergedDraft) ? null : mergedDraft,
          helperReview: nextReview,
          helperMemory: nextMemory,
        });
      }
    },
    [commitState, getLiveExtras, getLiveSchedule]
  );

  const handleDismissHelperItem = useCallback(
    (itemId: string) => {
      const saved = savedStateRef.current;
      const rev = saved.helperReview;
      if (!rev) return;
      const target = rev.items.find((i) => i.id === itemId);
      if (!target) return;
      const mem = saved.helperMemory ?? createEmptyHelperMemory();
      const nextDismissed = mem.dismissedFingerprints.includes(target.fingerprint)
        ? mem.dismissedFingerprints
        : [...mem.dismissedFingerprints, target.fingerprint];
      const nextItems = rev.items.map((item) =>
        item.id === itemId
          ? { ...item, status: 'dismissed' as const, statusReason: 'Dismissed · original Bio kept' }
          : item
      );
      commitState({
        ...saved,
        helperReview: { ...rev, items: nextItems },
        helperMemory: { ...mem, dismissedFingerprints: nextDismissed },
      });
    },
    [commitState]
  );

  const handleSeeOriginalFromReview = useCallback(
    (item: HelperSuggestionItem) => {
      const saved = savedStateRef.current;
      const rev = saved.helperReview;
      if (rev) {
        commitState({ ...saved, helperReview: { ...rev, focusedItemId: item.id } });
      }
      const range = findExactTextRange(
        workingDraftRef.current.bio,
        item.sourceSpan,
        item.originalQuote
      ) ?? { start: 0, end: 0 };
      setHighlightedBioSpan({ span: range, quote: item.originalQuote });
      setHelperSheetOpen(false);
      if (screenRef.current !== 'character') {
        openCharacterEditor(screenRef.current);
      }
    },
    [commitState, openCharacterEditor]
  );

  const handleReturnFromBioHighlight = useCallback(() => {
    const target = bioReturnTarget;
    setHighlightedBioSpan(null);
    setBioReturnTarget(null);
    if (target?.kind === 'detail') {
      setFocusDetailId(target.detailId);
      openEditDetails(
        savedStateRef.current.activeProfile ? 'companion-page' : 'character',
        'optional'
      );
      if (target.reopenSearch) {
        window.setTimeout(() => setSearchOpen(true), 0);
      }
      return;
    }
    if (target?.kind === 'search') {
      setSearchOpen(true);
      return;
    }
    handleOpenHelperReviewDirect();
  }, [bioReturnTarget, handleOpenHelperReviewDirect, openEditDetails]);

  const handleResumeFromFirstVisit = useCallback(() => {
    const draft = savedStateRef.current.draft;
    if (draft && !isBlankDraft(draft)) {
      const last = draft.lastTopic;
      if (last && last !== 'character' && ALL_TOPIC_IDS.includes(last)) {
        openTopicEditor(
          last,
          TOPIC_DEFINITIONS[last].group === 'optional'
            ? 'creation-direct'
            : 'creation-guided',
          'character'
        );
        return;
      }
    }
    openCharacterEditor('first-visit');
  }, [openCharacterEditor, openTopicEditor]);

  const stateSummary = useMemo(() => {
    if (isCorrupted) return 'Unreadable saved data';
    if (savedState.activeProfile) {
      const pendingCount = getPendingEditTopicIds(savedState).length;
      return pendingCount > 0
        ? `Active (${savedState.activeProfile.name}) · ${pendingCount} unfinished ${
            pendingCount === 1 ? 'edit' : 'edits'
          }`
        : `Active companion (${savedState.activeProfile.name})`;
    }
    if (savedState.draft && !isBlankDraft(savedState.draft)) {
      return savedState.draft.name.trim()
        ? `Draft (${savedState.draft.name.trim()})`
        : 'Unnamed draft';
    }
    return 'Empty';
  }, [isCorrupted, savedState]);

  const isCharacterDirty = useMemo(() => {
    if (savedState.activeProfile) {
      return isCharacterEditDifferent(workingDraft, savedState.activeProfile);
    }
    const saved = savedState.draft;
    if (!saved) return !isBlankDraft(workingDraft);
    return (
      workingDraft.name !== saved.name ||
      workingDraft.bio !== saved.bio ||
      workingDraft.pictureId !== saved.pictureId ||
      workingDraft.age !== saved.age ||
      workingDraft.gender !== saved.gender ||
      workingDraft.pronouns !== saved.pronouns ||
      workingDraft.appearance !== saved.appearance
    );
  }, [savedState.activeProfile, savedState.draft, workingDraft]);

  return (
    <div className="min-h-[100dvh] bg-[var(--color-canvas)] text-[var(--color-ink)]">
      {screen === 'first-visit' && (
        <FirstVisitView
          draft={savedState.draft}
          providerAssignments={savedState.providerAssignments}
          isCorrupted={isCorrupted}
          corruptedReason={corruptedReason}
          onStartOrContinue={handleResumeFromFirstVisit}
          onSkip={handleResumeFromFirstVisit}
          onOpenConnectKeys={() => openConnectKeys('first-visit', null)}
          onRetryLoad={handleRetryLoad}
          onConfirmStartOver={handleResetToEmpty}
          onOpenPrototype={() => setPrototypeOpen(true)}
          activeSheet={firstVisitSheet}
          onSetActiveSheet={setFirstVisitSheet}
        />
      )}

      {screen === 'character' && (
        <CharacterView
          mode={savedState.activeProfile ? 'active-edit' : 'creation'}
          returnToTopicTitle={
            missingNameReturnTopic
              ? TOPIC_DEFINITIONS[missingNameReturnTopic].title
              : null
          }
          draft={workingDraft}
          savedDraft={savedState.draft}
          lastValidBio={lastValidBio}
          hasPendingPrivateDraft={Boolean(savedState.pendingEdits.character)}
          saveError={saveError}
          nameError={nameError}
          bioError={bioError}
          isDirtyFromSave={isCharacterDirty}
          onUpdateField={handleUpdateDraftField}
          onUndoBio={handleUndoBio}
          onRecordResume={handleRecordResume}
          onRetrySave={() => {
            const res = persistCharacterNow(workingDraftRef.current);
            if (res.ok) setCharacterSheet('none');
          }}
          onStartChatting={() => handleStartChatting('character')}
          onSaveActive={handleSaveActiveCharacter}
          onCancelActive={handleCancelActiveCharacter}
          onOpenNextRelationship={() => {
            if (!isBlankDraft(workingDraftRef.current)) {
              const res = persistCharacterNow(workingDraftRef.current);
              if (!res.ok) return;
            }
            setMissingNameReturnTopic(null);
            openTopicEditor('relationship', 'creation-guided', 'character');
          }}
          onOpenEditDetails={() => {
            if (!isBlankDraft(workingDraftRef.current)) {
              const res = persistCharacterNow(workingDraftRef.current);
              if (!res.ok) return;
            }
            openEditDetails('character', 'guided');
          }}
          onBackConfirmed={handleBackConfirmed}
          onRequestBack={handleRequestBackFromCharacter}
          onSkip={() => {
            if (!isBlankDraft(workingDraftRef.current)) {
              const res = persistCharacterNow(workingDraftRef.current);
              if (!res.ok) return;
            }
            if (missingNameReturnTopic) {
              const returnTopic = missingNameReturnTopic;
              setMissingNameReturnTopic(null);
              openTopicEditor(
                returnTopic,
                TOPIC_DEFINITIONS[returnTopic].group === 'optional'
                  ? 'creation-direct'
                  : 'creation-guided',
                'edit-details'
              );
              return;
            }
            openTopicEditor('relationship', 'creation-guided', 'character');
          }}
          onOpenPrototype={() => setPrototypeOpen(true)}
          activeSheet={characterSheet}
          onSetActiveSheet={setCharacterSheet}
          focusRequest={focusRequest}
          helperWorking={savedState.helperReview?.status === 'working'}
          helperPendingCount={getPendingSuggestionCount(savedState.helperReview)}
          helperHasReopenable={isHelperReviewReopenable(savedState.helperReview)}
          highlightedBioSpan={highlightedBioSpan}
          onOpenHelperOrganise={handleOpenHelperOrganise}
          onOpenHelperReview={handleOpenHelperReviewDirect}
          onReturnToHelperReview={handleReturnFromBioHighlight}
          returnBarLabel={
            bioReturnTarget?.kind === 'detail'
              ? 'Return to entry & search'
              : bioReturnTarget?.kind === 'search'
                ? 'Return to search results'
                : 'Return to review'
          }
          onDismissBioHighlight={() => {
            setHighlightedBioSpan(null);
            setBioReturnTarget(null);
          }}
          onOpenAddDetail={(seed) => {
            setAddDetailSeed(
              seed
                ? { sourceQuote: seed.sourceQuote, sourceSpan: seed.sourceSpan }
                : null
            );
            setAddDetailOpen(true);
          }}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenPhysicalFeatures={() => {
            if (!isBlankDraft(workingDraftRef.current)) {
              persistCharacterNow(workingDraftRef.current);
            }
            pushSideTripToTopic('physical-features');
          }}
        />
      )}

      {screen === 'edit-details' && (
        <EditDetailsView
          mode={savedState.activeProfile ? 'active' : 'creation'}
          draft={savedState.draft ?? workingDraft}
          activeProfile={savedState.activeProfile}
          pendingEdits={savedState.pendingEdits}
          focusSection={editDetailsFocus}
          onBack={() => {
            if (savedState.activeProfile) {
              navigateScreen('companion-page', 'replace');
            } else {
              openCharacterEditor('first-visit');
            }
          }}
          onSkip={() => handleStartChatting('edit-details')}
          onOpenTopic={(topicId: EditableTopicId) => {
            if (topicId === 'character') {
              openCharacterEditor('edit-details');
            } else {
              openTopicEditor(
                topicId,
                savedState.activeProfile ? 'active-edit' : 'creation-direct',
                'edit-details'
              );
            }
          }}
          onStartChatting={
            savedState.activeProfile
              ? undefined
              : () => handleStartChatting('edit-details')
          }
          onOpenPrototype={() => setPrototypeOpen(true)}
          focusDetailId={focusDetailId}
          onOpenAddDetail={() => {
            setAddDetailSeed(null);
            setAddDetailOpen(true);
          }}
          onOpenSearch={() => setSearchOpen(true)}
          ideasStatus={keepsakeIdeasStatus}
          ideasHeld={keepsakeIdeasHeld}
          onUpdateCustomDetail={handleUpdateCustomDetail}
          onRemoveCustomDetail={handleRemoveCustomDetail}
          onAddDetailWithText={(fieldName, text) =>
            handleSaveNewCustomDetail({
              fieldName,
              text,
              tags: [],
              linkedPersonIds: [],
              linkedStoryIds: [],
              linkedShiftId: null,
              sourceQuote: null,
              sourceSpan: null,
            })
          }
          onRequestKeepsakeIdeas={handleRequestKeepsakeIdeas}
          onCancelKeepsakeIdeas={handleCancelKeepsakeIdeas}
          onOpenPerson={(personId) => pushSideTripToTopic('friends', { focusId: personId })}
          onSeeDetailPassage={(detail, quote, span) => {
            const extras = getLiveExtras();
            const range =
              findExactTextRange(extras.bio, span ?? { start: 0, end: 0 }, quote) ?? {
                start: 0,
                end: 0,
              };
            setHighlightedBioSpan({ span: range, quote });
            setBioReturnTarget({ kind: 'detail', detailId: detail.id });
            openCharacterEditor('edit-details');
          }}
        />
      )}

      {screen === 'topic' && (
        <TopicEditorView
          topicId={activeTopicId}
          mode={topicMode}
          data={workingTopic}
          lastValidValues={lastValidTopicValues}
          hasPendingPrivateDraft={
            Boolean(savedState.pendingEdits.topics[activeTopicId]) ||
            (activeTopicId === 'career' && savedState.pendingEdits.activities !== undefined) ||
            (activeTopicId === 'routines' && savedState.pendingEdits.shifts !== undefined) ||
            ((activeTopicId === 'friends' || activeTopicId === 'family') &&
              savedState.pendingEdits.people !== undefined) ||
            (activeTopicId === 'life-story' && savedState.pendingEdits.stories !== undefined) ||
            (activeTopicId === 'residence' &&
              savedState.pendingEdits.residentPersonIds !== undefined) ||
            (activeTopicId === 'physical-features' &&
              (savedState.pendingEdits.height !== undefined ||
                savedState.pendingEdits.marks !== undefined)) ||
            (activeTopicId === 'behaviour' &&
              savedState.pendingEdits.behaviourTags !== undefined) ||
            (activeTopicId === 'how-they-text' &&
              savedState.pendingEdits.textingPref !== undefined) ||
            (activeTopicId === 'family' && savedState.pendingEdits.familyEntries !== undefined) ||
            (activeTopicId === 'interests' &&
              savedState.pendingEdits.interestEntries !== undefined) ||
            (activeTopicId === 'relationship' &&
              savedState.pendingEdits.meetingStoryId !== undefined)
          }
          saveError={topicSaveError}
          limitError={topicLimitError}
          activities={workingActivities}
          shifts={workingShifts}
          helperCorrections={savedState.helperMemory?.corrections ?? []}
          focusActivityId={focusActivityId}
          focusShiftId={focusShiftId}
          onAddActivity={handleAddActivity}
          onUpdateActivity={handleUpdateActivity}
          onRemoveActivity={handleRemoveActivity}
          onOpenHoursForActivity={handleOpenHoursForActivity}
          onAddShift={handleAddShift}
          onUpdateShift={handleUpdateShift}
          onRemoveShift={handleRemoveShift}
          onChangeField={handleChangeTopicField}
          onUndoField={handleUndoTopicField}
          onToggleDetail={handleToggleTopicDetail}
          onRetrySave={() => persistTopicNow(activeTopicId, workingTopicRef.current)}
          onBack={handleBackFromTopic}
          onSkip={() => {
            const valid = validateTopicData(activeTopicId, workingTopicRef.current);
            if (!valid.ok) {
              setTopicLimitError(valid.message);
              return;
            }
            if (!isBlankTopicData(workingTopicRef.current)) {
              const res = persistTopicNow(activeTopicId, workingTopicRef.current);
              if (!res.ok) return;
            }
            // Skip on a side trip returns cleanly to caller; Skip on guided advances!
            if (
              (savedStateRef.current.navStack?.length ?? 0) > 0 &&
              topicMode === 'creation-direct'
            ) {
              handleBackFromTopic();
              return;
            }
            if (topicMode === 'creation-guided') {
              const next = getNextGuidedTopic(activeTopicId);
              if (next) {
                openTopicEditor(next, 'creation-guided', 'character');
              } else {
                openEditDetails('character', 'optional');
              }
            } else {
              openEditDetails('character', 'optional');
            }
          }}
          onNextOrDone={() => {
            const valid = validateTopicData(activeTopicId, workingTopicRef.current);
            if (!valid.ok) {
              setTopicLimitError(valid.message);
              return;
            }
            if (!isBlankTopicData(workingTopicRef.current)) {
              const res = persistTopicNow(activeTopicId, workingTopicRef.current);
              if (!res.ok) return;
            }
            if (
              (savedStateRef.current.navStack?.length ?? 0) > 0 &&
              topicMode === 'creation-direct'
            ) {
              handleBackFromTopic();
              return;
            }
            if (topicMode === 'creation-guided') {
              const next = getNextGuidedTopic(activeTopicId);
              if (next) {
                openTopicEditor(next, 'creation-guided', 'character');
              } else {
                openEditDetails('character', 'optional');
              }
            } else {
              openEditDetails(
                'character',
                TOPIC_DEFINITIONS[activeTopicId].group === 'optional'
                  ? 'optional'
                  : 'guided'
              );
            }
          }}
          onStartChatting={
            topicMode === 'active-edit'
              ? undefined
              : () => handleStartChatting('topic')
          }
          onSaveActive={handleSaveActiveTopic}
          onCancelActive={handleCancelActiveTopic}
          onOpenEditDetails={() => {
            if (!isBlankTopicData(workingTopicRef.current)) {
              persistTopicNow(activeTopicId, workingTopicRef.current);
            }
            openEditDetails('character', 'guided');
          }}
          onOpenPrototype={() => setPrototypeOpen(true)}
          appearance={getLiveExtras().appearance}
          people={getLiveExtras().people ?? []}
          stories={getLiveExtras().stories ?? []}
          residentPersonIds={getLiveExtras().residentPersonIds ?? []}
          height={getLiveExtras().height}
          marks={getLiveExtras().marks ?? []}
          behaviourTags={getLiveExtras().behaviourTags ?? []}
          textingPref={getLiveExtras().textingPref}
          familyEntries={getLiveExtras().familyEntries ?? []}
          interestEntries={getLiveExtras().interestEntries ?? []}
          focusId={focusEntityId}
          onOpenAddDetail={() => {
            setAddDetailSeed(null);
            setAddDetailOpen(true);
          }}
          onOpenSearch={() => setSearchOpen(true)}
          onChangeAppearance={(value) => persistExtrasPatch({ appearance: value })}
          onChangeHeight={(next: HeightEntry) => persistExtrasPatch({ height: next })}
          onChangeMarks={(next: PhysicalMark[]) => persistExtrasPatch({ marks: next })}
          onChangeStories={(next: StoryEvent[]) => persistExtrasPatch({ stories: next })}
          onChangePeople={(next: PersonEntry[]) => persistExtrasPatch({ people: next })}
          onChangeResidents={(nextIds: string[]) =>
            persistExtrasPatch({ residentPersonIds: nextIds })
          }
          onChangeTagsAndPref={(nextTags: string[], nextPref: TextingPreference) =>
            persistExtrasPatch({ behaviourTags: nextTags, textingPref: nextPref })
          }
          onChangeTextingPref={(nextPref: TextingPreference) =>
            persistExtrasPatch({ textingPref: nextPref })
          }
          onChangeFamilyEntries={(next: LinkedRoutineEntry[]) =>
            persistExtrasPatch({ familyEntries: next })
          }
          onChangeInterestEntries={(next: LinkedRoutineEntry[]) =>
            persistExtrasPatch({ interestEntries: next })
          }
          onOpenMeetingInLifeStory={handleOpenMeetingInLifeStory}
          onOpenStory={(storyId) => pushSideTripToTopic('life-story', { focusId: storyId })}
          onOpenPerson={(personId) => pushSideTripToTopic('friends', { focusId: personId })}
          onCreateAndLinkPersonInStory={handleCreateAndLinkPersonInStory}
          onCreateAndLinkResident={handleCreateAndLinkResident}
          onOpenHowTheyText={() => pushSideTripToTopic('how-they-text')}
          onOpenRoutineForEntry={handleOpenRoutineForLinkedEntry}
        />
      )}

      {screen === 'companion-page' && savedState.activeProfile && (
        <CompanionPageView
          profile={savedState.activeProfile}
          pendingEdits={savedState.pendingEdits}
          onBack={() => navigateScreen('chat', 'replace')}
          onOpenEditDetails={() => openEditDetails('companion-page', 'guided')}
          onOpenToday={() => navigateScreen('today', 'push')}
          onOpenTopicDirect={(topicId: EditableTopicId) => {
            if (topicId === 'character') {
              openCharacterEditor('companion-page');
            } else {
              openTopicEditor(topicId, 'active-edit', 'companion-page');
            }
          }}
          onOpenPrototype={() => setPrototypeOpen(true)}
        />
      )}

      {screen === 'today' && savedState.activeProfile && (
        <TodayView
          profile={savedState.activeProfile}
          browsedDayIndex={todayDayIndex}
          hasPendingShiftDraft={savedState.pendingEdits.shifts !== undefined}
          onChangeDay={setTodayDayIndex}
          onBack={() => navigateScreen('companion-page', 'replace')}
          onOpenShift={(shiftId: string) => {
            openTopicEditor('routines', 'active-edit', 'today', {
              focusShiftId: shiftId,
            });
          }}
          onOpenRoutines={() => {
            openTopicEditor('routines', 'active-edit', 'today');
          }}
          onOpenPrototype={() => setPrototypeOpen(true)}
        />
      )}

      {screen === 'settings' && (
        <SettingsView
          assignments={savedState.providerAssignments}
          onBack={() => navigateScreen('chat', 'replace')}
          onOpenConnectKeys={() => openConnectKeys('settings', null)}
          onOpenPrototype={() => setPrototypeOpen(true)}
        />
      )}

      {screen === 'connect-keys' && (
        <ConnectKeysView
          assignments={savedState.providerAssignments}
          initialRole={connectKeysInitialRole}
          saveError={keysSaveError}
          onAssignRole={handleAssignRole}
          onClearRole={handleClearRole}
          onReturn={() => {
            navigateScreen(connectKeysCaller, 'replace');
            if (returnToHelperAfterConnectRef.current) {
              returnToHelperAfterConnectRef.current = false;
              const restored = savedStateRef.current.helperMemory?.composer;
              if (restored) {
                setHelperComposer(restored);
              }
              setHelperSheetMode('request');
              setHelperSheetOpen(true);
            }
          }}
          onOpenPrototype={() => setPrototypeOpen(true)}
        />
      )}

      {screen === 'chat' && savedState.activeProfile && (
        <ChatView
          profile={savedState.activeProfile}
          messages={savedState.messages}
          unsentMessage={workingUnsent}
          providerAssignments={savedState.providerAssignments}
          connectionNotice={connectionNotice}
          saveError={chatSaveError}
          onUpdateUnsentMessage={handleUpdateUnsent}
          onDismissConnectionNotice={() => setConnectionNotice(null)}
          onSendMessage={handleSendMessage}
          onRetrySave={() => persistUnsentNow(workingUnsentRef.current)}
          onOpenCompanionPage={() => navigateScreen('companion-page', 'push')}
          onOpenSettings={() => navigateScreen('settings', 'push')}
          onOpenPrototype={() => setPrototypeOpen(true)}
        />
      )}

      {/* Floating helper appears wherever the user creates or edits a companion */}
      <FloatingHelperButton
        visible={
          !helperSheetOpen &&
          !prototypeOpen &&
          (screen === 'character' || screen === 'edit-details' || screen === 'topic')
        }
        isWorking={savedState.helperReview?.status === 'working'}
        pendingCount={getPendingSuggestionCount(savedState.helperReview)}
        onClick={handleOpenHelperFromFloating}
      />

      <HelperSheet
        open={helperSheetOpen}
        mode={helperSheetMode}
        bioText={
          screen === 'character'
            ? workingDraft.bio
            : (savedState.draft?.bio ?? savedState.activeProfile?.bio ?? workingDraft.bio)
        }
        helpProviderId={savedState.providerAssignments.help}
        composer={helperComposer}
        review={savedState.helperReview ?? null}
        liveActivities={getLiveSchedule().activities}
        liveShifts={getLiveSchedule().shifts}
        isHeld={heldHelperCount > 0}
        onChangeComposer={(patch) =>
          setHelperComposer((prev) => ({ ...prev, ...patch }))
        }
        onOpenConnectHelp={handleOpenConnectHelpFromHelper}
        onRunOrganise={() => startHelperRequest()}
        onClose={() => setHelperSheetOpen(false)}
        onCancelRequest={handleCancelHelperRequest}
        onRetryRequest={() => startHelperRequest()}
        onSwitchToRequest={() => setHelperSheetMode('request')}
        onEditItem={handleEditHelperItem}
        onAcceptItem={(itemId) => applyIdsFromReview([itemId])}
        onDismissItem={handleDismissHelperItem}
        onAcceptGroup={(group) => {
          const rev = savedStateRef.current.helperReview;
          if (!rev) return;
          const ids = rev.items
            .filter((i) => i.group === group && i.status === 'pending')
            .map((i) => i.id);
          applyIdsFromReview(ids);
        }}
        onAcceptAllPending={() => {
          const rev = savedStateRef.current.helperReview;
          if (!rev) return;
          const ids = rev.items
            .filter((i) => i.status === 'pending')
            .map((i) => i.id);
          applyIdsFromReview(ids);
        }}
        onSeeOriginal={handleSeeOriginalFromReview}
      />

      <AddDetailSheet
        open={addDetailOpen}
        seed={addDetailSeed}
        existingDetails={getLiveExtras().customDetails ?? []}
        people={getLiveExtras().people ?? []}
        stories={getLiveExtras().stories ?? []}
        shifts={workingShifts}
        onClose={() => {
          setAddDetailOpen(false);
          setAddDetailSeed(null);
        }}
        onSave={handleSaveNewCustomDetail}
        onSeePassage={(quote, span) => {
          const extras = getLiveExtras();
          const range =
            findExactTextRange(extras.bio, span ?? { start: 0, end: 0 }, quote) ?? {
              start: 0,
              end: 0,
            };
          setAddDetailOpen(false);
          setHighlightedBioSpan({ span: range, quote });
          setBioReturnTarget(null);
          if (screenRef.current !== 'character') {
            openCharacterEditor(screenRef.current);
          }
        }}
      />

      <SearchProfileSheet
        open={searchOpen}
        snapshot={{
          bio: getLiveExtras().bio,
          appearance: getLiveExtras().appearance,
          topics: getLiveExtras().topics,
          activities: getLiveExtras().activities,
          shifts: getLiveExtras().shifts,
          people: getLiveExtras().people ?? [],
          stories: getLiveExtras().stories ?? [],
          residentPersonIds: getLiveExtras().residentPersonIds ?? [],
          height: getLiveExtras().height,
          marks: getLiveExtras().marks ?? [],
          behaviourTags: getLiveExtras().behaviourTags ?? [],
          familyEntries: getLiveExtras().familyEntries ?? [],
          interestEntries: getLiveExtras().interestEntries ?? [],
          customDetails: getLiveExtras().customDetails ?? [],
        } satisfies SearchableProfileSnapshot}
        filters={searchFilters}
        onChangeFilters={handleChangeSearchFilters}
        onClose={() => setSearchOpen(false)}
        onOpenResult={handleOpenSearchResult}
        onSeePassage={handleSeePassageFromSearch}
      />

      <PrototypeSheet
        open={prototypeOpen}
        onClose={() => setPrototypeOpen(false)}
        stateSummary={stateSummary}
        failNextSave={failNextSave}
        onToggleFailNextSave={setFailNextSave}
        holdNextHelper={holdNextHelper}
        onToggleHoldNextHelper={setHoldNextHelper}
        heldHelperCount={heldHelperCount}
        onReleaseHeldHelper={handleReleaseHeldHelper}
        onConfirmReset={handleResetToEmpty}
        swStatus={swStatus}
      />
    </div>
  );
}
