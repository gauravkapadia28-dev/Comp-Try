import { useEffect, useState } from 'react';
import App from './App';
import { STORAGE_KEY } from './constants/build';
import { ConversationSample } from './sample/ConversationSample';
import {
  SAMPLE_OPEN_KEY,
  SAMPLE_STATE_KEY,
  isSampleOpen,
  setSampleOpen,
} from './sample/storage';

const SHARED_KEYS = new Set<string | null>([
  STORAGE_KEY,
  SAMPLE_STATE_KEY,
  SAMPLE_OPEN_KEY,
  null, // storage cleared entirely
]);

/**
 * Shows either the owner's session or the Conversation sample, never both. Each loads
 * from its own record when it opens, so moving between them can't mix their state.
 */
export function Root() {
  const [showingSample, setShowingSample] = useState(() => isSampleOpen());

  // The installed app and a browser tab share one record. When the other one changes or
  // resets it, reload so this copy can't write old data back.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (SHARED_KEYS.has(event.key)) window.location.reload();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const show = (sample: boolean) => {
    setSampleOpen(sample);
    setShowingSample(sample);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  return showingSample ? (
    <ConversationSample onLeave={() => show(false)} />
  ) : (
    <App onOpenSample={() => show(true)} />
  );
}
