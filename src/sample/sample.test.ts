import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { STORAGE_KEY } from '../constants/build';
import type { StorageAdapter } from '../types/companion';
import { addHours, formatFullDate, formatStamp, isWithinQuietHours } from './clock';
import {
  BUS_REPLY_ID,
  COMMUTE_MEMORY_ID,
  SAMPLE_NINE,
  SAMPLE_START,
  SAMPLE_THURSDAY_EVENING,
  createSampleState,
} from './data';
import {
  advanceTo,
  getMessage,
  getPlan,
  getReminderStatus,
  hasQuietHoursClash,
  prepareAhead,
  replayNine,
  savePlanDraft,
  searchMemories,
  sendDraft,
  withdrawStale,
} from './logic';
import {
  SAMPLE_STATE_KEY,
  clearSampleState,
  loadSampleState,
  saveSampleState,
} from './storage';
import type { SampleState } from './types';

function memoryAdapter(seed: Record<string, string> = {}) {
  const data = new Map(Object.entries(seed));
  const adapter: StorageAdapter = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
  return { adapter, data };
}

/** The state after following the review steps up to preparing the reminder. */
function readyState(patch: Partial<SampleState> = {}): SampleState {
  return {
    ...createSampleState(),
    providers: { chat: 'deepseek', help: null },
    textsFirst: true,
    backgroundWork: true,
    quietFrom: '22:00',
    ...patch,
  };
}

function moveInterviewToThursday(state: SampleState): SampleState {
  const result = savePlanDraft({
    ...state,
    planDraft: { planId: 'interview', date: '2027-01-21', time: '10:00' },
  });
  assert.ok(result.ok);
  return result.state;
}

const outreach = (state: SampleState) =>
  state.messages.filter((message) => message.origin === 'outreach');
const outcome = (state: SampleState, planId: 'interview' | 'practice') =>
  state.lastRun?.rows.find((row) => row.planId === planId)?.outcome;

describe('sample opening state', () => {
  it('starts on Wednesday 20 January 2027 at 8:55 pm with nothing connected or allowed', () => {
    const state = createSampleState();
    assert.equal(formatFullDate(state.now.slice(0, 10)), 'Wednesday 20 January 2027');
    assert.equal(formatStamp(state.now), 'Wed 20 Jan, 8:55 pm');
    assert.deepEqual(state.providers, { chat: null, help: null });
    assert.equal(state.textsFirst || state.backgroundWork, false);
    assert.deepEqual(state.prepared, []);
  });

  it('links the bus reply to one exact memory with two dated sources', () => {
    const state = createSampleState();
    const why = getMessage(state, BUS_REPLY_ID)!.why!;
    assert.deepEqual(why.memoryIds, [COMMUTE_MEMORY_ID]);
    const memory = state.memories.find((m) => m.id === COMMUTE_MEMORY_ID)!;
    assert.equal(memory.text, 'You usually take the 8:10 bus to work');
    assert.deepEqual(
      memory.sourceIds.map((id) => formatStamp(getMessage(state, id)!.at)),
      ['Mon 11 Jan, 7:52 am', 'Thu 14 Jan, 8:16 am']
    );
    // Both sources mention the bus. Only one gives the time.
    assert.deepEqual(
      memory.sourceIds.map((id) => getMessage(state, id)!.text.includes('8:10')),
      [true, false]
    );
  });

  it('has no dangling links and keeps messages in date order', () => {
    const state = createSampleState();
    const ids = new Set(state.messages.map((m) => m.id));
    for (const memory of state.memories) memory.sourceIds.forEach((id) => assert.ok(ids.has(id)));
    for (const plan of state.plans) assert.ok(ids.has(plan.sourceId));
    for (const { why } of state.messages) {
      if (why?.answersId) assert.ok(ids.has(why.answersId));
      why?.memoryIds.forEach((id) => assert.ok(state.memories.some((m) => m.id === id)));
    }
    const times = state.messages.map((m) => m.at);
    assert.deepEqual(times, [...times].sort());
  });

  it('finds both similar memories by topic and only the exact one by its time', () => {
    const { memories } = createSampleState();
    assert.equal(searchMemories(memories, 'commute').length, 2);
    assert.deepEqual(searchMemories(memories, '8:10').map((m) => m.id), [COMMUTE_MEMORY_ID]);
    assert.equal(searchMemories(memories, 'train').length, 0);
  });
});

