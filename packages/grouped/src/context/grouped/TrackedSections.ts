import { type SectionScrollInfo } from "@react-scrollytelling/core";

import {
  type SectionOffsets,
  type TrackedSectionInfo,
} from "./ScrollytellingContext";

/** Stores all the sections in the viewport */
export class TrackedSections {
  /** Sections currently in the viewport. Entries are added via setSection and removed via removeSection when the IntersectionObserver fires with isIntersecting=false. Used to gate onNewSectionAdded callbacks. */
  private trackedSections: Map<string, TrackedSectionInfo>;
  /** Registry of all mounted sections. Entries are added via setSection and removed via unregisterSection on unmount. Used by findClosestToBottomId as a fallback when no tracked section is in the viewport. */
  private registeredSections: Map<string, TrackedSectionInfo>;

  /** The ID of the section that is currently closet to the bottom of the viewport */
  private closetSectionId: string | null;

  private onNewSectionAdded?: (sectionID: string) => void;

  /** Reads where the wrapper around the sections is in the page */
  private readWrapperTop?: () => number | null;

  /** Where the wrapper was, for the positions of the sections */
  private wrapperTop: number | null = null;

  constructor({
    onNewSectionAdded,
  }: { onNewSectionAdded?: (sectionID: string) => void } = {}) {
    this.trackedSections = new Map();
    this.registeredSections = new Map();
    this.closetSectionId = null;
    this.onNewSectionAdded = onNewSectionAdded;
  }

  updateOnNewSectionAdded = (
    onNewSectionAdded: (sectionID: string) => void
  ) => {
    this.onNewSectionAdded = onNewSectionAdded;
  };

  updateReadWrapperTop = (readWrapperTop: () => number | null) => {
    this.readWrapperTop = readWrapperTop;
  };

  getSection = (sectionID: string) => {
    return this.registeredSections.get(sectionID);
  };

  setSection = (sectionID: string, sectionInfo: TrackedSectionInfo) => {
    this.followWrapper();
    this.registeredSections.set(sectionID, sectionInfo);
    if (!this.trackedSections.has(sectionID)) {
      this.trackedSections.set(sectionID, sectionInfo);
      this.onNewSectionAdded?.(sectionID);
    } else {
      this.trackedSections.set(sectionID, sectionInfo);
    }
  };

  /**
   * Update the position of a section.
   * It does not add the section to trackedSections, and it keeps the onActiveScroll set by subscribeScroll.
   */
  updateOffsets = (sectionID: string, offsets: SectionOffsets) => {
    this.followWrapper();
    const before = this.registeredSections.get(sectionID)?.sectionTop;
    this.assignOffsets(sectionID, offsets);
    if (before === undefined || Math.abs(before - offsets.sectionTop) <= 1) {
      return;
    }

    // The section can now be where another one was, e.g. when they swap places.
    // It goes to the end, to let the other one go first until it is measured too.
    [this.registeredSections, this.trackedSections].forEach((sections) => {
      const section = sections.get(sectionID);
      if (!section) return;
      sections.delete(sectionID);
      sections.set(sectionID, section);
    });
    this.onNewSectionAdded?.(sectionID);
  };

  private assignOffsets = (sectionID: string, offsets: SectionOffsets) => {
    const registered = this.registeredSections.get(sectionID);
    if (registered) {
      Object.assign(registered, offsets);
    }

    const tracked = this.trackedSections.get(sectionID);
    if (tracked && tracked !== registered) {
      Object.assign(tracked, offsets);
    }
  };

  /** Measure every mounted section again, including the ones out of the viewport. */
  remeasureAll = () => {
    this.followWrapper();
    this.registeredSections.forEach(({ measure }, sectionID) => {
      const offsets = measure?.();
      if (offsets) this.assignOffsets(sectionID, offsets);
    });
  };

  /**
   * Move the sections along with the wrapper, e.g. when content above it changes height.
   * They are not measured again, because a sticky section can be away from its own place.
   */
  followWrapper = () => {
    const wrapperTop = this.readWrapperTop?.() ?? null;
    if (wrapperTop === null) return;

    const distance = wrapperTop - (this.wrapperTop ?? wrapperTop);
    this.wrapperTop = wrapperTop;
    if (distance === 0) return;

    this.registeredSections.forEach(
      ({ sectionTop, sectionBottom }, sectionID) =>
        this.assignOffsets(sectionID, {
          sectionTop: sectionTop + distance,
          sectionBottom: sectionBottom + distance,
        })
    );
  };

  subscribeScroll = (
    sectionID: string,
    onActiveScroll: (scrollInfo: SectionScrollInfo) => void
  ) => {
    const section = this.registeredSections.get(sectionID);
    if (section) {
      section.onActiveScroll = onActiveScroll;
    }
    const trackedSection = this.trackedSections.get(sectionID);
    if (trackedSection) {
      trackedSection.onActiveScroll = onActiveScroll;
    }
  };

  /** Remove a section from viewport tracking (e.g. when it scrolls out of view). Only removes from trackedSections; the section remains in registeredSections so findClosestToBottomId can still resolve it as a fallback. */
  untrackSection = (sectionID: string) => {
    this.trackedSections.delete(sectionID);

    if (this.closetSectionId === sectionID) {
      this.closetSectionId = null;
    }

    this.onNewSectionAdded?.(sectionID);
  };

  /**
   * Fully unregister a section (e.g. on unmount). Removes from both maps.
   * @param measure - Leaves the section alone when it has another `measure`.
   * In a list, the id can already belong to the next section.
   */
  unregisterSection = (
    sectionID: string,
    measure?: TrackedSectionInfo["measure"]
  ) => {
    if (
      measure &&
      this.registeredSections.get(sectionID)?.measure !== measure
    ) {
      return;
    }
    this.registeredSections.delete(sectionID);
    this.untrackSection(sectionID);
  };

  has = (sectionID: string) => {
    return this.registeredSections.has(sectionID);
  };

  findClosestToBottomId = (
    scrollTop: number,
    windowHeight: number
  ): string | null => {
    let closestId: string | null = null;
    let minDistance = Infinity;

    // Primary: search sections currently in the viewport
    this.trackedSections.forEach((sectionInfo, sectionID) => {
      const scrollBottom = scrollTop + windowHeight;
      const sectionTop = sectionInfo.sectionTop;
      const distance = scrollBottom - sectionTop;

      if (distance >= 0 && distance < minDistance) {
        minDistance = distance;
        closestId = sectionID;
      }
    });

    if (closestId) {
      return closestId;
    }

    // Fallback: no tracked section is in view (e.g. scrolled into a spacer),
    // select the section whose top is closest to the viewport bottom
    if (this.registeredSections.size > 0) {
      let minAbsDistance = Infinity;
      this.registeredSections.forEach((sectionInfo, sectionID) => {
        const scrollBottom = scrollTop + windowHeight;
        const absDistance = Math.abs(scrollBottom - sectionInfo.sectionTop);

        if (absDistance < minAbsDistance) {
          minAbsDistance = absDistance;
          closestId = sectionID;
        }
      });
    }

    return closestId;
  };

  get closetId() {
    return this.closetSectionId;
  }
}
