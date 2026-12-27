import { useEffect, useRef, useState } from "react";

export interface ElementSize {
  width: number;
  height: number;
}

const ZERO: ElementSize = { width: 0, height: 0 };

/**
 * Get the width and height of an element when it is resized.
 * The state is only updated when the size changes, to avoid re-renders.
 */
export function useResizeObserver(ref: React.RefObject<Element | null>) {
  const [size, setSize] = useState<ElementSize>(ZERO);
  const sizeRef = useRef<ElementSize>(ZERO);
  const observerRef = useRef<ResizeObserver | null>(null);
  const elementRef = useRef<Element | null>(null);
  const observedRef = useRef(ref);

  // It runs after every render, because a ref does not tell when its element changes.
  useEffect(() => {
    const isSameRef = observedRef.current === ref;
    observedRef.current = ref;

    const element = ref.current;
    // keep observing a removed element, to be told that it has no size anymore
    if (!element && isSameRef) return;
    if (element === elementRef.current) return;
    if (typeof ResizeObserver === "undefined") return;

    observerRef.current?.disconnect();
    elementRef.current = element;
    if (!element) return;

    observerRef.current = new ResizeObserver(([entry]) => {
      if (!entry) return;

      // use the size from the observer instead of measuring the element again
      const box = entry.borderBoxSize?.[0];
      const next = box
        ? { width: box.inlineSize, height: box.blockSize }
        : { width: entry.contentRect.width, height: entry.contentRect.height };

      const prev = sizeRef.current;
      if (prev.width === next.width && prev.height === next.height) return;

      sizeRef.current = next;
      setSize(next);
    });
    observerRef.current.observe(element);
  });

  useEffect(() => {
    return () => {
      observerRef.current?.disconnect();
      elementRef.current = null;
    };
  }, []);

  return size;
}
