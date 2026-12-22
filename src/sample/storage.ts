import { BUILD_ID } from '../constants/build';
import type { StorageAdapter } from '../types/companion';
import { isSampleTime } from './clock';
import { createSampleState } from './data';
import type { SampleState } from './types';

/** Deliberately apart from the owner's companion.state.v1, which the sample never opens. */
export const SAMPLE_STATE_KEY = 'companion.sample.conversation.v1';
export const SAMPLE_OPEN_KEY = 'companion.sample.open';

function getAdapter(adapter?: StorageAdapter | null): StorageAdapter | null {
  if (adapter !== undefined) return adapter;
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function isSampleOpen(adapter?: StorageAdapter | null): boolean {
  try {
    return getAdapter(adapter)?.getItem(SAMPLE_OPEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSampleOpen(open: boolean, adapter?: StorageAdapter | null): void {
  try {
    const store = getAdapter(adapter);
    if (open) store?.setItem(SAMPLE_OPEN_KEY, '1');
    else store?.removeItem(SAMPLE_OPEN_KEY);
  } catch {
    // Without storage the sample still works until the app closes.
  }
}

function isUsable(value: unknown): value is SampleState {
  if (typeof value !== 'object' || value === null) return false;
  const state = value as Partial<SampleState>;
  return (
    state.schemaVersion === 1 &&
    isSampleTime(state.now) &&
    [state.messages, state.memories, state.plans, state.prepared, state.stack].every(
      Array.isArray
    ) &&
    typeof state.draft?.text === 'string' &&
    typeof state.providers === 'object'
  );
}

/** Resumes the sample where it was left, or opens it fresh. */
export function loadSampleState(adapter?: StorageAdapter | null): SampleState {
  try {
    const raw = getAdapter(adapter)?.getItem(SAMPLE_STATE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (isUsable(parsed)) {
      // An unfinished connection doesn't survive a restart. The reply it interrupted does.
      return { ...parsed, stack: parsed.stack.filter((frame) => frame.screen !== 'connect') };
    }
  } catch {
    // An unreadable sample is replaceable, unlike the owner's work.
  }
  return createSampleState();
}

export function saveSampleState(state: SampleState, adapter?: StorageAdapter | null): boolean {
  try {
    const store = getAdapter(adapter);
    if (!store) return false;
    store.setItem(SAMPLE_STATE_KEY, JSON.stringify({ ...state, buildId: BUILD_ID }));
    return true;
  } catch {
    return false;
  }
}

/** Removes every trace of the sample: messages, connections, clock and prepared texts. */
export function clearSampleState(adapter?: StorageAdapter | null): void {
  try {
    getAdapter(adapter)?.removeItem(SAMPLE_STATE_KEY);
  } catch {
    // Nothing was stored.
  }
}
