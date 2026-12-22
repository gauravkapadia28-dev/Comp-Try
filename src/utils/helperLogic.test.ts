import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { STORAGE_KEY } from '../constants/build';
import type { HelperSnapshot, StorageAdapter } from '../types/companion';
import { createEmptyActivity, createEmptyShift, createEmptyState } from './companionLogic';
import {
  applyAcceptedSuggestions,
  createEmptyHelperMemory,
  extractBioSuggestions,
  findExactTextRange,
  getCorrectionForShift,
  getPendingSuggestionCount,
  getShiftCorrectionBadge,
  isHelperReviewReopenable,
  parseTimePhrase,
  reconcileSuggestionsWithLiveState,
} from './helperLogic';
import { loadAppState } from './storage';

const SAMPLE_BIO = 'Mina studies accounting. On Fridays she works at the bookshop until 9 pm.';
const NOW = '2027-01-15T10:00:00.000Z';

function emptySnapshot(): HelperSnapshot {
  return { activities: [], shifts: [] };
}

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

describe('parseTimePhrase', () => {
  it('parses 12-hour and 24-hour times cleanly', () => {
    assert.equal(parseTimePhrase('9 pm'), '21:00');
    assert.equal(parseTimePhrase('9:30am'), '09:30');
    assert.equal(parseTimePhrase('12 am'), '00:00');
    assert.equal(parseTimePhrase('12 pm'), '12:00');
    assert.equal(parseTimePhrase('17:45'), '17:45');
    assert.equal(parseTimePhrase('invalid'), '');
  });
});

describe('extractBioSuggestions', () => {
  it('extracts accounting, bookshop, and start-optional Friday until 9 pm shift from the exact sample', () => {
    const out = extractBioSuggestions(SAMPLE_BIO, 0, emptySnapshot(), createEmptyHelperMemory());
    assert.equal(out.unsupportedNote, null);
    assert.equal(out.items.length, 3);

    const accounting = out.items.find((i) => i.fingerprint === 'activity:accounting');
    const bookshop = out.items.find((i) => i.fingerprint === 'activity:bookshop');
    const shift = out.items.find((i) => i.kind === 'shift');

    assert.ok(accounting);
    assert.equal(accounting.group, 'career');
    assert.equal(accounting.activityTitle, 'Accounting');
    assert.equal(accounting.originalQuote, 'Mina studies accounting.');
    assert.equal(
      SAMPLE_BIO.slice(accounting.sourceSpan.start, accounting.sourceSpan.end),
      'Mina studies accounting.'
    );

    assert.ok(bookshop);
    assert.equal(bookshop.group, 'career');
    assert.equal(bookshop.activityTitle, 'Bookshop');
    assert.equal(bookshop.originalQuote, 'On Fridays she works at the bookshop until 9 pm.');

    assert.ok(shift && shift.shiftProposal);
    assert.equal(shift.group, 'routines');
    assert.equal(shift.shiftProposal.activityTitle, 'Bookshop');
    assert.equal(shift.shiftProposal.dayOfWeek, 4);
    assert.equal(shift.shiftProposal.startTime, '');
    assert.equal(shift.shiftProposal.endTime, '21:00');
    assert.equal(
      SAMPLE_BIO.slice(shift.sourceSpan.start, shift.sourceSpan.end),
      shift.originalQuote
    );
  });

  it('tracks exact Bio offsets when extracting a selected passage', () => {
    const selected = 'On Fridays she works at the bookshop until 9 pm.';
    const offsetBase = SAMPLE_BIO.indexOf(selected);
    const out = extractBioSuggestions(
      selected,
      offsetBase,
      emptySnapshot(),
      createEmptyHelperMemory()
    );
    assert.equal(out.items.length, 2);
    const shift = out.items.find((i) => i.kind === 'shift');
    assert.ok(shift);
    assert.deepEqual(shift.sourceSpan, { start: offsetBase, end: offsetBase + selected.length });
    assert.deepEqual(
      findExactTextRange(SAMPLE_BIO, shift.sourceSpan, shift.originalQuote),
      shift.sourceSpan
    );
  });

  it('returns an honest unsupported note without fabricating analysis for arbitrary text', () => {
    const out = extractBioSuggestions(
      'She likes rainy walks and collects ceramic mugs.',
      0,
      emptySnapshot(),
      createEmptyHelperMemory()
    );
    assert.equal(out.items.length, 0);
    assert.ok(out.unsupportedNote && out.unsupportedNote.includes('local demo'));
  });
});

