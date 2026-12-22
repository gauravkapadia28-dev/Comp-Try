import { getProviderName } from '../constants/providers';
import { formatTimeLabel } from '../constants/schedule';
import {
  addHours,
  clockOf,
  dateOf,
  formatDate,
  formatLongDate,
  isSampleClock,
  isSampleDate,
  isWithinQuietHours,
  type SampleTime,
} from './clock';
import {
  BUS_REPLY_ID,
  COMMUTE_MEMORY_ID,
  PRACTICE_MEMORY_ID,
  SAMPLE_NINE,
  SAMPLE_START,
} from './data';
import type {
  SampleMemory,
  SampleMessage,
  SamplePlan,
  SamplePlanId,
  SamplePrepared,
  SampleRun,
  SampleRunRow,
  SampleState,
  SampleWhy,
} from './types';

export function getPlan(state: SampleState, id: SamplePlanId): SamplePlan {
  return state.plans.find((plan) => plan.id === id)!;
}

export function getMessage(state: SampleState, id: string | null | undefined) {
  return state.messages.find((message) => message.id === id);
}

export function planTime(plan: SamplePlan): SampleTime {
  return `${plan.date}T${plan.time}`;
}

export function formatPlanWhen(plan: Pick<SamplePlan, 'date' | 'time'>): string {
  return `${formatDate(plan.date)} · ${formatTimeLabel(plan.time)}`;
}

