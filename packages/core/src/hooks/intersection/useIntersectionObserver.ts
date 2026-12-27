import { useCallback, useEffect, useRef, useState } from "react";

import { createLoopGuard } from "../../utils/loopGuard";

export interface IntersectionObserverOptions {
  root?: Element | null;
  rootMargin?: string;
  threshold?: number | number[];
}

// extracted the default options to avoid re-rendering
export const DEFAULT_INTERSECTION_OBS_OPTIONS: IntersectionObserverOptions = {};

/** The same limit as React has for updates that cause each other */
const MAX_REPEATED_REPORTS = 50;

type OnObserve = (
  entry: IntersectionObserverEntry,
  disconnect: () => void
) => void;

interface Observed {
  observer: IntersectionObserver;
  element: Element;
  sectionRef: React.RefObject<Element | null>;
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
  const [isLoop] = useState(() => createLoopGuard(MAX_REPEATED_REPORTS));

  // `new IntersectionObserver()` accepts `null` too
  const observerOptions = options ?? DEFAULT_INTERSECTION_OBS_OPTIONS;

  const disconnect = useCallback(() => {
    const observed = observedRef.current;
    if (!observed) return;

    observed.observer.disconnect();
    observed.isStopped = true;
  }, []);

  /** Forgets the element, so that it can be observed again */
  const stop = useCallback(() => {
    disconnect();
    observedRef.current = null;
  }, [disconnect]);

  // Use IntersectionObserver to detect when the section is visible in the viewport.
  // It runs after every render, because a ref does not tell when its element changes.
  useEffect(() => {
    // jsdom does not have it
    if (typeof IntersectionObserver === "undefined") return;

    if (!shouldObserve) {
      stop();
      return;
    }

    const element = sectionRef.current;
    const observed = observedRef.current;
    const isSameRef = observed?.sectionRef === sectionRef;

    if (!element) {
      // keep observing a removed element, to be told that it left the viewport
      if (isSameRef) observed.onObserve = onObserve;
      else stop();
      return;
    }

    const isSameElement = observed?.element === element;
    const hasSameOptions =
      !!observed && hasSameValues(observed.options, observerOptions);
    if (
      hasSameOptions &&
      observed.onObserve === onObserve &&
      // `disconnect()` is also for the element that replaces this one
      (isSameElement || (isSameRef && observed.isStopped))
    ) {
      observed.sectionRef = sectionRef;
      return;
    }

    // A callback written inline is new in every render, and is told the same again.
    // If it sets a state, the component would never stop rendering.
    let isRepeated = isSameElement && hasSameOptions;

    stop();
    const next: Observed = {
      observer: new IntersectionObserver((entries) => {
        // all of them, because an element can enter and leave between two reports
        for (const entry of entries) {
          // Safari can still report after disconnect()
          if (observedRef.current !== next || next.isStopped) return;

          const { isIntersecting, boundingClientRect } = entry;
          const shouldSkip =
            isRepeated &&
            isLoop(`${isIntersecting} ${boundingClientRect?.top}`);
          isRepeated = false;
          if (!shouldSkip) next.onObserve?.(entry, disconnect);
        }
      }, observerOptions),
      element,
      sectionRef,
      options: observerOptions,
      onObserve,
      isStopped: false,
    };
    observedRef.current = next;
    next.observer.observe(element);
  });

  useEffect(() => stop, [stop]);

  return { disconnect };
}
