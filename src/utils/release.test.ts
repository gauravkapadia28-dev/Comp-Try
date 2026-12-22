import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BUILD_ID } from '../constants/build';
import type { AcceptedProfile, PendingEdits, PersonEntry } from '../types/companion';
import { getBackDepth, type BackDepthInput } from './backDepth';
import {
  buildActiveProfileFromDraft,
  buildPendingCharacterFromProfile,
  commitTopicSharedEdits,
  createEmptyDraft,
  createEmptyActivity,
  getPendingTopicIds,
  mergeCharacterFields,
} from './companionLogic';
import { createEmptyPerson, createEmptyStory } from './profileLogic';

const NOW = '2026-12-22T00:00:00.000Z';
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

function profile(patch: Partial<AcceptedProfile> = {}): AcceptedProfile {
  return {
    ...buildActiveProfileFromDraft({ ...createEmptyDraft(NOW), name: 'Mina' }, NOW),
    ...patch,
  };
}

test('the service worker and app share one build ID', () => {
  assert.ok(read('public/sw.js').includes(`const BUILD_ID = '${BUILD_ID}';`));
});

test('the app page and manifest use no external or root-absolute addresses', () => {
  const manifest = JSON.parse(read('public/manifest.webmanifest'));
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  for (const icon of manifest.icons) assert.match(icon.src, /^\.\//);
  assert.doesNotMatch(read('index.html'), /https?:\/\//);
  assert.doesNotMatch(read('src/index.css'), /url\("?https?:/);
});

test('saving one topic leaves another topic’s draft private', () => {
  const people: PersonEntry[] = [createEmptyPerson('p1', 'Leela', { isFriend: true }, NOW)];
  const pending: PendingEdits = { topics: {}, people, behaviourTags: ['protective'] };
  const result = commitTopicSharedEdits('friends', profile(), pending);
  assert.deepEqual(result.profile.people, people);
  assert.deepEqual(result.profile.behaviourTags, []);
  assert.deepEqual(result.pendingEdits, { topics: {}, behaviourTags: ['protective'] });
});

test('saving a story also saves the person created from it', () => {
  const people = [createEmptyPerson('p1', 'Asha', { isFriend: true }, NOW)];
  const stories = [{ ...createEmptyStory('s1', 'Film club', NOW), personIds: ['p1'] }];
  const result = commitTopicSharedEdits('life-story', profile(), { topics: {}, people, stories });
  assert.deepEqual(result.profile.stories, stories);
  assert.deepEqual(result.profile.people, people);
});

test('Physical Features saves the shared sketch and keeps other Character edits private', () => {
  const saved = profile();
  const character = {
    ...buildPendingCharacterFromProfile(saved, NOW),
    appearance: 'Short curls and a scar',
  };
  const only = commitTopicSharedEdits('physical-features', saved, { topics: {}, character });
  assert.equal(only.profile.appearance, 'Short curls and a scar');
  assert.equal(only.pendingEdits.character, undefined);

  const withName = commitTopicSharedEdits('physical-features', saved, {
    topics: {},
    character: { ...character, name: 'Mina K' },
  });
  assert.equal(withName.profile.name, 'Mina');
  assert.equal(withName.pendingEdits.character?.name, 'Mina K');
});

test('a delayed Character save can’t undo details added meanwhile', () => {
  const older = { ...createEmptyDraft(NOW), bio: 'Mina studies accounting.' };
  const saved = { ...older, activities: [createEmptyActivity('a1', 'Accounting', NOW)] };
  const merged = mergeCharacterFields(saved, { ...older, name: 'Mina' });
  assert.equal(merged.name, 'Mina');
  assert.deepEqual(merged.activities, saved.activities);
});

test('unfinished edits list the topic that changed, including shared people', () => {
  const asha = createEmptyPerson('p1', 'Asha', { isFamily: true }, NOW);
  const leela = createEmptyPerson('p2', 'Leela', { isFriend: true }, NOW);
  const saved = profile({ people: [asha, leela] });
  const ids = (pending: PendingEdits) => getPendingTopicIds(pending, saved);
  assert.deepEqual(ids({ topics: {} }), []);
  assert.deepEqual(ids({ topics: {}, people: [asha, { ...leela, note: 'Moved out' }] }), ['friends']);
  assert.deepEqual(ids({ topics: {}, people: [leela] }), ['family']);
  assert.deepEqual(ids({ topics: {}, height: { value: '168', inches: '', unit: 'cm', note: '' } }), [
    'physical-features',
  ]);
});

test('back depth matches the number of steps home', () => {
  const base: BackDepthInput = {
    screen: 'first-visit',
    isActive: false,
    topicId: 'relationship',
    topicMode: 'creation-guided',
    topicCaller: 'character',
    characterCaller: 'first-visit',
    connectKeysCaller: 'first-visit',
    missingNameReturnTopic: null,
    navStack: [],
  };
  const depth = (patch: Partial<BackDepthInput>) => getBackDepth({ ...base, ...patch });
  assert.equal(depth({}), 0);
  assert.equal(depth({ screen: 'character' }), 1);
  assert.equal(depth({ screen: 'topic', topicId: 'behaviour' }), 6);
  // Relationship → Life Story → Friends
  const sideTrip: Partial<BackDepthInput> = {
    screen: 'topic',
    topicId: 'friends',
    topicMode: 'creation-direct',
    topicCaller: 'topic',
    navStack: [
      { screen: 'topic', topicId: 'relationship', routeMode: 'creation-guided' },
      { screen: 'topic', topicId: 'life-story', routeMode: 'creation-direct' },
    ],
  };
  assert.equal(depth(sideTrip), 4);
  // …then the detour to add a name
  assert.equal(depth({ ...sideTrip, screen: 'character', missingNameReturnTopic: 'friends' }), 5);
  assert.equal(depth({ screen: 'chat', isActive: true }), 0);
  assert.equal(
    depth({ screen: 'topic', isActive: true, topicMode: 'active-edit', topicCaller: 'today' }),
    3
  );
  assert.equal(depth({ screen: 'connect-keys', isActive: true, connectKeysCaller: 'settings' }), 2);
});
