"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useIntersectionObserver } from "@react-scrollytelling/core";
import { useRafThrottle } from "@react-scrollytelling/core";
import {
  clampScrolledRatio,
  getScrollPosition,
} from "@react-scrollytelling/core";

import { ActiveSectionObservable } from "./ActiveSectionObservable";
import {
  type ActiveSectionScrollInfo,
  type ActiveSectionTracker,
  ScrollytellingContext,
} from "./ScrollytellingContext";
import { TrackedSections } from "./TrackedSections";

export interface ScrollytellingProviderProps {
  children: React.ReactNode;
}

export const ScrollytellingProvider = ({
  children,
}: ScrollytellingProviderProps) => {
  const { Provider } = ScrollytellingContext;

  /**
   * Ref to the outer wrapper which contains all the scrollytelling components.
   * It only listens to the scroll events when the wrapper is within the viewport.
   */
  const wrapperRef = useRef<HTMLDivElement>(null);

  const [activeSectionObservable] = useState(
    () => new ActiveSectionObservable()
  );

  /**
   * Ref to the tracked sections in the viewport, initialize later to track mounted active sections
   * (scroll events are not triggered yet for these sections).
   */
  // const trackedSectionsRef = useRef<TrackedSections | null>(null);
  const [trackedSections] = useState(() => new TrackedSections());

  const activeSectionIdRef = useRef<string | null>(null);
  const activeSectionRatioRef = useRef<number | null>(null);

  const activeSectionInfoRef = useRef<ActiveSectionScrollInfo | null>(null);

  // It is not throttled because handleScroll calls it, and scroll events already go through handleScrollThrottled.
  // Throttling it again would delay the update by one frame.
  const onActiveSectionUpdate = useCallback(
    (info: ActiveSectionScrollInfo) => {
      activeSectionIdRef.current = info.trackingId;
      activeSectionRatioRef.current = info.scrolledRatio;
      activeSectionInfoRef.current = info;

      activeSectionObservable.notify(info);
    },
    [activeSectionObservable]
  );

  /** Get the top position of the wrapper in the page */
  const readWrapperTop = useCallback(() => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    return rect ? rect.top + getScrollPosition().scrollTop : null;
  }, []);

  const handleScroll = useCallback(() => {
    const { scrollTop, windowHeight } = getScrollPosition();

    // No observer notices that the wrapper moves on a page with a fixed height, e.g. `body { height: 100% }`.
    trackedSections.followWrapper();

    const activeSectionId = trackedSections.findClosestToBottomId(
      scrollTop,
      windowHeight
    );

    const activeSection = trackedSections.getSection(activeSectionId || "");

    // notify the active section about its scroll progress
    if (activeSection) {
      const { sectionTop, sectionBottom } = activeSection;
      const scrollBottom = scrollTop + windowHeight;
      const distance = scrollBottom - sectionTop;
      const sectionHeight = sectionBottom - sectionTop;

      const ratio = clampScrolledRatio(distance / sectionHeight);

      if (activeSection.onActiveScroll) {
        // notify the active section
        activeSection.onActiveScroll({
          isIntersecting: true,
          scrolledRatio: ratio,
          scrollBottom,
          distance,
        });
      }

      // notify the sections tracking the active section
      onActiveSectionUpdate({
        trackingId: activeSectionId!,
        scrolledRatio: ratio,
        viewportBtmDistance: distance,
      });
    } else {
      // all the sections are removed or switched off
      activeSectionIdRef.current = null;
      activeSectionRatioRef.current = null;
      activeSectionInfoRef.current = null;
    }
  }, [onActiveSectionUpdate, trackedSections]);
  const handleScrollThrottled = useRafThrottle(handleScroll);

  // Update the onNewSectionAdded callback when handleScrollThrottled changes.
  useEffect(() => {
    trackedSections.updateReadWrapperTop(readWrapperTop);
    trackedSections.updateOnNewSectionAdded(handleScrollThrottled);
    handleScroll();
  }, [trackedSections, readWrapperTop, handleScrollThrottled, handleScroll]);

  // update the active section after the sections are measured again on resize
  useEffect(() => {
    if (typeof window === "undefined") return;

    const onViewportChange = () => handleScrollThrottled();

    window.addEventListener("resize", onViewportChange, { passive: true });
    window.visualViewport?.addEventListener("resize", onViewportChange);

    return () => {
      window.removeEventListener("resize", onViewportChange);
      window.visualViewport?.removeEventListener("resize", onViewportChange);
    };
  }, [handleScrollThrottled]);

  // Measure all the sections again when the page changes height.
  // A section only notices when its own size changes, not when content above it pushes it down or pulls it up.
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver((entries) => {
      const isMeasured = ({ target }: ResizeObserverEntry) =>
        target === wrapper || target === document.body;
      // the other elements only move the wrapper
      if (entries.some(isMeasured)) trackedSections.remeasureAll();
      handleScrollThrottled();
    });
    // The page and the elements around the wrapper are for the content above it.
    // The page alone is not enough, because it can have a fixed height.
    observer.observe(document.body);
    for (let el: Element | null = wrapper; el; el = el.parentElement) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, [handleScrollThrottled, trackedSections]);

  const onObserve = useCallback(
    ({ isIntersecting }: IntersectionObserverEntry) => {
      // track scrolling only when the section is visible in viewport
      if (isIntersecting) {
        window.addEventListener("scroll", handleScrollThrottled, {
          passive: true,
        });
        handleScrollThrottled();
      } else {
        window.removeEventListener("scroll", handleScrollThrottled);
      }
    },
    [handleScrollThrottled]
  );
  useIntersectionObserver(wrapperRef, undefined, true, onObserve);

  // TODO: reset the distance when the section is not in the viewport

  const context: ActiveSectionTracker = useMemo(
    () => ({
      activeSectionIdRef,
      activeSectionRatioRef,
      activeSectionInfoRef,
      subscribe: activeSectionObservable.subscribe,
      unsubscribe: activeSectionObservable.unsubscribe,
      trackedSections: trackedSections,
    }),
    [
      activeSectionObservable.subscribe,
      activeSectionObservable.unsubscribe,
      trackedSections,
    ]
  );

  useEffect(() => {
    // prevent listening to scroll events when the component is unmounted
    return () => {
      window.removeEventListener("scroll", handleScrollThrottled);
    };
  }, [handleScrollThrottled]);

  return (
    <Provider value={context}>
      <div ref={wrapperRef}>{children}</div>
    </Provider>
  );
};
