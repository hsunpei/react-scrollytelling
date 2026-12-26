import { StrictMode, type ReactNode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  useIntersectionReveal,
  useSectionScrollState,
} from "@react-scrollytelling/core";
import {
  ScrollytellingProvider,
  useActiveSection,
  useTrackedSectionScroll,
} from "@react-scrollytelling/grouped";
import "./index.css";

const Spacer = ({ id, height }: { id?: string; height: string }) => (
  <div data-testid={id} style={{ height, background: "#e2e8f0" }} />
);

const Toolbar = ({ children }: { children: ReactNode }) => (
  <div style={{ position: "fixed", top: 0, zIndex: 1, background: "white" }}>
    {children}
  </div>
);

const Section = ({
  id,
  shouldObserve,
}: {
  id: string;
  shouldObserve?: boolean;
}) => {
  const ref = useRef<HTMLElement>(null);
  useTrackedSectionScroll(ref, id, undefined, shouldObserve);
  return <section ref={ref} id={id} className="tracked-section" />;
};

/** Its callback is written inline, and makes a new object in every call. */
const ActiveSection = ({ testId }: { testId: string }) => {
  const [active, setActive] = useState({ id: "", ratio: 0, distance: 0 });
  useActiveSection(({ trackingId, scrolledRatio, viewportBtmDistance }) => {
    setActive({
      id: trackingId,
      ratio: scrolledRatio,
      distance: viewportBtmDistance,
    });
  });

  // Written on the element for the tests to read.
  const ref = useRef<HTMLOutputElement>(null);
  const rendersRef = useRef(0);
  useEffect(() => {
    rendersRef.current += 1;
    ref.current?.setAttribute("data-renders", `${rendersRef.current}`);
  });

  return (
    <output
      ref={ref}
      data-testid={testId}
      data-ratio={active.ratio}
      data-distance={active.distance}
    >
      {active.id}
    </output>
  );
};

const Story = () => {
  const [isLoaded, setIsLoaded] = useState(false);
  return (
    <>
      <Spacer id="above" height="50vh" />
      <ScrollytellingProvider>
        <Toolbar>
          <button data-testid="load" onClick={() => setIsLoaded(true)}>
            Load
          </button>
          <ActiveSection testId="active" />
          {isLoaded && <ActiveSection testId="late-active" />}
        </Toolbar>
        <Section id="first" />
        <Section id="switched-off" shouldObserve={false} />
        <Section id="second" />
      </ScrollytellingProvider>
      <Spacer height="100vh" />
    </>
  );
};

/** The section is there after the loading, in the same component that tracks it. */
const LateSection = () => {
  const [isLoaded, setIsLoaded] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const { scrolledRatio, isIntersecting } = useSectionScrollState(ref);
  useTrackedSectionScroll(ref, "late");
  return (
    <>
      <Toolbar>
        <button data-testid="load" onClick={() => setIsLoaded(!isLoaded)}>
          Load
        </button>
        <ActiveSection testId="active" />
        <output
          data-testid="single"
          data-ratio={scrolledRatio}
          data-in-view={isIntersecting}
        />
      </Toolbar>
      <Spacer id="above" height="50vh" />
      {isLoaded && <section ref={ref} id="late" className="tracked-section" />}
      <Spacer height="150vh" />
    </>
  );
};

const RevealOnce = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [renders, setRenders] = useState(1);
  const { isIntersecting } = useIntersectionReveal(ref, true, {
    threshold: 0.5,
  });
  return (
    <>
      <Toolbar>
        <button data-testid="render" onClick={() => setRenders(renders + 1)}>
          Render again
        </button>
        <output data-testid="renders">{renders}</output>
      </Toolbar>
      <Spacer height="150vh" />
      <div ref={ref} data-testid="reveal" style={{ height: 200 }}>
        {isIntersecting ? "shown" : "hidden"}
      </div>
      <Spacer height="150vh" />
    </>
  );
};

/** Each case is a page of its own: `cases.html?case=story` */
const cases: Record<string, ReactNode> = {
  story: <Story />,
  late: (
    <ScrollytellingProvider>
      <LateSection />
    </ScrollytellingProvider>
  ),
  reveal: <RevealOnce />,
};

const name = new URLSearchParams(window.location.search).get("case") ?? "";

createRoot(document.getElementById("root")!).render(
  <StrictMode>{cases[name]}</StrictMode>
);
