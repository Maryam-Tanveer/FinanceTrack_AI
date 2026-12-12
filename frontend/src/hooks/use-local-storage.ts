import { useCallback, useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
};

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

/** A boolean UI preference kept in localStorage (e.g. a collapsed sidebar). */
export const useStoredFlag = (key: string, fallback: boolean): [boolean, (value: boolean) => void] => {
  const raw = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
  const value = raw === null ? fallback : raw === 'true';
  const setValue = useCallback(
    (next: boolean) => {
      try {
        localStorage.setItem(key, String(next));
      } catch {
        // Private mode: the preference just isn't remembered.
      }
      listeners.forEach((listener) => listener());
    },
    [key],
  );
  return [value, setValue];
};
