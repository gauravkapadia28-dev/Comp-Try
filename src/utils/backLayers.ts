import { useEffect, useRef, useSyncExternalStore } from 'react';

/**
 * Anything that sits above a screen and should close first on Back
 * (bottom sheets, an open provider choice) registers here while it is open.
 */
interface BackLayer {
  id: number;
  close: () => void;
}

let nextLayerId = 1;
let layers: BackLayer[] = [];
const subscribers = new Set<() => void>();

function emit() {
  subscribers.forEach((notify) => notify());
}

export function registerBackLayer(close: () => void): () => void {
  const id = nextLayerId++;
  layers = [...layers, { id, close }];
  emit();
  return () => {
    layers = layers.filter((layer) => layer.id !== id);
    emit();
  };
}

export function getBackLayerCount(): number {
  return layers.length;
}

/** Closes the topmost layer. Returns false when nothing is open above the screen. */
export function closeTopBackLayer(): boolean {
  const top = layers[layers.length - 1];
  if (!top) return false;
  top.close();
  return true;
}

function subscribe(notify: () => void): () => void {
  subscribers.add(notify);
  return () => subscribers.delete(notify);
}

export function useBackLayerCount(): number {
  return useSyncExternalStore(subscribe, getBackLayerCount, getBackLayerCount);
}

export function useBackLayer(active: boolean, close: () => void): void {
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    if (!active) return;
    return registerBackLayer(() => closeRef.current());
  }, [active]);
}
