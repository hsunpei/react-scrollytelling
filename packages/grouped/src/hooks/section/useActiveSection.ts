import { useEffect } from "react";

import { type ActiveSectionObserver } from "../../context/grouped/ScrollytellingContext";
import { useScrollytelling } from "../grouped/useScrollytelling";
import { useNewestCallback } from "../useNewestCallback";

/**
 * Watches for all tracked sections to find the section closet to the bottom of the viewport
 * through ScrollytellingProvider.
 * It invokes the onActiveSectionChange when the active section changes
 * @param onActiveSectionChange - The newest callback is always used, so it can be written inline
 */
export function useActiveSection(onActiveSectionChange: ActiveSectionObserver) {
  const {
    subscribe,
    unsubscribe,
    activeSectionIdRef,
    activeSectionRatioRef,
    activeSectionInfoRef,
  } = useScrollytelling();
  const observer = useNewestCallback(onActiveSectionChange);

  useEffect(() => {
    subscribe(observer);

    // the active section can be known before this component is mounted
    if (activeSectionInfoRef?.current) {
      observer(activeSectionInfoRef.current);
    } else if (activeSectionIdRef.current !== null) {
      // a context that is made by hand may only have the id and the ratio
      observer({
        trackingId: activeSectionIdRef.current,
        scrolledRatio: activeSectionRatioRef.current ?? 0,
        viewportBtmDistance: 0,
      });
    }

    return () => {
      unsubscribe(observer);
    };
  }, [
    observer,
    subscribe,
    unsubscribe,
    activeSectionIdRef,
    activeSectionRatioRef,
    activeSectionInfoRef,
  ]);
}
