import { useCallback, useEffect, useRef } from "react";

export interface IntersectionObserverOptions {
  root?: Element | null;
  rootMargin?: string;
  threshold?: number | number[];
}

// extracted the default options to avoid re-rendering
export const DEFAULT_INTERSECTION_OBS_OPTIONS: IntersectionObserverOptions = {};

type OnObserve = (
  entry: IntersectionObserverEntry,
  disconnect: () => void
) => void;

interface Observed {
  observer: IntersectionObserver;
  element: Element;
  options: IntersectionObserverOptions;
  onObserve?: OnObserve;

  /** Whether the component has called `disconnect()` */
  isStopped: boolean;
}

/** Compares the values, because options written inline are a new object in every render */
function hasSameValues(
  a: IntersectionObserverOptions,
  b: IntersectionObserverOptions
) {
  return (
    a.root === b.root &&
    a.rootMargin === b.rootMargin &&
    `${a.threshold}` === `${b.threshold}`
  );
}

/**
 * A hook which uses the IntersectionObserver API
 * to detect when the section is visible in the viewport.
 * It does NOT maintain any React state internally — consumers that need
 * `isIntersecting` as state should use `useIntersectionObserverState` instead.
 */
export function useIntersectionObserver(
  sectionRef: React.RefObject<Element | null>,
  options?: IntersectionObserverOptions,
  shouldObserve = true,
  onObserve?: OnObserve
) {
  const observedRef = useRef<Observed | null>(null);

  // `new IntersectionObserver()` accepts `null` too
  const observerOptions = options ?? DEFAULT_INTERSECTION_OBS_OPTIONS;

  const disconnect = useCallback(() => {
    const observed = observedRef.current;
    if (!observed) return;

    observed.observer.disconnect();
    observed.isStopped = true;
  }, []);

  // Use IntersectionObserver to detect when the section is visible in the viewport.
  // It runs after every render, because a ref does not tell when its element changes.
  useEffect(() => {
    // jsdom does not have it
    if (typeof IntersectionObserver === "undefined") return;

    if (!shouldObserve) {
      disconnect();
      observedRef.current = null;
      return;
    }

    const element = sectionRef.current;
    // keep observing a removed element, to be told that it left the viewport
    if (!element) return;

    const observed = observedRef.current;
    if (
      observed &&
      observed.onObserve === onObserve &&
      hasSameValues(observed.options, observerOptions) &&
      // `disconnect()` is also for the element that replaces this one
      (observed.element === element || observed.isStopped)
    ) {
      return;
    }

    disconnect();
    const next: Observed = {
      observer: new IntersectionObserver((entries) => {
        // all of them, because an element can enter and leave between two reports
        for (const entry of entries) {
          // Safari can still report after disconnect()
          if (observedRef.current !== next || next.isStopped) return;
          onObserve?.(entry, disconnect);
        }
      }, observerOptions),
      element,
      options: observerOptions,
      onObserve,
      isStopped: false,
    };
    observedRef.current = next;
    next.observer.observe(element);
  });

  useEffect(() => {
    return () => {
      disconnect();
      observedRef.current = null;
    };
  }, [disconnect]);

  return { disconnect };
}
