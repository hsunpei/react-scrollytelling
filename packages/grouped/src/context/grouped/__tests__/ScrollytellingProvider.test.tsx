import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { act, fireEvent, render } from "@testing-library/react";
import { useIntersectionObserver } from "@react-scrollytelling/core";

import { ScrollytellingProvider } from "../ScrollytellingProvider";
import {
  type ActiveSectionScrollInfo,
  type ActiveSectionTracker,
  ScrollytellingContext,
} from "../ScrollytellingContext";
import { useActiveSection } from "../../../hooks/section/useActiveSection";
import { useTrackedSectionScroll } from "../../../hooks/section/useTrackedSectionScroll";

jest.mock("@react-scrollytelling/core", () => ({
  ...jest.requireActual("@react-scrollytelling/core"),
  // mocked since jsdom has no IntersectionObserver
  useIntersectionObserver: jest.fn(),
}));

const VIEWPORT_HEIGHT = 600;
const SECTION_HEIGHT = 1000;

/** The height of the content above the first section */
let heightAbove = 0;

/** Whether the sections have `position: sticky`, and stay at the top of the viewport */
let isSticky = false;

/** jsdom has no layout, so stack the sections below the content above them */
function layOutSections() {
  jest
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: HTMLElement) {
      const { index } = this.dataset;
      let top =
        heightAbove + Number(index ?? 0) * SECTION_HEIGHT - window.scrollY;
      if (isSticky && index) top = Math.max(top, 0);
      return { top, bottom: top + SECTION_HEIGHT } as DOMRect;
    });
}

/** jsdom has no ResizeObserver, so keep the observers and tell them about the resized element */
class FakeResizeObserver {
  static all: FakeResizeObserver[] = [];

  targets = new Set<Element>();

  constructor(private callback: (entries: { target: Element }[]) => void) {
    FakeResizeObserver.all.push(this);
  }

  observe = (element: Element) => this.targets.add(element);

  disconnect = () => this.targets.clear();

  static resize(element: Element) {
    act(() => {
      FakeResizeObserver.all
        .filter(({ targets }) => targets.has(element))
        .forEach(({ callback }) => callback([{ target: element }]));
      jest.runAllTimers();
    });
  }
}

interface SectionProps {
  id: string;
  index: number;
  shouldObserve?: boolean;
}

const Section = ({ id, index, shouldObserve }: SectionProps) => {
  const ref = useRef<HTMLDivElement>(null);
  useTrackedSectionScroll(ref, id, undefined, shouldObserve);
  return <div ref={ref} data-index={index} />;
};

const Observer = ({
  onChange,
}: {
  onChange: (info: ActiveSectionScrollInfo) => void;
}) => {
  useActiveSection(onChange);
  return null;
};

function mountStory(children?: ReactNode) {
  const onChange = jest.fn<void, [ActiveSectionScrollInfo]>();
  const story = (extra?: ReactNode, shouldObserve?: boolean) => (
    <ScrollytellingProvider>
      <Section id="first" index={0} shouldObserve={shouldObserve} />
      <Section id="second" index={1} shouldObserve={shouldObserve} />
      <Section id="third" index={2} shouldObserve={shouldObserve} />
      <Observer onChange={onChange} />
      {extra}
    </ScrollytellingProvider>
  );
  const runFrames = () => act(() => void jest.runAllTimers());

  const view = render(story(children));
  runFrames();
  const wrapper = view.container.firstElementChild!;

  return {
    view,
    wrapper,
    /** What the provider last said about the active section */
    active: () => onChange.mock.lastCall?.[0],
    /** Renders something else after the sections */
    add: (extra: ReactNode) => view.rerender(story(extra)),
    /** Switches all the sections off */
    switchOff: () => {
      view.rerender(story(undefined, false));
      runFrames();
    },
    /** Renders something else after the sections that are switched off */
    addToSwitchedOff: (extra: ReactNode) => view.rerender(story(extra, false)),
    scrollBy: (distance: number) => {
      // the provider follows the scroll once the browser has seen its wrapper
      const observed = jest
        .mocked(useIntersectionObserver)
        .mock.calls.find(([ref]) => ref.current === wrapper);
      observed?.[3]?.(
        { isIntersecting: true } as IntersectionObserverEntry,
        jest.fn()
      );
      window.scrollY += distance;
      fireEvent.scroll(window);
      runFrames();
    },
  };
}