export function searchMemories(memories: SampleMemory[], query: string): SampleMemory[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return memories;
  return memories.filter((memory) => {
    const text = [memory.text, ...memory.topics].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

/* ───────────── Messages Mina starts ───────────── */

/** Mina would ask about a plan on the evening it happens. */
const CHECK_IN_CLOCK = '19:00';

const OUTREACH_LABEL: Record<SamplePlanId, string> = {
  practice: 'Practice reminder',
  interview: 'Interview check-in',
};

function buildOutreach(plan: SamplePlan): SamplePrepared {
  const kind = plan.id === 'practice' ? 'reminder' : 'check-in';
  const dueAt = kind === 'reminder' ? planTime(plan) : `${plan.date}T${CHECK_IN_CLOCK}`;
  return {
    key: `${plan.id}:${kind}:${dueAt}`,
    planId: plan.id,
    kind,
    dueAt,
    text: kind === 'reminder' ? 'ready to practise?' : 'did the interview go ahead?',
  };
}

function deliveredId(item: SamplePrepared): string {
  return `outreach-${item.key}`;
}

function wasDelivered(state: SampleState, item: SamplePrepared): boolean {
  return state.messages.some((message) => message.id === deliveredId(item));
}

interface Hold {
  reason: string;
  fix?: SampleRunRow['fix'];
}

/** The user's own choices about this plan come before anything the app is allowed to do. */
function getPlanHold(plan: SamplePlan): Hold | null {
  if (plan.id === 'interview' && plan.muted) return { reason: 'Muted', fix: 'plan' };
  if (plan.id === 'practice' && !plan.reminder) {
    return { reason: 'No reminder requested', fix: 'plan' };
  }
  return null;
}

function getPermissionHold(state: SampleState, item: SamplePrepared): Hold | null {
  if (!state.textsFirst) return { reason: 'Texting first is off', fix: 'settings' };
  if (!state.backgroundWork) return { reason: 'Background work is off', fix: 'settings' };
  if (isWithinQuietHours(clockOf(item.dueAt), state.quietFrom, state.quietUntil)) {
    return {
      reason: `Quiet hours start at ${formatTimeLabel(state.quietFrom)}`,
      fix: 'settings',
    };
  }
  return null;
}

export type ReminderStatus =
  | { kind: 'off' | 'ready' | 'delivered' | 'waiting' | 'passed' }
  | { kind: 'blocked'; reason: string; fix?: SampleRunRow['fix'] };

/** Where the practice reminder stands, in the order the user can act on it. */
export function getReminderStatus(state: SampleState): ReminderStatus {
  const plan = getPlan(state, 'practice');
  const item = buildOutreach(plan);
  if (wasDelivered(state, item)) return { kind: 'delivered' };
  if (!plan.reminder) return { kind: 'off' };
  if (item.dueAt <= state.now) return { kind: 'passed' };
  const hold: Hold | null = !state.providers.chat
    ? { reason: 'Chat isn’t connected', fix: 'connect' }
    : getPermissionHold(state, item);
  if (hold) return { kind: 'blocked', ...hold };
  return state.prepared.some((p) => p.key === item.key)
    ? { kind: 'ready' }
    : { kind: 'waiting' };
}

export function hasQuietHoursClash(state: SampleState): boolean {
  const plan = getPlan(state, 'practice');
  return (
    plan.reminder &&
    planTime(plan) > state.now &&
    isWithinQuietHours(plan.time, state.quietFrom, state.quietUntil)
  );
}

/**
 * Withdraws anything written ahead that no longer matches the user's plans.
 * Turning texting first off also withdraws it, so turning it back on starts fresh.
 */
export function withdrawStale(state: SampleState): SampleState {
  const current = new Set(
    state.plans.filter((plan) => !getPlanHold(plan)).map((plan) => buildOutreach(plan).key)
  );
  const prepared = state.textsFirst
    ? state.prepared.filter((item) => current.has(item.key))
    : [];
  return prepared.length === state.prepared.length ? state : { ...state, prepared };
}

/** Writes ahead for the next day. Delivers nothing and schedules nothing. */
export function prepareAhead(state: SampleState): SampleState {
  const horizon = addHours(state.now, 24);
  const prepared = [...state.prepared];
  const rows = state.plans.map((plan): SampleRunRow => {
    const item = buildOutreach(plan);
    const label = OUTREACH_LABEL[plan.id];
    const row = (outcome: string, fix?: SampleRunRow['fix']) => ({
      planId: plan.id,
      label,
      outcome,
      fix,
    });
    if (wasDelivered(state, item)) return row('Already delivered');
    const planHold = getPlanHold(plan);
    if (planHold) return row(`Not prepared. ${planHold.reason}.`, planHold.fix);
    if (item.dueAt <= state.now) return row('Not prepared. Its time has passed.', 'plan');
    if (item.dueAt > horizon) return row('Not prepared. It isn’t due in the next day.');
    if (!state.providers.chat) return row('Not prepared. Chat isn’t connected.', 'connect');
    const hold = getPermissionHold(state, item);
    if (hold) return row(`Not prepared. ${hold.reason}.`, hold.fix);
    if (!prepared.some((p) => p.key === item.key)) prepared.push(item);
    return row(`Ready for ${formatPlanWhen({ date: dateOf(item.dueAt), time: clockOf(item.dueAt) })}`);
  });
  return {
    ...state,
    prepared,
    lastRun: { title: 'Prepared ahead', summary: 'Nothing has been sent.', rows },
  };
}

/**
 * Moves the sample clock and delivers whatever was already written for that stretch.
 * Every condition is checked again at delivery. A message id comes from its plan and
 * time, so running the same moment twice can't add it twice.
 */
function deliverThrough(state: SampleState, to: SampleTime, title: string): SampleState {
  const messages = [...state.messages];
  const remaining: SamplePrepared[] = [];
  const outcomes = new Map<SamplePlanId, SampleRunRow>();
  let delivered = 0;

  for (const item of [...state.prepared].sort((a, b) => a.dueAt.localeCompare(b.dueAt))) {
    if (item.dueAt > to) {
      remaining.push(item);
      continue;
    }
    const label = OUTREACH_LABEL[item.planId];
    const add = (outcome: string, fix?: SampleRunRow['fix']) =>
      outcomes.set(item.planId, { planId: item.planId, label, outcome, fix });

    if (messages.some((message) => message.id === deliveredId(item))) {
      add('Already delivered. Not sent again.');
      continue;
    }
    const hold = getPlanHold(getPlan(state, item.planId)) ?? getPermissionHold(state, item);
    if (hold) {
      add(`Held back. ${hold.reason}.`, hold.fix);
      continue;
    }
    messages.push({
      id: deliveredId(item),
      role: 'companion',
      text: item.text,
      at: item.dueAt,
      origin: 'outreach',
      why: {
        note:
          item.kind === 'reminder'
            ? 'You asked for this reminder. It doesn’t depend on the interview.'
            : 'She was following up on your plan.',
        memoryIds: [],
        planId: item.planId,
      },
    });
    delivered += 1;
    add(`Delivered once at ${formatTimeLabel(clockOf(item.dueAt))}`);
  }

  const rows = state.plans.map((plan): SampleRunRow => {
    const known = outcomes.get(plan.id);
    if (known) return known;
    const item = buildOutreach(plan);
    const label = OUTREACH_LABEL[plan.id];
    if (wasDelivered(state, item)) {
      return { planId: plan.id, label, outcome: 'Already delivered. Not sent again.' };
    }
    const hold = getPlanHold(plan);
    if (hold) {
      return { planId: plan.id, label, outcome: `None. ${hold.reason}.`, fix: hold.fix };
    }
    if (item.dueAt > to) return { planId: plan.id, label, outcome: 'None. Not due yet.' };
    return { planId: plan.id, label, outcome: 'None. Nothing was prepared.' };
  });

  messages.sort((a, b) => a.at.localeCompare(b.at));
  return {
    ...state,
    now: to > state.now ? to : state.now,
    messages,
    prepared: remaining,
    lastRun: {
      title,
      summary:
        delivered === 0
          ? 'No new messages.'
          : `${delivered} new ${delivered === 1 ? 'message' : 'messages'} from Mina.`,
      rows,
    },
  };
}

function describeMoment(time: SampleTime): string {
  return dateOf(time) === dateOf(SAMPLE_START)
    ? formatTimeLabel(clockOf(time))
    : `${formatDate(dateOf(time))}, ${formatTimeLabel(clockOf(time))}`;
}

export function advanceTo(state: SampleState, to: SampleTime): SampleState {
  if (to <= state.now) return state;
  return deliverThrough(state, to, `Clock moved to ${describeMoment(to)}`);
}

/**
 * Runs nine o'clock again as if the phone had woken twice for it. The reminder goes back
 * in the queue first, so only the delivery check stands between it and a duplicate.
 */
export function replayNine(state: SampleState): SampleState {
  if (state.now < SAMPLE_NINE) return state;
  const item = buildOutreach(getPlan(state, 'practice'));
  const queued =
    wasDelivered(state, item) && !state.prepared.some((p) => p.key === item.key)
      ? [...state.prepared, item]
      : state.prepared;
  return deliverThrough({ ...state, prepared: queued }, SAMPLE_NINE, 'Replayed 9 pm');
}

export function summariseRun(run: SampleRun): string {
  return [
    `${run.title}.`,
    run.summary,
    ...run.rows.map((row) => `${row.label}: ${row.outcome.replace(/\.$/, '')}.`),
  ].join(' ');
}

/* ───────────── Changing plans ───────────── */

export type SavePlanResult =
  | { ok: true; state: SampleState; message: string }
  | { ok: false; message: string };

/** Moves one plan. Mute, reminders and every other plan stay as they were. */
export function savePlanDraft(state: SampleState): SavePlanResult {
  const edit = state.planDraft;
  if (!edit) return { ok: false, message: 'Nothing to save.' };
  if (!isSampleDate(edit.date)) return { ok: false, message: 'Choose a date, or cancel.' };
  if (!isSampleClock(edit.time)) return { ok: false, message: 'Choose a time, or cancel.' };
  const plan = getPlan(state, edit.planId);
  const moved = { ...plan, date: edit.date, time: edit.time };
  const next = withdrawStale({
    ...state,
    planDraft: null,
    plans: state.plans.map((item) => (item.id === plan.id ? moved : item)),
  });
  const when = `${formatLongDate(moved.date)}, ${formatTimeLabel(moved.time)}`;
  return {
    ok: true,
    state: next,
    message: `Moved to ${when}.${moved.muted ? ' Still muted.' : ''}`,
  };
}

/* ───────────── Sending a reply ───────────── */

export function canSend(state: SampleState): boolean {
  return state.draft.text.trim().length > 0 || state.draft.photo;
}

/** Answers from what this sample holds. Anything else gets a plainly labelled fallback. */
function buildReply(state: SampleState): { text: string; why: SampleWhy } {
  const { text, quotedId, photo } = state.draft;
  const words = text.toLowerCase();
  const interview = getPlan(state, 'interview');
  const practice = getPlan(state, 'practice');

  if (/\binterview\b/.test(words)) {
    const when = `${formatLongDate(interview.date).toLowerCase()}, ${formatTimeLabel(interview.time)}`;
    const passed = planTime(interview) <= state.now;
    return {
      text: passed
        ? `i’ve still got ${when}, but that’s been and gone. what’s the new date?`
        : interview.muted
          ? `${when}. i’ll leave it to you to bring up after`
          : `${when}. i’ll ask how it went that evening`,
      why: {
        note: interview.muted
          ? 'You asked, so she answered. She still won’t bring it up first.'
          : 'You asked about this plan.',
        memoryIds: [],
        planId: 'interview',
      },
    };
  }

  if (/\b(practi[cs]e|practi[cs]ing|remind|reminder|nine|9)\b/.test(words)) {
    const when = `${formatLongDate(practice.date).toLowerCase()}, ${formatTimeLabel(practice.time)}`;
    return {
      text: practice.reminder ? `${when}. you asked me to nudge you` : `${when}. no nudge, you said`,
      why: { note: 'You asked about this plan.', memoryIds: [], planId: 'practice' },
    };
  }

  if (quotedId === BUS_REPLY_ID || /\b(bus|commute|8:10)\b/.test(words)) {
    return {
      text: photo
        ? 'ok, that one’s nasty. read it to me on the 8:10 and i’ll play the interviewer'
        : 'the 8:10 it is. bring your worst question',
      why: {
        note: 'She used your usual bus and how practising on it went last time.',
        memoryIds: [COMMUTE_MEMORY_ID, PRACTICE_MEMORY_ID],
      },
    };
  }

  return {
    text: 'This sample only knows about the 8:10 bus, tonight’s practice and the interview. Ask about one of those.',
    why: { note: 'Nothing in this sample matched your message.', memoryIds: [] },
  };
}

export type SendResult =
  | { status: 'sent'; state: SampleState }
  | { status: 'needs-connection' | 'empty' };

export function sendDraft(state: SampleState): SendResult {
  if (!canSend(state)) return { status: 'empty' };
  if (!state.providers.chat) return { status: 'needs-connection' };
  const count = state.messages.filter((message) => message.origin === 'sent').length + 1;
  const quoted = getMessage(state, state.draft.quotedId);
  const sent: SampleMessage = {
    id: `sent-${count}`,
    role: 'user',
    text: state.draft.text.trim(),
    at: state.now,
    origin: 'sent',
    ...(quoted ? { quotedId: quoted.id } : {}),
    ...(state.draft.photo ? { photo: true } : {}),
  };
  const answer = buildReply(state);
  const reply: SampleMessage = {
    id: `reply-${count}`,
    role: 'companion',
    text: answer.text,
    at: state.now,
    origin: 'reply',
    providerLabel: getProviderName(state.providers.chat) ?? undefined,
    why: { ...answer.why, answersId: sent.id },
  };
  return {
    status: 'sent',
    state: {
      ...state,
      messages: [...state.messages, sent, reply],
      draft: { text: '', quotedId: null, photo: false },
      chatPosition: null,
    },
  };
}