describe('sample clock', () => {
  it('handles quiet hours across midnight and day changes', () => {
    assert.equal(isWithinQuietHours('21:00', '21:00', '07:00'), true);
    assert.equal(isWithinQuietHours('21:00', '22:00', '07:00'), false);
    assert.equal(isWithinQuietHours('06:59', '22:00', '07:00'), true);
    assert.equal(isWithinQuietHours('07:00', '22:00', '07:00'), false);
    assert.equal(isWithinQuietHours('21:00', '', '07:00'), false);
    assert.equal(addHours('2027-01-20T20:55', 24), '2027-01-21T20:55');
  });
});

describe('moving the interview', () => {
  it('keeps it muted and leaves the practice reminder alone', () => {
    const before = createSampleState();
    const after = moveInterviewToThursday(before);
    assert.deepEqual(getPlan(after, 'interview'), {
      ...getPlan(before, 'interview'),
      date: '2027-01-21',
    });
    assert.equal(getPlan(after, 'interview').muted, true);
    assert.deepEqual(getPlan(after, 'practice'), getPlan(before, 'practice'));
  });

  it('refuses an empty date and keeps the draft', () => {
    const state: SampleState = {
      ...createSampleState(),
      planDraft: { planId: 'interview', date: '', time: '10:00' },
    };
    const result = savePlanDraft(state);
    assert.equal(result.ok, false);
    assert.equal(getPlan(state, 'interview').date, '2027-01-18');
  });
});

describe('practice reminder', () => {
  it('names the missing step in the order the user can fix it', () => {
    const reasons: string[] = [];
    let state = createSampleState();
    const note = () => {
      const status = getReminderStatus(state);
      reasons.push(status.kind === 'blocked' ? status.reason : status.kind);
    };
    note();
    state = { ...state, providers: { chat: 'openrouter', help: null } };
    note();
    state = { ...state, textsFirst: true };
    note();
    state = { ...state, backgroundWork: true };
    note();
    assert.equal(hasQuietHoursClash(state), true);
    state = { ...state, quietFrom: '22:00' };
    note();
    state = prepareAhead(state);
    note();
    assert.deepEqual(reasons, [
      'Chat isn’t connected',
      'Texting first is off',
      'Background work is off',
      'Quiet hours start at 9 pm',
      'waiting',
      'ready',
    ]);
  });

  it('arrives once at nine and not again on replay, even after a restart', () => {
    let state = prepareAhead(moveInterviewToThursday(readyState()));
    assert.equal(state.prepared.length, 1);
    assert.equal(outreach(state).length, 0);

    state = advanceTo(state, SAMPLE_NINE);
    assert.deepEqual(outreach(state).map((m) => [m.text, m.at]), [
      ['ready to practise?', SAMPLE_NINE],
    ]);
    assert.equal(outcome(state, 'practice'), 'Delivered once at 9 pm');
    assert.equal(outcome(state, 'interview'), 'None. Muted.');

    const { adapter } = memoryAdapter();
    for (let i = 0; i < 3; i += 1) {
      state = replayNine(state);
      saveSampleState(state, adapter);
      state = loadSampleState(adapter);
    }
    assert.equal(outreach(state).length, 1);
    assert.equal(outcome(state, 'practice'), 'Already delivered. Not sent again.');
    assert.equal(state.now, SAMPLE_NINE);
  });

  it('sends nothing when nothing was prepared', () => {
    const state = advanceTo(readyState(), SAMPLE_NINE);
    assert.equal(outreach(state).length, 0);
    assert.equal(outcome(state, 'practice'), 'None. Nothing was prepared.');
  });

  it('is held back if a permission is withdrawn after preparing', () => {
    const prepared = prepareAhead(readyState());
    const cases: Array<[Partial<SampleState>, string]> = [
      [{ backgroundWork: false }, 'Held back. Background work is off.'],
      [{ quietFrom: '20:30' }, 'Held back. Quiet hours start at 8:30 pm.'],
    ];
    for (const [patch, expected] of cases) {
      const state = advanceTo(withdrawStale({ ...prepared, ...patch }), SAMPLE_NINE);
      assert.equal(outreach(state).length, 0);
      assert.equal(outcome(state, 'practice'), expected);
    }
  });

  it('is withdrawn when texting first is turned off, and turning it on starts fresh', () => {
    const off = withdrawStale({ ...prepareAhead(readyState()), textsFirst: false });
    assert.deepEqual(off.prepared, []);
    const on = advanceTo({ ...off, textsFirst: true }, SAMPLE_NINE);
    assert.equal(outreach(on).length, 0);
  });

  it('is withdrawn when practice moves, so the old time never fires', () => {
    const result = savePlanDraft({
      ...prepareAhead(readyState()),
      planDraft: { planId: 'practice', date: '2027-01-20', time: '21:30' },
    });
    assert.ok(result.ok);
    assert.equal(outreach(advanceTo(result.state, SAMPLE_NINE)).length, 0);
  });
});