beforeEach(() => {
  jest.useFakeTimers();
  FakeResizeObserver.all = [];
  window.ResizeObserver =
    FakeResizeObserver as unknown as typeof ResizeObserver;
  (window as { innerHeight: number }).innerHeight = VIEWPORT_HEIGHT;
  // the viewport bottom is in the middle of the second section
  heightAbove = 2000;
  window.scrollY = 2900;
  isSticky = false;
  layOutSections();
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  window.scrollY = 0;
  delete (window as { ResizeObserver?: unknown }).ResizeObserver;
});

describe("a story whose sections are moved by the content above them", () => {
  it("finds the section on the screen after the content above shrinks", () => {
    const { active, wrapper } = mountStory();
    expect(active()).toMatchObject({
      trackingId: "second",
      scrolledRatio: 0.5,
    });

    // no section is resized, but each of them moves up
    heightAbove = 1000;
    FakeResizeObserver.resize(wrapper);

    expect(active()).toMatchObject({
      trackingId: "third",
      scrolledRatio: 0.5,
    });
  });

  it("measures the sections when only the page around the story is resized", () => {
    const { active } = mountStory();

    heightAbove = 2400;
    FakeResizeObserver.resize(document.body);

    expect(active()).toMatchObject({
      trackingId: "second",
      scrolledRatio: 0.1,
    });
  });

  it("measures the sections when the element around the story is resized", () => {
    const { active, view } = mountStory();

    heightAbove = 2400;
    FakeResizeObserver.resize(view.container);

    expect(active()).toMatchObject({
      trackingId: "second",
      scrolledRatio: 0.1,
    });
  });

  it("measures the sections on the next scroll when nothing was resized", () => {
    // e.g. below a sibling that grows, in a `body` with a fixed height
    const { active, scrollBy } = mountStory();

    heightAbove = 2400;
    scrollBy(100);

    expect(active()).toMatchObject({
      trackingId: "second",
      scrolledRatio: 0.2,
    });
  });

  it("stops observing once the story unmounts", () => {
    const { view } = mountStory();
    view.unmount();

    const observed = FakeResizeObserver.all.flatMap(({ targets }) => [
      ...targets,
    ]);
    expect(observed).toEqual([]);
  });
});

/** A page that is locked by a modal: it stays where it is, but `scrollY` is 0. */
function lockPage() {
  const { scrollY } = window;
  const changeTo = (y: number, height: number) => {
    window.scrollY = y;
    heightAbove = height;
    // `body` is out of the flow, so only `html` is resized
    FakeResizeObserver.resize(document.documentElement);
    fireEvent.scroll(window);
    act(() => void jest.runAllTimers());
  };
  const before = heightAbove;
  changeTo(0, before - scrollY);
  return { unlock: () => changeTo(scrollY, before) };
}

describe("sticky sections that lie on top of each other", () => {
  beforeEach(() => {
    isSticky = true;
  });

  it("stay in their order after a modal has locked the page", () => {
    const { active, scrollBy } = mountStory();
    // the third section covers the others
    scrollBy(1200);
    expect(active()).toMatchObject({ trackingId: "third", scrolledRatio: 0.7 });

    lockPage().unlock();
    expect(active()).toMatchObject({ trackingId: "third", scrolledRatio: 0.7 });

    scrollBy(-1000);
    expect(active()).toMatchObject({ trackingId: "second" });
  });
});

