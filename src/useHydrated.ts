import { useEffect, useLayoutEffect, useSyncExternalStore } from 'react';

const noop = () => () => {};

/**
 * False while React hydrates the prerendered HTML (and on the server), true afterwards.
 * Use it to gate output that depends on browser-only state (portals, query strings)
 * so the first client render matches the static HTML exactly.
 */
export function useHydrated() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

/** useLayoutEffect in the browser, useEffect on the server (avoids SSR warnings). */
export const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;
