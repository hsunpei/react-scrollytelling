import { useCallback, useEffect, useRef } from "react";

/**
 * Returns a function that calls the newest `callback` and does not change between renders.
 * With it, a callback written inline does not subscribe again in every render.
 */
export function useNewestCallback<T extends unknown[]>(
  callback?: (...params: T) => void
) {
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  return useCallback((...params: T) => {
    callbackRef.current?.(...params);
  }, []);
}
