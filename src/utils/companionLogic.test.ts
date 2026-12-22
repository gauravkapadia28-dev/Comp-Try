import test from 'node:test';
import assert from 'node:assert/strict';
import {
  areActivitiesEqual,
  areShiftsEqual,
  buildActiveProfileFromDraft,
  buildSampleReply,
  countWords,
  createEmptyActivity,
  createEmptyDraft,
  createEmptyShift,
  createEmptyState,
  createEmptyTopicData,
  getBioLimitStatus,
  getFirstVisitPrimaryLabel,
  getInitialScreen,
  getNextGuidedTopic,
  getPendingEditTopicIds,
  getProviderSummaryText,
  getTopicSummary,
  getUnsavedFieldLabels,
  isBlankActivity,
  isBlankDraft,
  isBlankShift,
  parseShiftQuestion,
  validateActivation,
  validateTopicData,
} from './companionLogic';
import {
  CHAT_CURRENT_DAY_INDEX,
  SAMPLE_WEEK_DAYS,
  SAMPLE_WEEK_LABEL,
  formatShiftSummary,
  formatShiftTodayDetail,
} from '../constants/schedule';
import { clearAppState, loadAppState, saveAppState } from './storage';
import { STORAGE_KEY } from '../constants/build';
import { ALL_TOPIC_IDS, GUIDED_TOPIC_ORDER, OPTIONAL_TOPIC_ORDER } from '../constants/topics';
import type { StorageAdapter } from '../types/companion';

function createMemoryStorage(): StorageAdapter & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

test('countWords handles empty, whitespace, punctuation, newlines, and exact 2,000+ counts', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('   \n\t  '), 0);
  assert.equal(countWords('Mina grew up in Pune.'), 5);
  assert.equal(countWords('Line one\n\nLine   two\tthree'), 5);
  const exactly2000 = Array.from({ length: 2000 }, (_, i) => `word${i}`).join(' ');
  assert.equal(getBioLimitStatus(exactly2000).isOverLimit, false);
  assert.equal(getBioLimitStatus(exactly2000).wordCount, 2000);
  const over2005 = `${exactly2000} extra1 extra2 extra3 extra4 extra5`;
  const status = getBioLimitStatus(over2005);
  assert.equal(status.isOverLimit, true);
  assert.equal(status.wordsOver, 5);
});

test('blank draft detection leaves no draft for empty visits or spaces only', () => {
  const draft = createEmptyDraft('2026-12-21T00:00:00.000Z');
  assert.equal(isBlankDraft(draft), true);
  assert.equal(isBlankDraft({ ...draft, name: '   ', bio: '\n ' }), true);
  assert.equal(isBlankDraft({ ...draft, bio: 'Grew up in Pune.' }), false);
  assert.equal(isBlankDraft({ ...draft, pictureId: 'dusk' }), false);
  assert.equal(isBlankDraft({ ...draft, pronouns: 'they/them' }), false);
  assert.equal(
    isBlankDraft({
      ...draft,
      topics: { friends: { ...createEmptyTopicData(), primary: 'Film club group' } },
    }),
    false
  );
});

test('validateActivation rejects empty and whitespace-only names without modifying input', () => {
  const draft = createEmptyDraft('2026-12-21T00:00:00.000Z');
  const r1 = validateActivation(draft);
  assert.equal(r1.ok, false);
  if (!r1.ok) {
    assert.equal(r1.field, 'name');
    assert.equal(r1.message, 'Add a name to start chatting.');
  }
  const r2 = validateActivation({ ...draft, name: '   \t  ' });
  assert.equal(r2.ok, false);
  const r3 = validateActivation({ ...draft, name: '  Mina  ' });
  assert.deepEqual(r3, { ok: true, trimmedName: 'Mina' });
});

test('validateActivation blocks over-limit Bio instead of silently truncating', () => {
  const draft = createEmptyDraft('2026-12-21T00:00:00.000Z');
  const longBio = Array.from({ length: 2003 }, () => 'story').join(' ');
  const res = validateActivation({ ...draft, name: 'Mina', bio: longBio });
  assert.equal(res.ok, false);
  if (!res.ok) {
    assert.equal(res.field, 'bio');
    assert.match(res.message, /3 words over/);
  }
});

