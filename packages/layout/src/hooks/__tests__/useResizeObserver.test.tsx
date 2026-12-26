import { useRef } from "react";
import { act, render, screen } from "@testing-library/react";

import { useResizeObserver } from "../useResizeObserver";

/** jsdom has no ResizeObserver, so keep the observers and tell them about the resized element */
class FakeResizeObserver {
  static all: FakeResizeObserver[] = [];

  targets = new Set<Element>();

  constructor(private callback: (entries: ResizeObserverEntry[]) => void) {
    FakeResizeObserver.all.push(this);
  }

  observe = (element: Element) => this.targets.add(element);

  disconnect = () => this.targets.clear();

  static resize(element: Element, inlineSize: number, blockSize: number) {
    const entry = {
      target: element,
      borderBoxSize: [{ inlineSize, blockSize }],
    } as unknown as ResizeObserverEntry;
    act(() => {
      FakeResizeObserver.all
        .filter(({ targets }) => targets.has(element))
        .forEach(({ callback }) => callback([entry]));
    });
  }
}

const Box = ({
  isLoaded = true,
  boxKey,
}: {
  isLoaded?: boolean;
  boxKey?: string;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useResizeObserver(ref);
  return (
    <>
      {isLoaded && <div key={boxKey} ref={ref} data-testid="box" />}
      <output>{`${width} x ${height}`}</output>
    </>
  );
};

const box = () => screen.getByTestId("box");
const size = () => screen.getByRole("status").textContent;

describe("useResizeObserver()", () => {
  beforeEach(() => {
    FakeResizeObserver.all = [];
    window.ResizeObserver =
      FakeResizeObserver as unknown as typeof ResizeObserver;
  });

  afterEach(() => {
    delete (window as { ResizeObserver?: unknown }).ResizeObserver;
  });

  it("follows the size of an element that appears after the first render", () => {
    const view = render(<Box isLoaded={false} />);
    view.rerender(<Box />);
    FakeResizeObserver.resize(box(), 320, 180);
    expect(size()).toBe("320 x 180");
  });

  it("follows the element that replaces another one", () => {
    const view = render(<Box boxKey="a" />);
    const before = box();
    view.rerender(<Box boxKey="b" />);

    FakeResizeObserver.resize(before, 100, 100);
    expect(size()).toBe("0 x 0");
    FakeResizeObserver.resize(box(), 320, 180);
    expect(size()).toBe("320 x 180");
  });

  it("no longer follows an element whose ref makes way for an empty one", () => {
    const Tabs = ({ tab }: { tab: "a" | "b" }) => {
      const a = useRef<HTMLDivElement>(null);
      const b = useRef<HTMLDivElement>(null);
      const { width, height } = useResizeObserver(tab === "a" ? a : b);
      return (
        <>
          <div ref={a} data-testid="box" />
          <output>{`${width} x ${height}`}</output>
        </>
      );
    };
    const view = render(<Tabs tab="a" />);
    view.rerender(<Tabs tab="b" />);

    FakeResizeObserver.resize(box(), 320, 180);
    expect(size()).toBe("0 x 0");
  });

  it("has no size once the element is removed", () => {
    const view = render(<Box />);
    const removed = box();
    FakeResizeObserver.resize(removed, 320, 180);

    // the browser reports a removed element without a size
    view.rerender(<Box isLoaded={false} />);
    FakeResizeObserver.resize(removed, 0, 0);
    expect(size()).toBe("0 x 0");
  });

  it("keeps one observer, and stops it on unmount", () => {
    const view = render(<Box />);
    view.rerender(<Box />);
    expect(FakeResizeObserver.all).toHaveLength(1);

    view.unmount();
    expect(FakeResizeObserver.all[0]?.targets.size).toBe(0);
  });
});
