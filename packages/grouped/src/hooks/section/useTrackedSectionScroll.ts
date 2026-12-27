import { useCallback, useEffect } from "react";

import {
  DEFAULT_INTERSECTION_OBS_OPTIONS,
  type IntersectionObserverOptions,
  useIntersectionObserver,
  type SectionScrollInfo,
  getScrollPosition,
  getSectionScrollInfo,
} from "@react-scrollytelling/core";

import { useScrollytelling } from "../grouped/useScrollytelling";
import { useElementEffect } from "../useElementEffect";
import { useNewestCallback } from "../useNewestCallback";

/**
 * Notify ScrollytellingProvider to update the active section
 * when this section is scrolled into view.
 * @param sectionRef - The reference to the section element
 * @param sectionID - The tracking ID of the section
 * @param onScroll - The callback to track the scroll ratio
 * @param shouldObserve - Whether to track the section
 * @param options - The options for the IntersectionObserver
 */
export function useTrackedSectionScroll(
  sectionRef: React.RefObject<Element | null>,
  sectionID: string,
  onScroll?: (scrollInfo: SectionScrollInfo) => void | undefined,
  shouldObserve = true,
  options: IntersectionObserverOptions = DEFAULT_INTERSECTION_OBS_OPTIONS
) {
  const { trackedSections } = useScrollytelling();
  const onSectionScroll = useNewestCallback(onScroll);

  /** Get the top and bottom position of the section in the page */
  const readOffsets = useCallback(() => {
    const element = sectionRef.current;
    if (!element) return null;

    const { scrollTop } = getScrollPosition();
    const rect = element.getBoundingClientRect();

    return {
      sectionTop: rect.top + scrollTop,
      sectionBottom: rect.bottom + scrollTop,
    };
  }, [sectionRef]);

  /** Measure the section and add it to the sections in the viewport */
  const register = useCallback(() => {
    const offsets = readOffsets();
    if (!offsets) return;

    trackedSections.setSection(sectionID, {
      ...offsets,
      measure: readOffsets,
      onActiveScroll: onSectionScroll,
    });
  }, [onSectionScroll, readOffsets, sectionID, trackedSections]);

  /** Measure the section without adding it to the sections in the viewport */
  const remeasure = useCallback(() => {
    const offsets = readOffsets();
    if (offsets) trackedSections.updateOffsets(sectionID, offsets);
  }, [readOffsets, sectionID, trackedSections]);

  const track = useCallback(
    (element: Element) => {
      // Register the section in trackedSections to allow initial closest section detection
      register();

      // Measure the section again when it is resized or moved,
      // e.g. when a mobile browser hides its toolbars while scrolling.
      // In-app browsers may only fire the resize event of visualViewport.
      const onViewportChange = () => remeasure();

      const observer =
        typeof ResizeObserver === "undefined"
          ? null
          : new ResizeObserver(onViewportChange);
      observer?.observe(element);

      window.addEventListener("resize", onViewportChange, { passive: true });
      window.visualViewport?.addEventListener("resize", onViewportChange);

      return () => {
        observer?.disconnect();
        window.removeEventListener("resize", onViewportChange);
        window.visualViewport?.removeEventListener("resize", onViewportChange);
        trackedSections.unregisterSection(sectionID, readOffsets);
      };
    },
    [readOffsets, register, remeasure, sectionID, trackedSections]
  );
  useElementEffect(sectionRef, shouldObserve ? track : null);

  // A render can move the section without a resize, e.g. when two sections swap places.
  // It is measured again with a new callback or new options, in every render when they are written inline.
  useEffect(() => {
    if (shouldObserve) remeasure();
  }, [onScroll, options, remeasure, shouldObserve]);

  const onObserve = useCallback(
    ({ isIntersecting }: IntersectionObserverEntry) => {
      if (isIntersecting) {
        register();
      } else {
        // Measure the section again.
        // It can leave without a last update, e.g. when the page jumps to an anchor.
        onSectionScroll(getSectionScrollInfo(sectionRef, false));
        trackedSections.untrackSection(sectionID);
      }
    },
    [register, onSectionScroll, sectionID, sectionRef, trackedSections]
  );

  useIntersectionObserver(sectionRef, options, shouldObserve, onObserve);
}
