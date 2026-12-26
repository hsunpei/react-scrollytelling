/** Calls that are further apart have nothing to do with each other. */
const PAUSE_MS = 500;

/**
 * A callback can cause its own next call, e.g. when it sets a state and the page changes with it.
 * @param limit - How often the same place can come back in a row
 * @returns A function that is `true` when a call has to be left out to end such a loop
 */
export function createLoopGuard(limit: number) {
  const places = new Map<string, { count: number; at: number }>();

  return (place: string) => {
    const now = performance.now();
    places.forEach(({ at }, key) => {
      if (now - at > PAUSE_MS) places.delete(key);
    });

    const count = (places.get(place)?.count ?? 0) + 1;
    if (count > limit) {
      places.clear();
      return true;
    }
    places.set(place, { count, at: now });
    return false;
  };
}
