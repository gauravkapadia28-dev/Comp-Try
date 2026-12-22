import { BUILD_ID } from '../constants/build';
import type { SampleState } from './types';

export const SAMPLE_START = '2027-01-20T20:55';
export const SAMPLE_NINE = '2027-01-20T21:00';
export const SAMPLE_THURSDAY_EVENING = '2027-01-21T19:30';

/** The reply the review follows back to its source. */
export const BUS_REPLY_ID = 'mina-810';
export const COMMUTE_MEMORY_ID = 'memory-commute';
export const PRACTICE_MEMORY_ID = 'memory-practice-on-bus';

/** Always built from scratch, so a reset can't inherit anything from an earlier run. */
export function createSampleState(): SampleState {
  return {
    schemaVersion: 1,
    buildId: BUILD_ID,
    now: SAMPLE_START,
    messages: [
      {
        id: 'user-commute',
        role: 'user',
        text: 'Heading out. I usually take the 8:10 bus to work.',
        at: '2027-01-11T07:52',
      },
      {
        id: 'mina-commute',
        role: 'companion',
        text: 'noted. no long stories from me at 8:09',
        at: '2027-01-11T07:58',
        why: {
          note: 'She was answering your message.',
          memoryIds: [],
          answersId: 'user-commute',
        },
      },
      {
        id: 'user-window-seat',
        role: 'user',
        text: 'On the bus to work. Got the window seat for once.',
        at: '2027-01-14T08:16',
      },
      {
        id: 'mina-window-seat',
        role: 'companion',
        text: 'living the dream',
        at: '2027-01-14T08:21',
        why: {
          note: 'She was answering your message.',
          memoryIds: [],
          answersId: 'user-window-seat',
        },
      },
      {
        id: 'user-questions',
        role: 'user',
        text: 'Can you throw me an interview question before my stop?',
        at: '2027-01-15T08:19',
      },
      {
        id: 'mina-questions',
        role: 'companion',
        text: 'ok. tell me about a time you fixed something nobody asked you to fix',
        at: '2027-01-15T08:20',
        why: {
          note: 'You asked for a question on the way to work.',
          memoryIds: [COMMUTE_MEMORY_ID],
          answersId: 'user-questions',
        },
      },
      {
        id: 'user-easier',
        role: 'user',
        text: 'That was good. Easier than practising at my desk.',
        at: '2027-01-15T08:31',
      },
      {
        id: 'user-interview',
        role: 'user',
        text: 'Interview is Monday at ten. I’ll bring it up myself after, so don’t ask.',
        at: '2027-01-16T11:05',
      },
      {
        id: 'mina-interview',
        role: 'companion',
        text: 'ok. not a word from me',
        at: '2027-01-16T11:07',
        why: {
          note: 'You asked her to leave the interview to you.',
          memoryIds: [],
          planId: 'interview',
          answersId: 'user-interview',
        },
      },
      {
        id: 'user-postponed',
        role: 'user',
        text: 'They pushed the interview back. Still waiting for the new date.',
        at: '2027-01-18T09:12',
      },
      {
        id: 'user-reminder',
        role: 'user',
        text: 'Remind me to practise at nine tomorrow night?',
        at: '2027-01-19T21:20',
      },
      {
        id: 'mina-reminder',
        role: 'companion',
        text: 'nine. i’ll nudge you',
        at: '2027-01-19T21:24',
        why: {
          note: 'You asked for a reminder.',
          memoryIds: [],
          planId: 'practice',
          answersId: 'user-reminder',
        },
      },
      {
        id: 'user-not-enough',
        role: 'user',
        text: 'One evening of practice isn’t going to be enough.',
        at: '2027-01-20T20:38',
      },
      {
        id: BUS_REPLY_ID,
        role: 'companion',
        text: 'want to practise on the 8:10 tomorrow as well?',
        at: '2027-01-20T20:41',
        why: {
          note: 'You wanted more practice, and she remembered how you get to work.',
          memoryIds: [COMMUTE_MEMORY_ID],
          answersId: 'user-not-enough',
        },
      },
    ],
    memories: [
      {
        id: COMMUTE_MEMORY_ID,
        text: 'You usually take the 8:10 bus to work',
        kind: 'told',
        pinned: true,
        topics: ['commute', 'travel', 'work'],
        sourceIds: ['user-commute', 'user-window-seat'],
      },
      {
        id: PRACTICE_MEMORY_ID,
        text: 'You like practising interviews on the bus to work',
        kind: 'guess',
        pinned: false,
        topics: ['commute', 'interview', 'practice'],
        sourceIds: ['user-questions', 'user-easier'],
      },
    ],
    plans: [
      {
        id: 'interview',
        title: 'Job interview',
        date: '2027-01-18',
        time: '10:00',
        muted: true,
        reminder: false,
        sourceId: 'user-interview',
      },
      {
        id: 'practice',
        title: 'Practise interview answers',
        date: '2027-01-20',
        time: '21:00',
        muted: false,
        reminder: true,
        sourceId: 'user-reminder',
      },
    ],
    draft: {
      text: 'Yes please. This is the question I keep freezing on.',
      quotedId: BUS_REPLY_ID,
      photo: true,
    },
    providers: { chat: null, help: null },
    textsFirst: false,
    backgroundWork: false,
    quietFrom: '21:00',
    quietUntil: '07:00',
    prepared: [],
    lastRun: null,
    planDraft: null,
    stack: [],
    chatPosition: null,
  };
}
