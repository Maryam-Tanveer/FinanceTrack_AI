import { useCallback, useState } from 'react';

export interface ElementSize {
  width: number;
  height: number;
}

/** Size of an element, kept up to date as it resizes. Charts fill their container with it. */
export const useElementSize = <T extends HTMLElement>(): [(node: T | null) => void, ElementSize] => {
  const [size, setSize] = useState<ElementSize>({ width: 0, height: 0 });
  const ref = useCallback((node: T | null) => {
    if (!node) return undefined;
    const { width, height } = node.getBoundingClientRect();
    setSize({ width, height });
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
};