describe("sections in a list", () => {
  interface ListProps {
    names: string[];
    children: (name: string, index: number) => ReactNode;
  }

  function mountList({ names, children }: ListProps) {
    const onChange = jest.fn<void, [ActiveSectionScrollInfo]>();
    const list = (items: string[]) => (
      <ScrollytellingProvider>
        <Observer onChange={onChange} />
        {items.map(children)}
      </ScrollytellingProvider>
    );
    const runFrames = () => act(() => void jest.runAllTimers());
    const view = render(list(names));
    runFrames();
    return {
      active: () => onChange.mock.lastCall?.[0],
      change: (items: string[]) => {
        view.rerender(list(items));
        runFrames();
      },
    };
  }

  it("keep their ids when these are the index, and one is added in front", () => {
    const { active, change } = mountList({
      names: ["a", "b", "c"],
      children: (name, index) => (
        <Section key={name} id={`${index}`} index={index} />
      ),
    });
    expect(active()).toMatchObject({ trackingId: "1", scrolledRatio: 0.5 });

    change(["z", "a", "b", "c"]);
    expect(active()).toMatchObject({ trackingId: "1", scrolledRatio: 0.5 });
  });

  it("keep their ids when the index is the key, and the first is removed", () => {
    const { active, change } = mountList({
      names: ["a", "b", "c", "d"],
      children: (name, index) => (
        <Section key={index} id={name} index={index} />
      ),
    });
    expect(active()).toMatchObject({ trackingId: "b" });

    change(["b", "c", "d"]);
    expect(active()).toMatchObject({ trackingId: "c", scrolledRatio: 0.5 });
  });

  const WithCallback = ({ id, index }: SectionProps) => {
    const ref = useRef<HTMLDivElement>(null);
    const [progress, setProgress] = useState(0);
    useTrackedSectionScroll(ref, id, ({ scrolledRatio }) =>
      setProgress(scrolledRatio)
    );
    return <div ref={ref} data-index={index} data-progress={progress} />;
  };

  const WithOptions = ({ id, index }: SectionProps) => {
    const ref = useRef<HTMLDivElement>(null);
    useTrackedSectionScroll(ref, id, undefined, true, { threshold: 0.5 });
    return <div ref={ref} data-index={index} />;
  };

  it.each([
    ["callback", WithCallback],
    ["options", WithOptions],
  ])("can swap places when their %s is written inline", (_, Inline) => {
    const { active, change } = mountList({
      names: ["Paris", "Lyon"],
      children: (name, index) => <Inline key={name} id={name} index={index} />,
    });
    expect(active()).toMatchObject({ trackingId: "Lyon", scrolledRatio: 0.5 });

    change(["Lyon", "Paris"]);
    expect(active()).toMatchObject({ trackingId: "Paris", scrolledRatio: 0.5 });

    change(["Paris", "Lyon"]);
    expect(active()).toMatchObject({ trackingId: "Lyon", scrolledRatio: 0.5 });
  });
});

describe("a component that follows the active section", () => {
  it("is told where the section is when it mounts after the scroll", () => {
    const { active, add } = mountStory();
    const onChange = jest.fn();
    add(<Observer onChange={onChange} />);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({
      trackingId: "second",
      scrolledRatio: 0.5,
      viewportBtmDistance: 500,
    });
    expect(onChange).toHaveBeenCalledWith(active());
  });

  it("is told nothing when all the sections are switched off before it mounts", () => {
    const { active, switchOff, addToSwitchedOff } = mountStory();
    expect(active()).toMatchObject({ trackingId: "second" });

    switchOff();
    const onChange = jest.fn();
    addToSwitchedOff(<Observer onChange={onChange} />);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("works with a context that is made by hand, e.g. in a test", () => {
    const onChange = jest.fn();
    const ByHand = ({ activeId }: { activeId: string | null }) => {
      const value = useMemo(
        () =>
          ({
            activeSectionIdRef: { current: activeId },
            activeSectionRatioRef: { current: 0.5 },
            subscribe: jest.fn(),
            unsubscribe: jest.fn(),
          }) as unknown as ActiveSectionTracker,
        [activeId]
      );
      return (
        <ScrollytellingContext.Provider value={value}>
          <Observer onChange={onChange} />
        </ScrollytellingContext.Provider>
      );
    };
    const view = render(<ByHand activeId={null} />);
    expect(onChange).not.toHaveBeenCalled();

    view.rerender(<ByHand activeId="first" />);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ trackingId: "first", scrolledRatio: 0.5 })
    );
  });

  it("can keep what it is told in a state with an inline callback", () => {
    const onRender = jest.fn();
    const Inline = () => {
      const [ratio, setRatio] = useState({ of: "", is: 0 });
      useEffect(() => onRender());
      useActiveSection(({ trackingId, scrolledRatio }) => {
        // the limit ends this test if the component never stops rendering
        if (onRender.mock.calls.length > 100) return;
        setRatio({ of: trackingId, is: scrolledRatio });
      });
      return <output>{`${ratio.of} ${ratio.is}`}</output>;
    };
    const { view, scrollBy } = mountStory(<Inline />);
    expect(view.getByRole("status").textContent).toBe("second 0.5");

    onRender.mockClear();
    scrollBy(100);
    expect(view.getByRole("status").textContent).toBe("second 0.6");
    expect(onRender).toHaveBeenCalledTimes(1);
  });

  it("is told through its newest callback", () => {
    const { add, scrollBy } = mountStory();
    const before = jest.fn();
    const after = jest.fn();
    add(<Observer onChange={before} />);
    before.mockClear();

    add(<Observer onChange={after} />);
    scrollBy(100);

    expect(before).not.toHaveBeenCalled();
    expect(after).toHaveBeenLastCalledWith(
      expect.objectContaining({ scrolledRatio: 0.6 })
    );
  });
});
