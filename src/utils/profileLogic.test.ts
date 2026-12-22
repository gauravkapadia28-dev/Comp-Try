import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { STORAGE_KEY } from '../constants/build';
import type { NavStackFrame, StorageAdapter } from '../types/companion';
import { createEmptyState } from './companionLogic';
import {
  applyManualTextsFirst,
  applyQuietTexterDecision,
  createDefaultTextingPreference,
  createEmptyCustomDetail,
  createEmptyPerson,
  createEmptyStory,
  formatHeightSummary,
  groupCustomDetailsByField,
  popNavFrame,
  pushNavFrame,
  removeBehaviourTag,
  searchProfile,
  type SearchableProfileSnapshot,
} from './profileLogic';
import { loadAppState } from './storage';

const NOW = '2027-01-15T10:00:00.000Z';

function makeMemoryAdapter(initial: Record<string, string>): StorageAdapter {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe('navStack push/pop', () => {
  it('pushes side-trip frames, deduplicates consecutive identical frames, and pops cleanly', () => {
    const f1: NavStackFrame = {
      screen: 'topic',
      topicId: 'relationship',
      routeMode: 'creation-guided',
      focusId: 'd1',
    };
    const f2: NavStackFrame = {
      screen: 'topic',
      topicId: 'life-story',
      routeMode: 'creation-direct',
      focusId: 'story-1',
    };
    let stack = pushNavFrame([], f1);
    stack = pushNavFrame(stack, f1); // duplicate ignored
    assert.equal(stack.length, 1);

    stack = pushNavFrame(stack, f2);
    assert.equal(stack.length, 2);

    const p1 = popNavFrame(stack);
    assert.deepEqual(p1.popped, f2);
    assert.equal(p1.nextStack.length, 1);

    const p2 = popNavFrame(p1.nextStack);
    assert.deepEqual(p2.popped, f1);
    assert.equal(p2.nextStack.length, 0);

    const p3 = popNavFrame(p2.nextStack);
    assert.equal(p3.popped, null);
    assert.deepEqual(p3.nextStack, []);
  });
});

describe('behaviour quiet texter tag & manual override', () => {
  it('keeps manual texting preference after removing quiet texter tag', () => {
    const approved = applyQuietTexterDecision(createDefaultTextingPreference(), 'approved');
    assert.equal(approved.textsFirst, 'rarely');
    assert.equal(approved.source, 'quiet-texter');

    const manual = applyManualTextsFirst(approved, 'often', true);
    assert.equal(manual.textsFirst, 'often');
    assert.equal(manual.source, 'manual');
    assert.equal(manual.manualAfterTag, true);

    const removed = removeBehaviourTag(['quiet texter', 'night owl'], 'quiet texter', manual);
    assert.deepEqual(removed.nextTags, ['night owl']);
    assert.equal(removed.nextPref.textsFirst, 'often');
    assert.equal(removed.nextPref.source, 'manual');
  });

  it('restores Sometimes when removing quiet texter if the user never made a manual override', () => {
    const approved = applyQuietTexterDecision(createDefaultTextingPreference(), 'approved');
    const removed = removeBehaviourTag(['quiet texter'], 'quiet texter', approved);
    assert.deepEqual(removed.nextTags, []);
    assert.equal(removed.nextPref.textsFirst, 'sometimes');
    assert.equal(removed.nextPref.source, 'default');
  });

  it('keep-only preserves Sometimes without changing texting preference', () => {
    const kept = applyQuietTexterDecision(createDefaultTextingPreference(), 'keep-only');
    assert.equal(kept.textsFirst, 'sometimes');
    assert.equal(kept.source, 'default');
    assert.equal(kept.quietTexterDecision, 'keep-only');
  });
});

describe('formatHeightSummary & groupCustomDetailsByField', () => {
  it('formats cm, ft-in, and in heights accurately', () => {
    assert.equal(
      formatHeightSummary({ value: '168', inches: '', unit: 'cm', note: 'slouching' }),
      '168 cm · slouching'
    );
    assert.equal(
      formatHeightSummary({ value: '5', inches: '6', unit: 'ft-in', note: '' }),
      '5 ft 6 in'
    );
    assert.equal(
      formatHeightSummary({ value: '66', inches: '', unit: 'in', note: '' }),
      '66 in'
    );
    assert.equal(formatHeightSummary(undefined), '');
  });

  it('groups named fields before Unfiled and skips blank entries', () => {
    const unfiled = createEmptyCustomDetail('d1', { fieldName: '', text: 'Carries peppermint tea' }, NOW);
    const keepsake = createEmptyCustomDetail('d2', { fieldName: 'Keepsakes', text: 'Blue tin of tickets' }, NOW);
    const empty = createEmptyCustomDetail('d3', { fieldName: 'Notes', text: '   ' }, NOW);
    const groups = groupCustomDetailsByField([unfiled, keepsake, empty]);
    assert.equal(groups.length, 2);
    assert.equal(groups[0].fieldName, 'Keepsakes');
    assert.equal(groups[0].isUnfiled, false);
    assert.equal(groups[1].fieldName, 'Unfiled');
    assert.equal(groups[1].isUnfiled, true);
  });
});

describe('searchProfile offline', () => {
  const leela = createEmptyPerson('p-leela', 'Leela', { isFriend: true }, NOW);
  const story = {
    ...createEmptyStory('s-film', 'Film club meeting', NOW),
    account: 'Shared popcorn after the screening',
    personIds: [leela.id],
  };
  const quote = 'Mina keeps the train tickets from her trips with Leela in a blue tin.';
  const detail = createEmptyCustomDetail(
    'cd-1',
    {
      fieldName: 'Keepsakes',
      text: 'Train tickets from trips with Leela in a blue tin.',
      tags: ['rail trips'],
      linkedPersonIds: [leela.id],
      sourceQuote: quote,
      sourceSpan: { start: 18, end: 18 + quote.length },
    },
    NOW
  );
  const snapshot: SearchableProfileSnapshot = {
    bio: `Intro paragraph.\n\n${quote}`,
    appearance: 'Wears green glasses',
    topics: {},
    activities: [],
    shifts: [],
    people: [leela],
    stories: [story],
    residentPersonIds: [leela.id],
    height: { value: '168', inches: '', unit: 'cm', note: '' },
    marks: [],
    behaviourTags: ['quiet texter'],
    familyEntries: [],
    interestEntries: [],
    customDetails: [detail],
  };

  it('groups Keepsake and Bio passage for "blue tin" and supports tag/person/topic filters', () => {
    const res = searchProfile(snapshot, {
      query: 'blue tin',
      topicFilter: '',
      tagFilter: '',
      personFilter: '',
    });
    assert.equal(res.length, 1);
    assert.equal(res[0].kind, 'custom-detail');
    assert.equal(res[0].topicLabel, 'Keepsakes');
    assert.equal(res[0].alsoInBio, true);
    assert.deepEqual(res[0].linkedPersonNames, ['Leela']);

    const filtered = searchProfile(snapshot, {
      query: 'blue tin',
      topicFilter: 'Keepsakes',
      tagFilter: 'rail trips',
      personFilter: leela.id,
    });
    assert.equal(filtered.length, 1);

    const wrongTag = searchProfile(snapshot, {
      query: 'blue tin',
      topicFilter: '',
      tagFilter: 'quiet texter',
      personFilter: '',
    });
    assert.equal(wrongTag.length, 0);
  });
});

describe('Pass 1-4 -> Pass 5 storage migration', () => {
  it('migrates legacy state cleanly with empty Pass 5 defaults and zero prefilled examples', () => {
    const legacy = {
      ...createEmptyState(),
      buildId: 'pass-4-20261221.1',
    };
    const loaded = loadAppState(makeMemoryAdapter({ [STORAGE_KEY]: JSON.stringify(legacy) }));
    assert.equal(loaded.status, 'ok');
    if (loaded.status === 'ok') {
      assert.deepEqual(loaded.state.navStack, []);
      assert.equal(loaded.state.searchReturn, null);
      assert.deepEqual(loaded.state.draft?.people ?? [], []);
      assert.deepEqual(loaded.state.draft?.stories ?? [], []);
      assert.deepEqual(loaded.state.draft?.customDetails ?? [], []);
      assert.deepEqual(loaded.state.draft?.behaviourTags ?? [], []);
    }
  });
});
