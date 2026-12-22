import { useEffect, useReducer, useRef } from 'react';
import {
  closeTopBackLayer,
  getBackLayerCount,
  useBackLayerCount,
} from '../utils/backLayers';

const DEPTH_KEY = 'companionDepth';

function readDepth(): number {
  const state = window.history.state as Record<string, unknown> | null;
  const depth = state?.[DEPTH_KEY];
  return typeof depth === 'number' && depth > 0 ? depth : 0;
}

/**
 * Keeps exactly one browser history entry per step the person can go back.
 *
 * Screens never touch window.history themselves. They report how many Backs separate
 * them from home (screenDepth), and this hook adds or removes entries to match. System
 * Back and the in-app Back button therefore always retrace the same route, and Back
 * from home leaves the app on the first press.
 */
export function useHistorySync(screenDepth: number, onBack: () => void): void {
  const layerCount = useBackLayerCount();
  const [tick, bump] = useReducer((n: number) => n + 1, 0);
  const actualDepthRef = useRef(0);
  const settlingRef = useRef(false);
  const onBackRef = useRef(onBack);

  useEffect(() => {
    onBackRef.current = onBack;
  });

  useEffect(() => {
    // Screens restore their own position; browser restoration would fight them.
    window.history.scrollRestoration = 'manual';
    actualDepthRef.current = readDepth();
    if (actualDepthRef.current === 0) {
      window.history.replaceState({ [DEPTH_KEY]: 0 }, '');
    }

    const onPopState = () => {
      const previous = actualDepthRef.current;
      actualDepthRef.current = readDepth();
      if (settlingRef.current) {
        // Our own history.go() finished; nothing for the app to do.
        settlingRef.current = false;
      } else if (actualDepthRef.current < previous) {
        if (!closeTopBackLayer()) onBackRef.current();
      }
      bump();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (settlingRef.current) return;
    // Read layers live: a sheet closing in this same commit has already unregistered.
    const wanted = screenDepth + getBackLayerCount();
    while (actualDepthRef.current < wanted) {
      actualDepthRef.current += 1;
      window.history.pushState({ [DEPTH_KEY]: actualDepthRef.current }, '');
    }
    if (actualDepthRef.current > wanted) {
      settlingRef.current = true;
      window.history.go(wanted - actualDepthRef.current);
    }
  }, [screenDepth, layerCount, tick]);
}
