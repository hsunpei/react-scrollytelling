import { createContext } from "react";

import { type SectionScrollInfo } from "@react-scrollytelling/core";

import { type TrackedSections } from "./TrackedSections";

export type sectionID = string | null;

export interface ActiveSectionScrollInfo {
  /** `trackingId` of the active section (section closest to the bottom of the viewport) */
  trackingId: string;

  /** Ratio of the active section being scrolled  */
  scrolledRatio: number;

  /** Distance to the bottom of the viewport */
  viewportBtmDistance: number;
}

export type ActiveSectionObserver = (info: ActiveSectionScrollInfo) => void;

export interface SectionOffsets {
  /** Absolute position of the section's top */
  sectionTop: number;

  /** Absolute position of the section's bottom */
  sectionBottom: number;
}

export interface TrackedSectionInfo extends SectionOffsets {
  /** Reads where the section is now, `null` if it is not on the page */
  measure?: () => SectionOffsets | null;

  /** Getting notified when the section is active & being scrolled */
  onActiveScroll?: (scrollInfo: SectionScrollInfo) => void;
}

export interface ActiveSectionTracker {
  /** The `trackingId` of the active section */
  activeSectionIdRef: React.MutableRefObject<string | null>;

  /** The ratio of the active section */
  activeSectionRatioRef: React.MutableRefObject<number | null>;

  /** What the subscribers were last told about the active section */
  activeSectionInfoRef?: React.MutableRefObject<ActiveSectionScrollInfo | null>;

  /** For useActiveSection to subscribe */
  subscribe: (obs: ActiveSectionObserver) => void;

  /** For useActiveSection to unsubscribe */
  unsubscribe: (obs: ActiveSectionObserver) => void;

  /** Tracked sections in the viewport */
  trackedSections: TrackedSections;
}

export const ScrollytellingContext = createContext<ActiveSectionTracker | null>(
  null
);
