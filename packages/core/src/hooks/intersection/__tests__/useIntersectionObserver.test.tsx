import { useCallback, useRef, useState } from "react";
import { act, render, screen } from "@testing-library/react";

import {
  type IntersectionObserverOptions,
  useIntersectionObserver,
} from "../useIntersectionObserver";
import { useIntersectionObserverState } from "../useIntersectionObserverState";
import { useIntersectionReveal } from "../useIntersectionReveal";

/** jsdom has no IntersectionObserver, so keep the observers and tell them what they see */
class FakeIntersectionObserver {
  static all: FakeIntersectionObserver[] = [];

  targets = new Set<Element>();

  constructor(
    private callback: (entries: IntersectionObserverEntry[]) => void,
    public options?: IntersectionObserverOptions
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

  static get observing() {
    return FakeIntersectionObserver.all.filter(({ targets }) => targets.size);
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

interface InViewProps {
  isLoaded?: boolean;
  boxKey?: string;
  options?: IntersectionObserverOptions;
  shouldObserve?: boolean;
}

/** Shows if its box is in the viewport. The box can appear after the first render. */
const InView = ({
  isLoaded = true,
  boxKey,
  options,
  shouldObserve,
}: InViewProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const { isIntersecting } = useIntersectionObserverState(
    ref,
    options,
    shouldObserve
  );
  return (
    <>
      {isLoaded && <div key={boxKey} ref={ref} data-testid="box" />}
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

describe("the observed element", () => {
  useFakeObserver();

  it("can appear after the first render", () => {
    const view = render(<InView isLoaded={false} />);
    expect(FakeIntersectionObserver.observing).toHaveLength(0);

    view.rerender(<InView />);
    FakeIntersectionObserver.see(box(), true);
    expect(shown()).toBe("in");
  });

  it("can be replaced by another one", () => {
    const view = render(<InView boxKey="a" />);
    const before = box();
    view.rerender(<InView boxKey="b" />);
    expect(box()).not.toBe(before);

    FakeIntersectionObserver.see(before, true);
    expect(shown()).toBe("out");
    FakeIntersectionObserver.see(box(), true);
    expect(shown()).toBe("in");
  });

  it("is out of the viewport once it is removed", () => {
    const view = render(<InView />);
    const removed = box();
    FakeIntersectionObserver.see(removed, true);

    // the browser reports a removed element as not intersecting
    view.rerender(<InView isLoaded={false} />);
    FakeIntersectionObserver.see(removed, false);
    expect(shown()).toBe("out");
  });

  it("is the one of the newest ref, also while that ref is empty", () => {
    const Tabs = ({ tab }: { tab: "a" | "b" }) => {
      const a = useRef<HTMLDivElement>(null);
      const b = useRef<HTMLDivElement>(null);
      const { isIntersecting } = useIntersectionObserverState(
        tab === "a" ? a : b
      );
      return (
        <>
          <div ref={a} data-testid="box" />
          <output>{isIntersecting ? "in" : "out"}</output>
        </>
      );
    };
    const view = render(<Tabs tab="a" />);
    view.rerender(<Tabs tab="b" />);

    FakeIntersectionObserver.see(box(), true);
    expect(shown()).toBe("out");
  });

  it("is out of the viewport once it is removed, also after a change of its ref", () => {
    const Box = ({
      name,
      isLoaded = true,
    }: {
      name: "a" | "b";
      isLoaded?: boolean;
    }) => {
      const a = useRef<HTMLDivElement>(null);
      const b = useRef<HTMLDivElement>(null);
      const ref = name === "a" ? a : b;
      const { isIntersecting } = useIntersectionObserverState(ref);
      return (
        <>
          {isLoaded && <div ref={ref} data-testid="box" />}
          <output>{isIntersecting ? "in" : "out"}</output>
        </>
      );
    };
    const view = render(<Box name="a" />);
    const removed = box();
    FakeIntersectionObserver.see(removed, true);

    view.rerender(<Box name="b" />);
    view.rerender(<Box name="b" isLoaded={false} />);
    FakeIntersectionObserver.see(removed, false);
    expect(shown()).toBe("out");
  });

  it("is told to the newest callback once it is removed", () => {
    const before = jest.fn();
    const after = jest.fn();
    const Box = ({
      onObserve,
      isLoaded = true,
    }: {
      onObserve: () => void;
      isLoaded?: boolean;
    }) => {
      const ref = useRef<HTMLDivElement>(null);
      useIntersectionObserver(ref, undefined, true, onObserve);
      return isLoaded && <div ref={ref} data-testid="box" />;
    };
    const view = render(<Box onObserve={before} />);
    const removed = box();
    view.rerender(<Box onObserve={after} isLoaded={false} />);

    FakeIntersectionObserver.see(removed, false);
    expect(before).not.toHaveBeenCalled();
    expect(after).toHaveBeenCalledTimes(1);
  });

  it("is not observed while `shouldObserve` is false", () => {
    const view = render(<InView shouldObserve={false} />);
    expect(FakeIntersectionObserver.observing).toHaveLength(0);

    view.rerender(<InView shouldObserve />);
    expect(FakeIntersectionObserver.observing).toHaveLength(1);

    view.rerender(<InView shouldObserve={false} />);
    expect(FakeIntersectionObserver.observing).toHaveLength(0);
  });

  it("is no longer observed after the unmount", () => {
    const { unmount } = render(<InView />);
    unmount();
    expect(FakeIntersectionObserver.observing).toHaveLength(0);
  });
});

describe("the observer", () => {
  useFakeObserver();

  it("reports the newest of several entries", () => {
    render(<InView />);
    FakeIntersectionObserver.see(box(), true, false);
    expect(shown()).toBe("out");
  });

  it("is ignored after it is switched off", () => {
    const view = render(<InView />);
    const [observer] = FakeIntersectionObserver.all;
    view.rerender(<InView shouldObserve={false} />);

    // Safari can still report after disconnect()
    observer?.report(box(), true);
    expect(shown()).toBe("out");
  });

  it("stays the same when the options are written inline", () => {
    const inline = () => ({ rootMargin: "10px", threshold: [0, 0.5] });
    const view = render(<InView options={inline()} />);
    view.rerender(<InView options={inline()} />);
    expect(FakeIntersectionObserver.all).toHaveLength(1);
  });

  it.each<[string, IntersectionObserverOptions]>([
    ["threshold", { rootMargin: "10px", threshold: [0, 1] }],
    ["rootMargin", { rootMargin: "20px", threshold: [0, 0.5] }],
    ["root", { rootMargin: "10px", threshold: [0, 0.5], root: document.body }],
  ])("is made again when the %s changes", (_, options) => {
    const view = render(
      <InView options={{ rootMargin: "10px", threshold: [0, 0.5] }} />
    );
    view.rerender(<InView options={options} />);

    expect(FakeIntersectionObserver.all).toHaveLength(2);
    expect(FakeIntersectionObserver.observing).toHaveLength(1);
    expect(FakeIntersectionObserver.observing[0]?.options).toBe(options);
  });

  it("accepts `null` as the options", () => {
    const options = null as unknown as undefined;
    const view = render(<InView options={options} />);
    view.rerender(<InView options={options} />);
    FakeIntersectionObserver.see(box(), true);

    expect(shown()).toBe("in");
    expect(FakeIntersectionObserver.all).toHaveLength(1);
  });

  it("stays off after `disconnect()`, also when the component renders again", () => {
    const onObserve = jest.fn(
      (_entry: IntersectionObserverEntry, disconnect: () => void) =>
        disconnect()
    );
    const Once = () => {
      const ref = useRef<HTMLDivElement>(null);
      useIntersectionObserver(ref, undefined, true, onObserve);
      return <div ref={ref} data-testid="box" />;
    };
    const view = render(<Once />);
    FakeIntersectionObserver.see(box(), true);
    view.rerender(<Once />);

    expect(onObserve).toHaveBeenCalledTimes(1);
    expect(FakeIntersectionObserver.observing).toHaveLength(0);
  });

  it("stays off after `disconnect()` when the element is replaced", () => {
    const Lazy = () => {
      const ref = useRef<HTMLDivElement>(null);
      const [isSeen, setIsSeen] = useState(false);
      const onObserve = useCallback(
        (entry: IntersectionObserverEntry, disconnect: () => void) => {
          setIsSeen(entry.isIntersecting);
          if (entry.isIntersecting) disconnect();
        },
        []
      );
      useIntersectionObserver(ref, undefined, true, onObserve);
      return (
        <div
          key={isSeen ? "content" : "placeholder"}
          ref={ref}
          data-testid="box"
        >
          <output>{isSeen ? "content" : "placeholder"}</output>
        </div>
      );
    };
    render(<Lazy />);
    const placeholder = box();
    const [observer] = FakeIntersectionObserver.all;
    observer?.report(placeholder, true);
    expect(FakeIntersectionObserver.observing).toHaveLength(0);

    // Safari can still report after disconnect()
    observer?.report(placeholder, false);
    expect(shown()).toBe("content");
  });
});

describe("a callback that changes", () => {
  useFakeObserver();

  const Observing = ({ onObserve }: { onObserve: () => void }) => {
    const ref = useRef<HTMLDivElement>(null);
    useIntersectionObserver(ref, undefined, true, onObserve);
    return <div ref={ref} data-testid="box" />;
  };

  it("is told where the element is, e.g. to load more of a list", () => {
    const view = render(<Observing onObserve={jest.fn()} />);
    FakeIntersectionObserver.see(box(), true);

    const onObserve = jest.fn();
    view.rerender(<Observing onObserve={onObserve} />);
    // a browser reports to every new observer
    FakeIntersectionObserver.see(box(), true);
    expect(onObserve).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["keeps the entry in a state", false],
    ["also calls `disconnect()`", true],
  ])("comes to rest when it is written inline and %s", (_, isOnce) => {
    const Inline = () => {
      const ref = useRef<HTMLDivElement>(null);
      const [, setEntry] = useState<IntersectionObserverEntry | null>(null);
      useIntersectionObserver(ref, undefined, true, (entry, disconnect) => {
        setEntry(entry);
        if (isOnce) disconnect();
      });
      return <div ref={ref} data-testid="box" />;
    };
    render(<Inline />);

    const { all } = FakeIntersectionObserver;
    // the limit ends this test if the component never stops rendering
    for (let i = 0; i < all.length && i < 500; i++) {
      all[i]?.report(box(), true);
    }
    expect(all.length).toBeLessThan(100);
  });
});

describe("useIntersectionReveal()", () => {
  useFakeObserver();

  const Reveal = ({
    trackOnce,
    threshold = 0.5,
  }: {
    trackOnce: boolean;
    threshold?: number;
  }) => {
    const ref = useRef<HTMLDivElement>(null);
    const { isIntersecting } = useIntersectionReveal(ref, trackOnce, {
      threshold,
    });
    return (
      <div ref={ref} data-testid="box">
        <output>{isIntersecting ? "shown" : "hidden"}</output>
      </div>
    );
  };

  it("follows the element by default", () => {
    render(<Reveal trackOnce={false} />);
    FakeIntersectionObserver.see(box(), true);
    expect(shown()).toBe("shown");
    FakeIntersectionObserver.see(box(), false);
    expect(shown()).toBe("hidden");
  });

  it("reveals an element that is already out of the viewport again", () => {
    render(<Reveal trackOnce />);
    FakeIntersectionObserver.see(box(), true, false);
    expect(shown()).toBe("shown");
  });

  it("stays revealed with `trackOnce`, even when it is observed again", () => {
    const view = render(<Reveal trackOnce />);
    FakeIntersectionObserver.see(box(), true);
    expect(FakeIntersectionObserver.observing).toHaveLength(0);

    view.rerender(<Reveal trackOnce threshold={0.9} />);
    FakeIntersectionObserver.see(box(), false);
    expect(shown()).toBe("shown");
  });
});