describe('applyAcceptedSuggestions & correction memory', () => {
  it('saves Friday->Thursday correction, keeps original wording, and respects it on repeat requests', () => {
    const memory = createEmptyHelperMemory();
    const out = extractBioSuggestions(SAMPLE_BIO, 0, emptySnapshot(), memory);
    const shift = out.items.find((i) => i.kind === 'shift')!;
    const editedItems = out.items.map((item) =>
      item.id === shift.id && item.shiftProposal
        ? {
            ...item,
            editedShift: {
              label: item.shiftProposal.label,
              dayOfWeek: 3 as const, // Thursday
              startTime: '',
              endTime: '21:00',
              note: '',
            },
          }
        : item
    );

    const badge = getShiftCorrectionBadge(editedItems.find((i) => i.id === shift.id)!);
    assert.equal(badge, 'Thursday (Bio says Fridays)');

    const applied = applyAcceptedSuggestions(
      editedItems,
      editedItems.map((i) => i.id),
      emptySnapshot(),
      [],
      [],
      [],
      [],
      NOW
    );

    assert.equal(applied.nextActivities.length, 2);
    assert.equal(applied.nextShifts.length, 1);
    assert.equal(applied.nextShifts[0].dayOfWeek, 3);
    assert.equal(applied.nextShifts[0].startTime, '');
    assert.equal(applied.nextShifts[0].endTime, '21:00');
    assert.equal(applied.nextCorrections.length, 1);

    const corr = getCorrectionForShift(applied.nextShifts[0].id, applied.nextCorrections);
    assert.ok(corr);
    assert.equal(corr.originalDay, 4);
    assert.equal(corr.correctedDay, 3);
    assert.equal(corr.originalQuote, 'On Fridays she works at the bookshop until 9 pm.');

    // Repeat request must respect the saved Thursday correction
    const repeat = extractBioSuggestions(
      SAMPLE_BIO,
      0,
      { activities: applied.nextActivities, shifts: applied.nextShifts },
      { ...memory, corrections: applied.nextCorrections }
    );
    const repeatShift = repeat.items.find((i) => i.kind === 'shift')!;
    assert.equal(repeatShift.status, 'already-there');
    assert.ok(repeatShift.statusReason?.includes('Thursday'));
    assert.ok(repeatShift.statusReason?.includes('Friday'));
  });

  it('reuses existing Bookshop and marks Friday hours stale when edited to Thursday while held', () => {
    const existingBookshop = createEmptyActivity('act-bookshop', 'Bookshop', NOW);
    const existingFridayShift = {
      ...createEmptyShift(
        'shift-1',
        { activityId: 'act-bookshop', label: 'Bookshop', dayOfWeek: 4 },
        NOW
      ),
      endTime: '21:00',
    };

    const snapshot: HelperSnapshot = {
      activities: [existingBookshop],
      shifts: [existingFridayShift],
    };

    const extracted = extractBioSuggestions(
      SAMPLE_BIO,
      0,
      snapshot,
      createEmptyHelperMemory()
    );

    // While held, user edits actual shift Friday -> Thursday in Routines
    const liveThursdayShift = { ...existingFridayShift, dayOfWeek: 3 as const };
    const reconciled = reconcileSuggestionsWithLiveState(
      extracted.items,
      snapshot,
      [existingBookshop],
      [liveThursdayShift],
      [],
      []
    );

    const accounting = reconciled.find((i) => i.fingerprint === 'activity:accounting')!;
    const bookshop = reconciled.find((i) => i.fingerprint === 'activity:bookshop')!;
    const shift = reconciled.find((i) => i.kind === 'shift')!;

    assert.equal(accounting.status, 'pending');
    assert.equal(bookshop.status, 'already-there');
    assert.equal(bookshop.matchedId, existingBookshop.id);
    assert.equal(shift.status, 'stale');
    assert.equal(shift.statusReason, 'Friday hours left out · You chose Thursday');

    // Applying all IDs adds only Accounting and leaves the Thursday shift untouched
    const applied = applyAcceptedSuggestions(
      reconciled,
      reconciled.map((i) => i.id),
      snapshot,
      [existingBookshop],
      [liveThursdayShift],
      [],
      [],
      NOW
    );
    assert.equal(applied.nextActivities.length, 2);
    assert.equal(
      applied.nextActivities.filter((a) => a.title.toLowerCase() === 'bookshop').length,
      1
    );
    assert.equal(applied.nextShifts.length, 1);
    assert.equal(applied.nextShifts[0].dayOfWeek, 3);
  });

  it('keeps dismissed suggestions suppressed on repeat requests', () => {
    const memory = {
      ...createEmptyHelperMemory(),
      dismissedFingerprints: ['activity:accounting'],
    };
    const out = extractBioSuggestions(SAMPLE_BIO, 0, emptySnapshot(), memory);
    const accounting = out.items.find((i) => i.fingerprint === 'activity:accounting')!;
    assert.equal(accounting.status, 'dismissed');
    assert.equal(accounting.statusReason, 'Dismissed earlier');
  });
});