describe('interview check-in', () => {
  it('stays quiet through Thursday evening while muted', () => {
    const state = advanceTo(
      prepareAhead(moveInterviewToThursday(readyState())),
      SAMPLE_THURSDAY_EVENING
    );
    assert.deepEqual(outreach(state).map((m) => m.text), ['ready to practise?']);
  });

  it('is held back by mute alone: the same steps unmuted do produce one', () => {
    let state = moveInterviewToThursday(readyState());
    state = {
      ...state,
      plans: state.plans.map((p) => (p.id === 'interview' ? { ...p, muted: false } : p)),
    };
    state = advanceTo(prepareAhead(state), SAMPLE_THURSDAY_EVENING);
    assert.deepEqual(outreach(state).map((m) => m.text), [
      'ready to practise?',
      'did the interview go ahead?',
    ]);
  });

  it('is withdrawn if the interview is muted after being prepared', () => {
    let state = moveInterviewToThursday(readyState());
    const setMuted = (muted: boolean) =>
      state.plans.map((p) => (p.id === 'interview' ? { ...p, muted } : p));
    state = prepareAhead({ ...state, plans: setMuted(false) });
    assert.equal(state.prepared.length, 2);
    state = withdrawStale({ ...state, plans: setMuted(true) });
    assert.deepEqual(state.prepared.map((p) => p.planId), ['practice']);
  });
});

describe('sending the prepared reply', () => {
  it('sends nothing without Chat and keeps text, quote and photo', () => {
    const state = createSampleState();
    assert.deepEqual(sendDraft(state), { status: 'needs-connection' });
    assert.deepEqual(state.draft, createSampleState().draft);
  });

  it('sends once with its quote and photo, then clears the draft', () => {
    const result = sendDraft(readyState());
    assert.equal(result.status, 'sent');
    if (result.status !== 'sent') return;
    const [sent, reply] = result.state.messages.slice(-2);
    assert.equal(sent.quotedId, BUS_REPLY_ID);
    assert.equal(sent.photo, true);
    assert.equal(reply.providerLabel, 'DeepSeek');
    assert.ok(reply.why!.memoryIds.includes(COMMUTE_MEMORY_ID));
    assert.deepEqual(result.state.draft, { text: '', quotedId: null, photo: false });
  });

  it('answers interview questions from the current plan without unmuting it', () => {
    const state = moveInterviewToThursday(readyState());
    const result = sendDraft({
      ...state,
      draft: { text: 'When is my interview?', quotedId: null, photo: false },
    });
    assert.ok(result.status === 'sent');
    assert.match(result.state.messages.at(-1)!.text, /thursday 21 january, 10 am/);
    assert.equal(getPlan(result.state, 'interview').muted, true);
  });
});

describe('sample storage', () => {
  it('round-trips and drops an unfinished connection screen on restart', () => {
    const { adapter } = memoryAdapter();
    const state: SampleState = {
      ...createSampleState(),
      draft: { text: 'half a thought', quotedId: BUS_REPLY_ID, photo: true },
      stack: [{ screen: 'settings' }, { screen: 'connect', role: 'chat' }],
    };
    saveSampleState(state, adapter);
    const restored = loadSampleState(adapter);
    assert.deepEqual(restored.draft, state.draft);
    assert.deepEqual(restored.stack, [{ screen: 'settings' }]);
  });

  it('never touches the owner’s record and leaves nothing behind when cleared', () => {
    const owner = '{"schemaVersion":1,"mine":true}';
    const { adapter, data } = memoryAdapter({ [STORAGE_KEY]: owner });
    let state = prepareAhead(readyState());
    state = advanceTo(state, SAMPLE_NINE);
    saveSampleState(state, adapter);
    assert.equal(data.get(STORAGE_KEY), owner);

    clearSampleState(adapter);
    assert.deepEqual([...data.keys()], [STORAGE_KEY]);
    assert.deepEqual(loadSampleState(adapter), createSampleState());
    assert.equal(loadSampleState(adapter).now, SAMPLE_START);
  });

  it('opens fresh when the stored sample is unreadable', () => {
    for (const bad of ['{', '{"schemaVersion":2}', '{"schemaVersion":1,"now":"later"}']) {
      const { adapter } = memoryAdapter({ [SAMPLE_STATE_KEY]: bad });
      assert.deepEqual(loadSampleState(adapter), createSampleState());
    }
  });
});
