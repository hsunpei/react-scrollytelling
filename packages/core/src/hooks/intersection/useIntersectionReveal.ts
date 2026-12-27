import { useCallback, useState } from "react";

import {
  DEFAULT_INTERSECTION_OBS_OPTIONS,
  type IntersectionObserverOptions,
  useIntersectionObserver,
} from "./useIntersectionObserver";

/**
 * A function to help track the in viewport state of an element with track once option.
 * It is useful for building triggering animations or lazy loading images.
 */
export function useIntersectionReveal(
  sectionRef: React.RefObject<Element | null>,
  trackOnce = false,
  options: IntersectionObserverOptions = DEFAULT_INTERSECTION_OBS_OPTIONS
) {
  const [isIntersecting, setIsIntersecting] = useState<boolean>(false);

  const onObserve = useCallback(
    (entry: IntersectionObserverEntry, disconnect: () => void) => {
      if (entry.isIntersecting) {
        setIsIntersecting(true);
        if (trackOnce) disconnect();
      } else if (!trackOnce) {
        setIsIntersecting(false);
      }
    },
    [trackOnce]
  );

  useIntersectionObserver(sectionRef, options, true, onObserve);

  return { isIntersecting };
}