test('name-only activation infers nothing about age, gender, pronouns, appearance, bio, or topics', () => {
  const draft = { ...createEmptyDraft('2026-12-21T00:00:00.000Z'), name: 'Mina' };
  const profile = buildActiveProfileFromDraft(draft, '2026-12-21T00:01:00.000Z');
  assert.equal(profile.name, 'Mina');
  assert.equal(profile.bio, '');
  assert.equal(profile.pictureId, null);
  assert.equal(profile.age, '');
  assert.equal(profile.gender, '');
  assert.equal(profile.pronouns, '');
  assert.equal(profile.appearance, '');
  assert.deepEqual(profile.topics, {});
});

test('guided sequence covers Character + 5 guided topics then stops for the 6 optional topics', () => {
  assert.equal(GUIDED_TOPIC_ORDER.length + OPTIONAL_TOPIC_ORDER.length, 11);
  assert.equal(ALL_TOPIC_IDS.length, 11);
  assert.equal(getNextGuidedTopic('character'), 'relationship');
  assert.equal(getNextGuidedTopic('relationship'), 'physical-features');
  assert.equal(getNextGuidedTopic('physical-features'), 'life-story');
  assert.equal(getNextGuidedTopic('life-story'), 'residence');
  assert.equal(getNextGuidedTopic('residence'), 'behaviour');
  assert.equal(getNextGuidedTopic('behaviour'), null);
});

test('Relationship enforces 50-word primary answer and 100-word How you met limits', () => {
  const base = createEmptyTopicData();
  const fifty = Array.from({ length: 50 }, (_, i) => `w${i}`).join(' ');
  const fiftyTwo = `${fifty} extra1 extra2`;
  assert.equal(validateTopicData('relationship', { ...base, primary: fifty }).ok, true);
  const badRel = validateTopicData('relationship', { ...base, primary: fiftyTwo });
  assert.equal(badRel.ok, false);
  if (!badRel.ok) {
    assert.equal(badRel.field, 'primary');
    assert.match(badRel.message, /2 words over/);
  }

  const hundred = Array.from({ length: 100 }, (_, i) => `m${i}`).join(' ');
  const hundredOne = `${hundred} oops`;
  assert.equal(validateTopicData('relationship', { ...base, d1: hundred }).ok, true);
  const badMet = validateTopicData('relationship', { ...base, d1: hundredOne });
  assert.equal(badMet.ok, false);
  if (!badMet.ok) {
    assert.equal(badMet.field, 'd1');
    assert.match(badMet.message, /1 word over/);
  }
});

test('provider summaries and sample replies keep roles independent and never leak pending edits', () => {
  assert.equal(
    getProviderSummaryText({ chat: null, help: null }),
    'OpenRouter, DeepSeek, Refuseless'
  );
  assert.equal(
    getProviderSummaryText({ chat: null, help: 'deepseek' }),
    'In-app help · DeepSeek. Choose Chat later.'
  );
  assert.equal(
    getProviderSummaryText({ chat: 'openrouter', help: 'deepseek' }),
    'Chat · OpenRouter · In-app help · DeepSeek'
  );

  const profile = buildActiveProfileFromDraft({
    ...createEmptyDraft(),
    name: 'Mina',
  });
  const reply = buildSampleReply(profile, 'OpenRouter');
  assert.match(reply, /Sample reply simulated locally via OpenRouter/);
  assert.match(reply, /Mina/);
  assert.doesNotMatch(reply, /saved relationship/);
});

test('first visit labels and initial launch routing respect draft, lastTopic, and active profile', () => {
  const empty = createEmptyState('2026-12-21T00:00:00.000Z');
  assert.equal(getInitialScreen(empty, false), 'first-visit');
  assert.equal(getFirstVisitPrimaryLabel(null), 'Create someone');

  const friendsDraft = {
    ...createEmptyDraft(),
    lastTopic: 'friends' as const,
    topics: { friends: { ...createEmptyTopicData(), primary: 'College film club' } },
  };
  assert.equal(getFirstVisitPrimaryLabel(friendsDraft), 'Continue setup');
  assert.equal(getInitialScreen({ ...empty, draft: friendsDraft }, false), 'topic');

  const namedDraft = { ...friendsDraft, name: 'Mina' };
  assert.equal(getFirstVisitPrimaryLabel(namedDraft), 'Continue setting up Mina');

  const active = buildActiveProfileFromDraft(namedDraft);
  assert.equal(getInitialScreen({ ...empty, activeProfile: active }, false), 'chat');
  assert.equal(getInitialScreen({ ...empty, activeProfile: active }, true), 'first-visit');
});