describe('helper storage migration and reopen rules', () => {
  it('migrates Pass 1-3 state cleanly with empty helper defaults', () => {
    const legacy = {
      schemaVersion: 1,
      buildId: 'pass-3-20261221.1',
      draft: null,
      activeProfile: null,
      pendingEdits: {},
      providerAssignments: { chat: null, help: null },
      messages: [],
      unsentMessage: '',
      updatedAt: NOW,
    };
    const loaded = loadAppState(makeMemoryAdapter({ [STORAGE_KEY]: JSON.stringify(legacy) }));
    assert.equal(loaded.status, 'ok');
    if (loaded.status === 'ok') {
      assert.equal(loaded.state.helperReview, null);
      assert.ok(loaded.state.helperMemory);
      assert.deepEqual(loaded.state.helperMemory.corrections, []);
      assert.deepEqual(loaded.state.helperMemory.dismissedFingerprints, []);
      assert.equal(loaded.state.helperMemory.composer, null);
    }
  });

  it('converts an orphaned working helper review to failed with an honest Retry message on reload', () => {
    const state = {
      ...createEmptyState(),
      helperReview: {
        requestId: 'req-1',
        status: 'working' as const,
        scope: 'whole-bio' as const,
        sourceText: SAMPLE_BIO,
        selectionRange: null,
        instructions: '',
        providerId: 'deepseek' as const,
        snapshot: emptySnapshot(),
        items: [],
        unsupportedNote: null,
        errorMessage: null,
        focusedItemId: null,
        createdAt: NOW,
      },
    };
    const loaded = loadAppState(makeMemoryAdapter({ [STORAGE_KEY]: JSON.stringify(state) }));
    assert.equal(loaded.status, 'ok');
    if (loaded.status === 'ok') {
      assert.ok(loaded.state.helperReview);
      assert.equal(loaded.state.helperReview.status, 'failed');
      assert.ok(loaded.state.helperReview.errorMessage?.includes('Retry'));
      assert.equal(isHelperReviewReopenable(loaded.state.helperReview), true);
      assert.equal(getPendingSuggestionCount(loaded.state.helperReview), 0);
    }
  });
});

