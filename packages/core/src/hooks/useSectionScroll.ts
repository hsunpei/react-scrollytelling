import { useCallback, useEffect, useRef, useState } from "react";

import { clampScrolledRatio, getScrollPosition } from "../utils";
import { createLoopGuard } from "../utils/loopGuard";
import {
  type IntersectionObserverOptions,
  useIntersectionObserver,
} from "./intersection/useIntersectionObserver";
import { useRafThrottle } from "./performance/useRafThrottle";

export interface SectionScrollInfo {
  /** Whether the section is intersecting with the viewport */
  isIntersecting: boolean;

  /** The ratio of the section that is above the bottom of the viewport */
  scrolledRatio: number;

  /** The distance from the top of the page to the page position of the bottom of the viewport */
  scrollBottom: number;

  /** The distance from the top of the section to the bottom of the viewport */
  distance: number;
}

export function getSectionScrollInfo(
  sectionRef: React.RefObject<Element | null>,
  isIntersecting: boolean
): SectionScrollInfo {
  // TODO: can possibly reduce the measurement by using resizeObserver
  const sectionRect = sectionRef.current?.getBoundingClientRect();
  if (!sectionRect) {
    return {
      scrolledRatio: 0,
      scrollBottom: 0,
      distance: Infinity,
      isIntersecting,
    };
  }

  const { scrollTop, scrollBottom } = getScrollPosition();
  const sectionTop = sectionRect.top + scrollTop;

  const distance = scrollBottom - sectionTop;
  const ratio = clampScrolledRatio(distance / sectionRect.height);

  return { scrolledRatio: ratio, scrollBottom, distance, isIntersecting };
}

/** Where the section is in the page, in whole pixels */
function getSectionTop({ scrollBottom, distance }: SectionScrollInfo) {
  return Math.round(scrollBottom - distance);
}

/** How often a section can move back to the same place, before it counts as a loop */
const MAX_RETURNS = 5;

/**
 * When the section is visible in the viewport
 * his hook will pass the ratio of the section that is above the bottom of the viewport
 * through the `onScroll` callback.
 * @param sectionRef - The reference to the section element
 * @param onScroll - The callback to track the scroll ratio
 * @param shouldObserve - Whether the underlying IntersectionObserver should be active
 * @param options - The options to pass to the IntersectionObserver
 */
export function useSectionScroll(
  sectionRef: React.RefObject<Element | null>,
  onScroll: (scrollInfo: SectionScrollInfo) => void,
  shouldObserve = true,
  options?: IntersectionObserverOptions
) {
  /** Where the section was in the page when `onScroll` was last called */
  const sectionTopRef = useRef(0);

  const handleScroll = useCallback(
    (isIntersecting: boolean) => {
      // the observer is about to tell that a removed section has left the viewport
      if (isIntersecting && !sectionRef.current) return;

      const scrollInfo = getSectionScrollInfo(sectionRef, isIntersecting);
      sectionTopRef.current = getSectionTop(scrollInfo);
      onScroll(scrollInfo);
    },
    [sectionRef, onScroll]
  );
  const onPageScroll = useRafThrottle(handleScroll);

  /**
   * Whether the section is in the viewport.
   * It is kept in a ref to add the scroll listener only once.
   */
  const isIntersectingRef = useRef(false);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const [isLoop] = useState(() => createLoopGuard(MAX_RETURNS));

  // Content that depends on the progress can resize or move the section in turn.
  // A new height waits for the next scroll, and a section that goes back and forth is left where it is.
  // Otherwise the component would never stop rendering.
  const onPageResize = useRafThrottle(() => {
    if (!isIntersectingRef.current) return;

    const sectionTop = getSectionTop(getSectionScrollInfo(sectionRef, true));
    if (sectionTop === sectionTopRef.current || isLoop(`${sectionTop}`)) return;
    handleScroll(true);
  });

  const onObserve = useCallback(
    ({ isIntersecting, target }: IntersectionObserverEntry) => {
      isIntersectingRef.current = isIntersecting;
      onPageScroll(isIntersecting);

      const resizeObserver = resizeObserverRef.current;
      resizeObserver?.disconnect();
      if (!isIntersecting) return;

      // Content that changes height moves the section without a scroll event.
      // The elements around it are observed too, because `body` can have a fixed height.
      for (let el: Element | null = target; el; el = el.parentElement) {
        resizeObserver?.observe(el);
      }
    },
    [onPageScroll]
  );

  useIntersectionObserver(sectionRef, options, shouldObserve, onObserve);

  useEffect(() => {
    if (!shouldObserve) return;

    const listener = () => {
      // track scrolling only when the section is visible in viewport
      if (isIntersectingRef.current) onPageScroll(true);
    };

    window.addEventListener("scroll", listener, { passive: true });
    window.addEventListener("resize", listener, { passive: true });
    // in-app browsers may only fire the resize event of visualViewport
    window.visualViewport?.addEventListener("resize", listener);

    if (typeof ResizeObserver !== "undefined") {
      resizeObserverRef.current = new ResizeObserver(() => onPageResize());
    }

    return () => {
      window.removeEventListener("scroll", listener);
      window.removeEventListener("resize", listener);
      window.visualViewport?.removeEventListener("resize", listener);
      resizeObserverRef.current?.disconnect();
    };
  }, [onPageResize, onPageScroll, shouldObserve]);
}
