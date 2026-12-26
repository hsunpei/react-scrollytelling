import { useRef } from "react";
import { render, screen } from "@testing-library/react";

import { useIntersectionObserverState } from "../useIntersectionObserverState";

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
