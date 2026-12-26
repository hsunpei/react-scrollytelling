import { createRef } from "react";
import { renderHook } from "@testing-library/react";

import { useSectionScroll } from "../useSectionScroll";

let observed: ((entry: IntersectionObserverEntry) => void) | null = null;

jest.mock("../intersection/useIntersectionObserver", () => ({
  ...jest.requireActual("../intersection/useIntersectionObserver"),
  useIntersectionObserver: (
    _ref: unknown,
    _options: unknown,
    _shouldObserve: boolean,
    onObserve: (entry: IntersectionObserverEntry) => void
  ) => {
    observed = onObserve;
  },
}));

const enterViewport = (isIntersecting: boolean, target?: Element) =>
  observed?.({ isIntersecting, target } as IntersectionObserverEntry);

/**
 * The scroll listener used to be added and removed with two different `bind()` functions.
 * It was never removed.
 */
describe("useSectionScroll window listener", () => {
  let added: number;
  let removed: number;

  beforeEach(() => {
    observed = null;
    added = 0;
    removed = 0;

    jest.spyOn(window, "addEventListener").mockImplementation((type) => {
      if (type === "scroll") added += 1;
    });
    jest.spyOn(window, "removeEventListener").mockImplementation((type) => {
      if (type === "scroll") removed += 1;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("registers exactly one listener, not one per visibility change", () => {
    const ref = createRef<Element>();
    renderHook(() => useSectionScroll(ref, jest.fn()));

    enterViewport(true);
    enterViewport(false);
    enterViewport(true);

    expect(added).toBe(1);
  });

  it("removes the listener on unmount", () => {
    const ref = createRef<Element>();
    const { unmount } = renderHook(() => useSectionScroll(ref, jest.fn()));

    enterViewport(true);
    unmount();

    expect(removed).toBe(added);
    expect(removed).toBeGreaterThan(0);
  });

  it("registers passively", () => {
    const ref = createRef<Element>();
    const spy = window.addEventListener as jest.Mock;
    renderHook(() => useSectionScroll(ref, jest.fn()));

    const scrollCall = spy.mock.calls.find(([type]) => type === "scroll");
    expect(scrollCall?.[2]).toEqual({ passive: true });
  });

  it("adds no listener when observation is off", () => {
    const ref = createRef<Element>();
    renderHook(() => useSectionScroll(ref, jest.fn(), false));

    expect(added).toBe(0);
  });
});

/** jsdom has no ResizeObserver, so keep the observers and tell them about the resized element */
class FakeResizeObserver {
  static all: FakeResizeObserver[] = [];

  targets = new Set<Element>();

  constructor(private callback: () => void) {
    FakeResizeObserver.all.push(this);
  }

  observe = (element: Element) => this.targets.add(element);

  disconnect = () => this.targets.clear();

  static resize(element: Element) {
    FakeResizeObserver.all
      .filter(({ targets }) => targets.has(element))
      .forEach(({ callback }) => callback());
  }
}

describe("useSectionScroll progress", () => {
  let section: HTMLElement;
  let sectionTop: number;

  /** The section is 1000 px tall. Its progress is told on the next frame. */
  function mountSection(shouldObserve = true) {
    const onScroll = jest.fn();
    const view = renderHook(
      (props) =>
        useSectionScroll({ current: section }, onScroll, props.shouldObserve),
      { initialProps: { shouldObserve } }
    );
    return {
      ...view,
      onScroll,
      ratio: () => onScroll.mock.lastCall?.[0].scrolledRatio,
    };
  }

  beforeAll(() => {
    // jsdom has no visualViewport, add one to fire its resize event
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      value: new EventTarget(),
    });
  });

  afterAll(() => {
    delete (window as { visualViewport?: unknown }).visualViewport;
  });

  beforeEach(() => {
    jest.useFakeTimers();
    FakeResizeObserver.all = [];
    window.ResizeObserver =
      FakeResizeObserver as unknown as typeof ResizeObserver;
    (window as { innerHeight: number }).innerHeight = 600;

    section = document.createElement("section");
    document.body.append(section);
    sectionTop = 100;
    section.getBoundingClientRect = () =>
      ({ top: sectionTop, height: 1000 }) as DOMRect;
  });

  afterEach(() => {
    section.remove();
    delete (window as { ResizeObserver?: unknown }).ResizeObserver;
    jest.useRealTimers();
  });

  it.each<[string, () => void]>([
    ["the window is resized", () => window.dispatchEvent(new Event("resize"))],
    [
      "a mobile browser hides its toolbars",
      () => window.visualViewport?.dispatchEvent(new Event("resize")),
    ],
    ["the section changes height", () => FakeResizeObserver.resize(section)],
    [
      "content above it changes height",
      () => FakeResizeObserver.resize(document.body),
    ],
  ])("is updated when %s", (_, change) => {
    const { ratio } = mountSection();
    enterViewport(true, section);
    jest.runAllTimers();
    expect(ratio()).toBe(0.5);

    sectionTop = 300;
    change();
    jest.runAllTimers();
    expect(ratio()).toBe(0.3);
  });

  it("is left alone by a resize when the section is out of the viewport", () => {
    const { onScroll } = mountSection();
    enterViewport(true, section);
    enterViewport(false, section);
    jest.runAllTimers();
    expect(onScroll).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new Event("resize"));
    FakeResizeObserver.resize(section);
    jest.runAllTimers();
    expect(onScroll).toHaveBeenCalledTimes(1);
  });

  it.each<[string, (view: ReturnType<typeof mountSection>) => void]>([
    ["the unmount", ({ unmount }) => unmount()],
    [
      "it is switched off",
      ({ rerender }) => rerender({ shouldObserve: false }),
    ],
  ])("is no longer updated after %s", (_, end) => {
    const view = mountSection();
    enterViewport(true, section);
    jest.runAllTimers();
    end(view);

    window.dispatchEvent(new Event("resize"));
    FakeResizeObserver.resize(section);
    jest.runAllTimers();
    expect(view.onScroll).toHaveBeenCalledTimes(1);
  });
});
