import { createRef, Suspense, use, useEffect, useState } from "react";
import { act, render } from "@testing-library/react";
import {
  type SectionScrollInfo,
  useIntersectionObserver,
} from "@react-scrollytelling/core";

import { useTrackedSectionScroll } from "../useTrackedSectionScroll";
import { TrackedSections } from "../../../context/grouped/TrackedSections";
import { useScrollytelling } from "../../grouped/useScrollytelling";

jest.mock("../../grouped/useScrollytelling");

jest.mock("@react-scrollytelling/core", () => ({
  ...jest.requireActual("@react-scrollytelling/core"),
  // mocked since jsdom has no IntersectionObserver
  useIntersectionObserver: jest.fn(),
}));

const mockedUseScrollytelling = useScrollytelling as jest.MockedFunction<
  typeof useScrollytelling
>;

function mountSection(onScroll?: (scrollInfo: SectionScrollInfo) => void) {
  const ref = createRef<HTMLDivElement>();

  const Section = () => {
    useTrackedSectionScroll(ref, "section-1", onScroll);
    return <div ref={ref} />;
  };

  const view = render(<Section />);
  return { ref, view };
}

/** Set the viewport height. The section is as tall as the viewport, like most scrollytelling layouts. */
function setViewportHeight(height: number, elementTop: number) {
  (window as { innerHeight: number }).innerHeight = height;
  jest
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockReturnValue({
      top: elementTop,
      bottom: elementTop + height,
      height,
      left: 0,
      right: 0,
      width: 0,
      x: 0,
      y: elementTop,
      toJSON: () => ({}),
    } as DOMRect);
}

describe("a section whose viewport changes height", () => {
  let trackedSections: TrackedSections;

  beforeAll(() => {
    // jsdom has no visualViewport, add one to fire its resize event
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      value: new EventTarget(),
    });
  });

  beforeEach(() => {
    trackedSections = new TrackedSections();
    mockedUseScrollytelling.mockReturnValue({
      trackedSections,
    } as ReturnType<typeof useScrollytelling>);
    window.scrollY = 0;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("re-measures when the browser collapses its toolbars", () => {
    setViewportHeight(600, 0);
    mountSection();

    expect(trackedSections.getSection("section-1")?.sectionBottom).toBe(600);

    // the viewport and the section get taller when the toolbars are hidden
    setViewportHeight(660, 0);
    act(() => {
      window.visualViewport?.dispatchEvent(new Event("resize"));
    });

    // it would still be 600 if the section was only measured on mount
    expect(trackedSections.getSection("section-1")?.sectionBottom).toBe(660);
  });

  it("re-measures on a plain window resize too", () => {
    setViewportHeight(600, 0);
    mountSection();

    setViewportHeight(500, 0);
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });

    expect(trackedSections.getSection("section-1")?.sectionBottom).toBe(500);
  });

  it("follows the section when it is pushed down the document", () => {
    setViewportHeight(600, 0);
    mountSection();

    // this section moved down without resizing because a section above got taller
    setViewportHeight(600, 120);
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });

    expect(trackedSections.getSection("section-1")?.sectionTop).toBe(120);
  });

  it("does not put the section back in the viewport set when it resizes", () => {
    setViewportHeight(600, 0);
    mountSection();

    // the section is removed from the sections in the viewport after scrolling past it
    trackedSections.untrackSection("section-1");
    expect(trackedSections.findClosestToBottomId(0, 600)).toBe("section-1");

    setViewportHeight(660, 0);
    act(() => {
      window.visualViewport?.dispatchEvent(new Event("resize"));
    });

    expect(trackedSections.getSection("section-1")?.sectionBottom).toBe(660);

    const tracked = trackedSections as unknown as {
      trackedSections: Map<string, unknown>;
    };
    expect(tracked.trackedSections.has("section-1")).toBe(false);
  });

  it("stops listening once the section unmounts", () => {
    setViewportHeight(600, 0);
    const { view } = mountSection();

    view.unmount();

    expect(() => {
      window.dispatchEvent(new Event("resize"));
      window.visualViewport?.dispatchEvent(new Event("resize"));
    }).not.toThrow();
    expect(trackedSections.getSection("section-1")).toBeUndefined();
  });
});

describe("a section that leaves the viewport", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([
    { side: "top", elementTop: -600, scrolledRatio: 1 },
    { side: "bottom", elementTop: 600, scrolledRatio: 0 },
  ])(
    "gets its final progress when it leaves through the $side",
    ({ elementTop, scrolledRatio }) => {
      mockedUseScrollytelling.mockReturnValue({
        trackedSections: new TrackedSections(),
      } as ReturnType<typeof useScrollytelling>);
      const onScroll = jest.fn<void, [SectionScrollInfo]>();
      setViewportHeight(600, 0);
      mountSection(onScroll);

      setViewportHeight(600, elementTop);
      const onObserve = jest.mocked(useIntersectionObserver).mock.lastCall?.[3];
      onObserve?.(
        { isIntersecting: false } as IntersectionObserverEntry,
        jest.fn()
      );

      expect(onScroll).toHaveBeenLastCalledWith(
        expect.objectContaining({ scrolledRatio, isIntersecting: false })
      );
    }
  );
});