test('storage migrates Pass 1 records, stores pending edits separately, and supports fail + retry', () => {
  const mem = createMemoryStorage();

  // Pass 1 record missing pendingEdits, providerAssignments, messages, and activeProfile.topics
  mem.setItem(
    STORAGE_KEY,
    JSON.stringify({
      schemaVersion: 1,
      buildId: 'pass-1-20261221.1',
      draft: null,
      activeProfile: {
        name: 'Mina',
        bio: 'Grew up in Pune.',
        pictureId: null,
        age: '',
        gender: '',
        pronouns: '',
        appearance: '',
        activatedAt: '2026-12-21T00:00:00.000Z',
      },
      unsentMessage: 'Hello',
      updatedAt: '2026-12-21T00:00:00.000Z',
    })
  );

  const migrated = loadAppState(mem);
  assert.equal(migrated.status, 'ok');
  if (migrated.status === 'ok') {
    assert.equal(migrated.state.activeProfile?.name, 'Mina');
    assert.deepEqual(migrated.state.activeProfile?.topics, {});
    assert.deepEqual(migrated.state.providerAssignments, { chat: null, help: null });
    assert.deepEqual(migrated.state.messages, []);
    assert.equal(migrated.state.unsentMessage, 'Hello');
    assert.deepEqual(getPendingEditTopicIds(migrated.state), []);
  }

  // Empty save keeps storage clear
  const empty = createEmptyState('2026-12-21T00:00:00.000Z');
  assert.equal(clearAppState(mem).ok, true);
  assert.equal(saveAppState(empty, { failNextSave: false, adapter: mem }).ok, true);
  assert.equal(mem.data.has(STORAGE_KEY), false);

  // Provider-only save persists without creating a character
  const helpOnly = {
    ...empty,
    providerAssignments: { chat: null, help: 'deepseek' as const },
  };
  assert.equal(saveAppState(helpOnly, { failNextSave: false, adapter: mem }).ok, true);
  const reloadedHelp = loadAppState(mem);
  assert.equal(reloadedHelp.status, 'ok');
  if (reloadedHelp.status === 'ok') {
    assert.equal(reloadedHelp.state.providerAssignments.help, 'deepseek');
    assert.equal(reloadedHelp.state.providerAssignments.chat, null);
    assert.equal(reloadedHelp.state.draft, null);
  }

  // One-shot failure does not overwrite previous save
  let consumed = false;
  const failed = saveAppState(
    { ...empty, draft: { ...createEmptyDraft(), bio: 'Unsaved line.' } },
    {
      failNextSave: true,
      onConsumeFailFlag: () => {
        consumed = true;
      },
      adapter: mem,
    }
  );
  assert.equal(failed.ok, false);
  assert.equal(consumed, true);
  assert.deepEqual(getUnsavedFieldLabels({ ...createEmptyDraft(), bio: 'Unsaved line.' }, null), [
    'Bio',
  ]);
  // Corrupted storage stays intact
  mem.setItem(STORAGE_KEY, '{broken');
  assert.equal(loadAppState(mem).status, 'corrupted');
  assert.equal(mem.getItem(STORAGE_KEY), '{broken');
});

test('sample week is Monday 11 January 2027 with Chat anchored on Friday 15 January', () => {
  assert.equal(SAMPLE_WEEK_DAYS.length, 7);
  assert.equal(SAMPLE_WEEK_DAYS[0].isoDate, '2027-01-11');
  assert.equal(SAMPLE_WEEK_DAYS[0].weekday, 'Monday');
  assert.equal(SAMPLE_WEEK_DAYS[4].isoDate, '2027-01-15');
  assert.equal(SAMPLE_WEEK_DAYS[4].weekday, 'Friday');
  assert.equal(SAMPLE_WEEK_DAYS[6].isoDate, '2027-01-17');
  assert.equal(CHAT_CURRENT_DAY_INDEX, 4);
  assert.equal(SAMPLE_WEEK_LABEL, 'Sample week · Mon 11 – Sun 17 Jan 2027');
});

