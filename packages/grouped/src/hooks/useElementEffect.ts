import { useCallback, useEffect, useRef } from "react";

/** Starts something for an element, and returns a function that ends it */
type ElementEffect = (element: Element) => () => void;

interface Running {
  element: Element;
  effect: ElementEffect;
  end: () => void;
}

/**
 * Runs an effect for the element of a ref.
 * The element can appear after the first render, and it can be replaced or removed.
 * @param effect - It needs to be memoized. Nothing runs when it is `null`.
 */
export function useElementEffect(
  ref: React.RefObject<Element | null>,
  effect: ElementEffect | null
) {
  const runningRef = useRef<Running | null>(null);

  const end = useCallback(() => {
    runningRef.current?.end();
    runningRef.current = null;
  }, []);

  // It runs after every render, because a ref does not tell when its element changes.
  useEffect(() => {
    const running = runningRef.current;
    // React also empties the ref while the content of an element is loading again in a <Suspense>
    const isHidden = !ref.current && running?.element.isConnected;
    const element = isHidden ? running.element : ref.current;
    if (running && running.element === element && running.effect === effect) {
      return;
    }

    end();
    if (element && effect) {
      runningRef.current = { element, effect, end: effect(element) };
    }
  });

  useEffect(() => end, [end]);
}