describe("a section that is tracked", () => {
  let trackedSections: TrackedSections;
  const tracked = () => trackedSections.getSection("section-1");

  const active: SectionScrollInfo = {
    isIntersecting: true,
    scrolledRatio: 0.5,
    scrollBottom: 600,
    distance: 300,
  };

  interface SectionProps {
    isLoaded?: boolean;
    shouldObserve?: boolean;
    onScroll?: (scrollInfo: SectionScrollInfo) => void;
  }

  const ref = createRef<HTMLDivElement>();
  const Section = ({
    isLoaded = true,
    shouldObserve,
    onScroll,
  }: SectionProps) => {
    useTrackedSectionScroll(ref, "section-1", onScroll, shouldObserve);
    return isLoaded && <div ref={ref} />;
  };

  beforeEach(() => {
    trackedSections = new TrackedSections();
    mockedUseScrollytelling.mockReturnValue({
      trackedSections,
    } as ReturnType<typeof useScrollytelling>);
    setViewportHeight(600, 0);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("can appear after the first render, and be removed", () => {
    const view = render(<Section isLoaded={false} />);
    expect(tracked()).toBeUndefined();

    view.rerender(<Section />);
    expect(tracked()?.sectionBottom).toBe(600);
    setViewportHeight(500, 0);
    window.dispatchEvent(new Event("resize"));
    expect(tracked()?.sectionBottom).toBe(500);

    view.rerender(<Section isLoaded={false} />);
    expect(tracked()).toBeUndefined();
  });

  it("stays while its content is loading again", async () => {
    const loading = new Promise<void>(() => {});
    const Content = ({ isLoading }: { isLoading: boolean }) => {
      if (isLoading) use(loading);
      return <p>Content</p>;
    };
    const Chapter = ({
      id = "section-1",
      isLoading = false,
    }: {
      id?: string;
      isLoading?: boolean;
    }) => {
      useTrackedSectionScroll(ref, id);
      return (
        <Suspense fallback="Loading">
          <div ref={ref}>
            <Content isLoading={isLoading} />
          </div>
        </Suspense>
      );
    };
    const view = render(<Chapter />);
    const change = (chapter: React.ReactNode) =>
      act(async () => view.rerender(chapter));

    await change(<Chapter isLoading />);
    // React hides the section, and empties the ref until the content is there
    expect(ref.current).toBeNull();
    expect(tracked()).toBeDefined();

    await change(<Chapter id="section-2" isLoading />);
    expect(tracked()).toBeUndefined();

    await change(<Chapter id="section-2" />);
    const onObserve = jest.mocked(useIntersectionObserver).mock.lastCall?.[3];
    onObserve?.(
      { isIntersecting: true } as IntersectionObserverEntry,
      jest.fn()
    );
    expect(trackedSections.getSection("section-2")).toBeDefined();

    view.unmount();
    expect(trackedSections.getSection("section-2")).toBeUndefined();
  });

  it("is left out while `shouldObserve` is false", () => {
    const view = render(<Section shouldObserve={false} />);
    expect(tracked()).toBeUndefined();

    view.rerender(<Section shouldObserve />);
    expect(tracked()).toBeDefined();

    view.rerender(<Section shouldObserve={false} />);
    expect(tracked()).toBeUndefined();
  });

  it("can keep its progress in a state with an inline callback", () => {
    const onRender = jest.fn();
    const Inline = () => {
      const [progress, setProgress] = useState({ ratio: 0 });
      useEffect(() => onRender());
      useTrackedSectionScroll(ref, "section-1", ({ scrolledRatio }) =>
        setProgress({ ratio: scrolledRatio })
      );
      return <div ref={ref}>{progress.ratio}</div>;
    };
    render(<Inline />);
    const before = tracked();
    const onObserve = jest.mocked(useIntersectionObserver).mock.lastCall?.[3];

    act(() => before?.onActiveScroll?.(active));
    expect(ref.current?.textContent).toBe("0.5");
    expect(onRender).toHaveBeenCalledTimes(2);
    // it is not registered or observed again
    expect(tracked()).toBe(before);
    expect(jest.mocked(useIntersectionObserver).mock.lastCall?.[3]).toBe(
      onObserve
    );
  });

  it("calls its newest callback", () => {
    const before = jest.fn();
    const after = jest.fn();
    const view = render(<Section onScroll={before} />);
    view.rerender(<Section onScroll={after} />);

    tracked()?.onActiveScroll?.(active);
    expect(before).not.toHaveBeenCalled();
    expect(after).toHaveBeenCalledWith(active);
  });
});