test('activities and start-optional shifts format cleanly and detect blanks accurately', () => {
  const blankAct = createEmptyActivity('a0');
  assert.equal(isBlankActivity(blankAct), true);
  const accounting = createEmptyActivity('a1', 'Accounting');
  const bookshop = createEmptyActivity('a2', 'Bookshop');
  assert.equal(isBlankActivity(accounting), false);
  assert.equal(isBlankActivity(bookshop), false);

  const blankShift = createEmptyShift('s0');
  assert.equal(isBlankShift(blankShift), true);

  const friShift = {
    ...createEmptyShift('s1', {
      activityId: 'a2',
      label: 'Bookshop',
      dayOfWeek: 4,
    }),
    startTime: '',
    endTime: '21:00',
  };
  assert.equal(isBlankShift(friShift), false);
  assert.equal(formatShiftSummary(friShift), 'Fridays · until 9 pm');
  assert.equal(formatShiftTodayDetail(friShift), 'Until 9 pm · start time not set');

  const fullShift = {
    ...createEmptyShift('s2', {
      activityId: 'a2',
      dayOfWeek: 3,
    }),
    startTime: '13:00',
    endTime: '21:00',
  };
  assert.equal(formatShiftTodayDetail(fullShift), '1 pm–9 pm');

  const startOnly = {
    ...createEmptyShift('s3', {
      activityId: 'a2',
      dayOfWeek: 2,
    }),
    startTime: '09:30',
    endTime: '',
  };
  assert.equal(formatShiftTodayDetail(startOnly), 'From 9:30 am · end time not set');

  assert.equal(
    getTopicSummary('career', undefined, [accounting, bookshop], [friShift]),
    'Accounting · Bookshop'
  );
  assert.equal(
    getTopicSummary('routines', undefined, [accounting, bookshop], [friShift]),
    'Bookshop · Fridays · until 9 pm'
  );

  // Equality helpers detect day moves accurately
  assert.equal(areActivitiesEqual([accounting], [accounting]), true);
  assert.equal(areShiftsEqual([friShift], [{ ...friShift, dayOfWeek: 3 }]), false);
});

