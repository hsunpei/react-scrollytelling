import { useRef } from "react";
import { act, render } from "@testing-library/react";

import { ScrollytellingProvider } from "../ScrollytellingProvider";
import { type ActiveSectionScrollInfo } from "../ScrollytellingContext";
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

/** jsdom has no layout, so stack the sections below the content above them */
function layOutSections() {
  jest
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: HTMLElement) {
      const index = Number(this.dataset.index ?? 0);
      const top = heightAbove + index * SECTION_HEIGHT - window.scrollY;
      return { top, bottom: top + SECTION_HEIGHT } as DOMRect;
    });
}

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
    act(() => {
      FakeResizeObserver.all
        .filter(({ targets }) => targets.has(element))
        .forEach(({ callback }) => callback());
      jest.runAllTimers();
    });
  }
}

const Section = ({ id, index }: { id: string; index: number }) => {
  const ref = useRef<HTMLDivElement>(null);
  useTrackedSectionScroll(ref as React.RefObject<Element>, id);
  return <div ref={ref} data-index={index} />;
};

function mountStory() {
  const onChange = jest.fn<void, [ActiveSectionScrollInfo]>();
  const Observer = () => {
    useActiveSection(onChange);
    return null;
  };

  const view = render(
    <ScrollytellingProvider>
      <Section id="first" index={0} />
      <Section id="second" index={1} />
      <Section id="third" index={2} />
      <Observer />
    </ScrollytellingProvider>
  );
  act(() => {
    jest.runAllTimers();
  });

  return {
    view,
    wrapper: view.container.firstElementChild!,
    /** What the provider last said about the active section */
    active: () => onChange.mock.lastCall?.[0],
  };
}

describe("a story whose sections are moved by the content above them", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    FakeResizeObserver.all = [];
    window.ResizeObserver =
      FakeResizeObserver as unknown as typeof ResizeObserver;
    (window as { innerHeight: number }).innerHeight = VIEWPORT_HEIGHT;
    // the viewport bottom is in the middle of the second section
    heightAbove = 2000;
    window.scrollY = 2900;
    layOutSections();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    window.scrollY = 0;
    delete (window as { ResizeObserver?: unknown }).ResizeObserver;
  });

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

  it("stops observing once the story unmounts", () => {
    const { view } = mountStory();
    view.unmount();

    const observed = FakeResizeObserver.all.flatMap(({ targets }) => [
      ...targets,
    ]);
    expect(observed).toEqual([]);
  });
});