describe('Pass 5 blue tin Keepsake extraction', () => {
  it('extracts Keepsakes linked to Leela with exact Bio offsets and reuses existing Leela', () => {
    const sentence = 'Mina keeps the train tickets from her trips with Leela in a blue tin.';
    const prefix = 'Quiet evenings at home.\n\n';
    const bio = `${prefix}${sentence}`;
    const existingLeela = {
      id: 'person-leela-1',
      name: 'Leela',
      note: 'Film club friend',
      isFriend: true,
      isFamily: false,
      whatTogether: '',
      whatsChanged: '',
      callsEachOther: '',
      countsOn: '',
      updatedAt: NOW,
    };

    const out = extractBioSuggestions(
      bio,
      0,
      { activities: [], shifts: [], customDetails: [], people: [existingLeela] },
      createEmptyHelperMemory()
    );
    assert.ok(out.unsupportedNote?.includes('1 sentence'));
    assert.equal(out.items.length, 1);

    const keepsake = out.items[0];
    assert.equal(keepsake.group, 'keepsakes');
    assert.equal(keepsake.kind, 'keepsake');
    assert.ok(keepsake.keepsakeProposal);
    assert.equal(keepsake.keepsakeProposal.fieldName, 'Keepsakes');
    assert.equal(keepsake.keepsakeProposal.personName, 'Leela');
    assert.equal(keepsake.keepsakeProposal.tags.includes('rail trips'), true);
    assert.equal(bio.slice(keepsake.sourceSpan.start, keepsake.sourceSpan.end), sentence);

    const applied = applyAcceptedSuggestions(
      out.items,
      [keepsake.id],
      { activities: [], shifts: [], customDetails: [], people: [existingLeela] },
      [],
      [],
      [],
      [],
      NOW,
      [],
      [existingLeela]
    );

    assert.equal(applied.nextCustomDetails.length, 1);
    assert.equal(applied.nextCustomDetails[0].fieldName, 'Keepsakes');
    assert.deepEqual(applied.nextCustomDetails[0].linkedPersonIds, ['person-leela-1']);
    assert.equal(applied.nextPeople.length, 1);
    assert.equal(applied.nextPeople[0].id, 'person-leela-1');
  });
});


describe('a correction written later in the Bio', () => {
  const extract = (bio: string) => {
    const { items } = extractBioSuggestions(
      bio,
      0,
      { activities: [], shifts: [] },
      createEmptyHelperMemory()
    );
    const shifts = items.filter((item) => item.kind === 'shift');
    return { items, shifts };
  };
  const opening = 'Mina studies accounting. On Fridays she works at the bookshop until 9 pm.';

  it('replaces the earlier day, keeps the end time and points at the correction', () => {
    for (const ending of [
      'Correction: the bookshop shift is on Thursdays, not Fridays.',
      'Actually, not Fridays. I meant Thursdays.',
      'Actually she works at the bookshop on Thursdays.',
    ]) {
      const bio = `${opening} She likes maps. ${ending}`;
      const { items, shifts } = extract(bio);
      assert.equal(shifts.length, 1, ending);
      assert.equal(shifts[0].shiftProposal!.dayOfWeek, 3, ending);
      assert.equal(shifts[0].shiftProposal!.endTime, '21:00', ending);
      const { start, end } = shifts[0].sourceSpan;
      assert.ok(start > opening.length, ending);
      assert.equal(bio.slice(start, end), shifts[0].originalQuote);
      assert.equal(items.filter((item) => item.kind === 'activity').length, 2, ending);
    }
  });

  it('leaves two genuine shifts and unrelated uses of "actually" alone', () => {
    const two = extract(`${opening} She works at the bakery on Mondays until 2 pm.`);
    assert.equal(two.shifts.length, 2);
    const unrelated = extract(`${opening} She actually enjoys it.`);
    assert.equal(unrelated.shifts[0].shiftProposal!.dayOfWeek, 4);
  });
});
