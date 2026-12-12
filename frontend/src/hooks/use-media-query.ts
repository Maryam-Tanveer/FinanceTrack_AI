import { useSyncExternalStore } from 'react';

/** Live result of a CSS media query. */
export const useMediaQuery = (query: string): boolean =>
  useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );

/** Matches Tailwind's `md` breakpoint: below it the app uses the mobile layout. */
export const useIsMobile = (): boolean => !useMediaQuery('(min-width: 768px)');