test('parseShiftQuestion and buildSampleReply answer from active shift only and never imply free time', () => {
  const accounting = createEmptyActivity('a1', 'Accounting');
  const bookshop = createEmptyActivity('a2', 'Bookshop');
  const friShift = {
    ...createEmptyShift('s1', {
      activityId: 'a2',
      label: 'Bookshop',
      dayOfWeek: 4,
    }),
    startTime: '',
    endTime: '21:00',
  };
  const activeProfile = buildActiveProfileFromDraft({
    ...createEmptyDraft(),
    name: 'Mina',
    activities: [accounting, bookshop],
    shifts: [friShift],
  });

  // Friday shop question -> knows end time 9 pm, explicitly notes start time not recorded
  const qFri = parseShiftQuestion('Are you working at the shop on Friday?', activeProfile);
  assert.equal(qFri.isShiftQuestion, true);
  assert.equal(qFri.dayIndex, 4);
  assert.equal(qFri.matchedActivity?.id, 'a2');
  const rFri = buildSampleReply(activeProfile, 'OpenRouter', 'Are you working at the shop on Friday?');
  assert.match(rFri, /Friday 15 Jan/);
  assert.match(rFri, /Bookshop/);
  assert.match(rFri, /until 9 pm/);
  assert.match(rFri, /start time not recorded/);

  // Relative "today" anchors on Friday 15 Jan regardless of browsed day in TodayView
  const rToday = buildSampleReply(activeProfile, 'OpenRouter', 'Working at the bookshop today?');
  assert.match(rToday, /Friday 15 Jan/);
  assert.match(rToday, /until 9 pm/);

  // Thursday question -> honest no shift + doesn't rule out other commitments
  const qThu = parseShiftQuestion('Do you have a shift on Thu?', activeProfile);
  assert.equal(qThu.isShiftQuestion, true);
  assert.equal(qThu.dayIndex, 3);
  const rThu = buildSampleReply(activeProfile, 'OpenRouter', 'Do you have a shift on Thu?');
  assert.match(rThu, /No shift is recorded on Thursday 14 Jan/);
  assert.match(rThu, /doesn't rule out other plans or commitments/);

  // Natural follow-up "What about Saturday?"
  const rSat = buildSampleReply(activeProfile, 'OpenRouter', 'What about Saturday?');
  assert.match(rSat, /No shift is recorded on Saturday 16 Jan/);
  assert.match(rSat, /doesn't rule out other plans or commitments/);

  // Independent activity with no hours (Accounting)
  const rAcc = buildSampleReply(activeProfile, 'OpenRouter', 'Working at accounting Friday?');
  assert.match(rAcc, /No hours are recorded for Accounting yet/);
  assert.match(rAcc, /doesn't rule out other plans or commitments/);

  // Non-shift message falls back cleanly to standard simulated reply
  const rPlain = buildSampleReply(activeProfile, 'OpenRouter', 'Hi Mina');
  assert.match(rPlain, /Sample reply simulated locally via OpenRouter/);
});

test('storage migrates Pass 2 records with missing activities/shifts and isolates pending shift edits', () => {
  const mem = createMemoryStorage();
  mem.setItem(
    STORAGE_KEY,
    JSON.stringify({
      schemaVersion: 1,
      buildId: 'pass-2-20261221.2',
      draft: null,
      activeProfile: {
        name: 'Mina',
        bio: '',
        pictureId: null,
        age: '',
        gender: '',
        pronouns: '',
        appearance: '',
        activatedAt: '2026-12-21T00:00:00.000Z',
        topics: {},
      },
      pendingEdits: { topics: {} },
      providerAssignments: { chat: 'openrouter', help: null },
      messages: [
        { id: 'm1', role: 'user', text: 'Are you working Friday?', createdAt: '2026-12-21T00:01:00.000Z' },
      ],
      unsentMessage: '',
      updatedAt: '2026-12-21T00:01:00.000Z',
    })
  );

  const loaded = loadAppState(mem);
  assert.equal(loaded.status, 'ok');
  if (loaded.status !== 'ok') return;
  assert.deepEqual(loaded.state.activeProfile?.activities, []);
  assert.deepEqual(loaded.state.activeProfile?.shifts, []);
  assert.equal(loaded.state.pendingEdits.activities, undefined);
  assert.equal(loaded.state.pendingEdits.shifts, undefined);

  // Pending shift move from Friday -> Thursday keeps active Friday untouched and registers under pending edits
  const friShift = {
    ...createEmptyShift('s1', {
      activityId: 'a2',
      label: 'Bookshop',
      dayOfWeek: 4,
    }),
    startTime: '',
    endTime: '21:00',
  };
  const withPendingMove = {
    ...loaded.state,
    activeProfile: {
      ...loaded.state.activeProfile!,
      activities: [createEmptyActivity('a2', 'Bookshop')],
      shifts: [friShift],
    },
    pendingEdits: {
      ...loaded.state.pendingEdits,
      shifts: [{ ...friShift, dayOfWeek: 3 as const }],
    },
  };
  assert.equal(saveAppState(withPendingMove, { failNextSave: false, adapter: mem }).ok, true);
  const reloaded = loadAppState(mem);
  assert.equal(reloaded.status, 'ok');
  if (reloaded.status !== 'ok') return;
  assert.equal(reloaded.state.activeProfile?.shifts[0].dayOfWeek, 4);
  assert.equal(reloaded.state.pendingEdits.shifts?.[0].dayOfWeek, 3);
  assert.deepEqual(getPendingEditTopicIds(reloaded.state), ['routines']);
  // Reply uses active Friday shift, never pending Thursday edit
  const reply = buildSampleReply(
    reloaded.state.activeProfile!,
    'OpenRouter',
    'Are you working at the shop on Friday?'
  );
  assert.match(reply, /Friday 15 Jan/);
  assert.match(reply, /until 9 pm/);
});

