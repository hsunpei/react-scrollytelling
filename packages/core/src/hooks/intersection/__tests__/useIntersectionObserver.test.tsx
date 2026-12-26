import { useRef } from "react";
import { act, render, screen } from "@testing-library/react";

import { useIntersectionObserverState } from "../useIntersectionObserverState";

/** jsdom has no IntersectionObserver, so keep the observers and tell them what they see */
class FakeIntersectionObserver {
  static all: FakeIntersectionObserver[] = [];

  targets = new Set<Element>();

  constructor(
    private callback: (entries: IntersectionObserverEntry[]) => void
  ) {
    FakeIntersectionObserver.all.push(this);
  }

  observe = (element: Element) => this.targets.add(element);

  unobserve = (element: Element) => this.targets.delete(element);

  disconnect = () => this.targets.clear();

  /** Each value is one entry, the newest one last. */
  report(target: Element, ...isIntersecting: boolean[]) {
    const entries = isIntersecting.map((value) => ({
      isIntersecting: value,
      target,
    }));
    act(() => this.callback(entries as unknown as IntersectionObserverEntry[]));
  }

  static see(element: Element, ...isIntersecting: boolean[]) {
    FakeIntersectionObserver.all
      .filter(({ targets }) => targets.has(element))
      .forEach((observer) => observer.report(element, ...isIntersecting));
  }
}

function useFakeObserver() {
  beforeEach(() => {
    FakeIntersectionObserver.all = [];
    window.IntersectionObserver =
      FakeIntersectionObserver as unknown as typeof IntersectionObserver;
  });

  afterEach(() => {
    delete (window as { IntersectionObserver?: unknown }).IntersectionObserver;
  });
}

const box = () => screen.getByTestId("box");

/** Shows if its box is in the viewport */
const InView = () => {
  const ref = useRef<HTMLDivElement>(null);
  const { isIntersecting } = useIntersectionObserverState(ref);
  return (
    <>
      <div ref={ref} data-testid="box" />
      <output>{isIntersecting ? "in" : "out"}</output>
    </>
  );
};

const shown = () => screen.getByRole("status").textContent;

describe("without IntersectionObserver, as in jsdom", () => {
  it("renders the component", () => {
    render(<InView />);
    expect(shown()).toBe("out");
  });
});

describe("the observer", () => {
  useFakeObserver();

  it("reports the newest of several entries", () => {
    render(<InView />);
    FakeIntersectionObserver.see(box(), true, false);
    expect(shown()).toBe("out");
  });
});
