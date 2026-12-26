import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  StrictMode,
  Suspense,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import {
  useIntersectionObserver,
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

/** Counts the renders of a component on its element, for the tests to read. */
function useRenderCount(ref: RefObject<HTMLElement | null>) {
  const rendersRef = useRef(0);
  useEffect(() => {
    rendersRef.current += 1;
    ref.current?.setAttribute("data-renders", `${rendersRef.current}`);
  });
}

const Section = ({
  id,
  shouldObserve,
  style,
}: {
  id: string;
  shouldObserve?: boolean;
  style?: CSSProperties;
}) => {
  const ref = useRef<HTMLElement>(null);
  useTrackedSectionScroll(ref, id, undefined, shouldObserve);
  return (
    <section ref={ref} id={id} className="tracked-section" style={style} />
  );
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

  const ref = useRef<HTMLOutputElement>(null);
  useRenderCount(ref);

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

/** Its second part is only there once half of the first part has been read. */
const GrowingSection = () => {
  const ref = useRef<HTMLElement>(null);
  const { scrolledRatio } = useSectionScrollState(ref);
  useRenderCount(ref);
  return (
    <>
      <Spacer height="150vh" />
      <section ref={ref} data-testid="growing" data-ratio={scrolledRatio}>
        <Spacer height="60vh" />
        {scrolledRatio > 0.5 && <Spacer height="20vh" />}
      </section>
      <Spacer height="150vh" />
    </>
  );
};

/** Its callback is written inline, and keeps the entry in a state. */
const InlineObserver = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [entry, setEntry] = useState<IntersectionObserverEntry | null>(null);
  useIntersectionObserver(ref, undefined, true, (newest) => setEntry(newest));
  useRenderCount(ref);
  return (
    <div ref={ref} data-testid="inline">
      {entry?.isIntersecting ? "in view" : "out of view"}
    </div>
  );
};

const HALF = { threshold: 0.5 };

/** Half of the placeholder fits in the viewport, but never half of the content. */
const LazyContent = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [isShown, setIsShown] = useState(false);
  const onObserve = useCallback(
    (entry: IntersectionObserverEntry, disconnect: () => void) => {
      setIsShown(entry.isIntersecting);
      if (entry.isIntersecting) disconnect();
    },
    []
  );
  useIntersectionObserver(ref, HALF, true, onObserve);
  useRenderCount(ref);
  return (
    <>
      <Spacer height="150vh" />
      <div
        key={isShown ? "content" : "placeholder"}
        ref={ref}
        data-testid="lazy"
        style={{ height: isShown ? "300vh" : 200 }}
      >
        {isShown ? "content" : "placeholder"}
      </div>
      <Spacer height="150vh" />
    </>
  );
};

/** Its callback is written inline, and keeps the progress in a state. */
const Card = ({ id }: { id: string }) => {
  const ref = useRef<HTMLElement>(null);
  const [progress, setProgress] = useState(0);
  useTrackedSectionScroll(ref, id, ({ scrolledRatio }) =>
    setProgress(scrolledRatio)
  );
  return (
    <section ref={ref} id={id} className="tracked-section">
      {progress}
    </section>
  );
};

const CardList = () => {
  const [ids, setIds] = useState(["paris", "lyon"]);
  return (
    <ScrollytellingProvider>
      <Toolbar>
        <button data-testid="swap" onClick={() => setIds([...ids].reverse())}>
          Swap
        </button>
        <ActiveSection testId="active" />
      </Toolbar>
      {ids.map((id) => (
        <Card key={id} id={id} />
      ))}
      <Spacer height="100vh" />
    </ScrollytellingProvider>
  );
};

const Content = ({ loading }: { loading: Promise<void> | null }) => {
  if (loading) use(loading);
  return <p>{loading ? "new content" : "content"}</p>;
};

/** React hides the section while its content is loading again. */
const Chapter = () => {
  const ref = useRef<HTMLElement>(null);
  const [loading, setLoading] = useState<Promise<void> | null>(null);
  useTrackedSectionScroll(ref, "chapter");
  const reload = () =>
    setLoading(new Promise((resolve) => setTimeout(resolve, 200)));
  return (
    <>
      <Toolbar>
        <button data-testid="load" onClick={reload}>
          Load
        </button>
        <ActiveSection testId="active" />
      </Toolbar>
      <Suspense fallback={<Spacer height="150vh" />}>
        <section ref={ref} id="chapter" className="tracked-section">
          <Content loading={loading} />
        </section>
      </Suspense>
      <Spacer height="600vh" />
      <Section id="next-chapter" />
    </>
  );
};

/** Each section covers the one before it. */
const STICKY = { position: "sticky", top: 0, minHeight: "100vh" } as const;

/** Each case is a page of its own: `cases.html?case=story` */
const cases: Record<string, ReactNode> = {
  story: <Story />,
  late: (
    <ScrollytellingProvider>
      <LateSection />
    </ScrollytellingProvider>
  ),
  reveal: <RevealOnce />,
  growing: <GrowingSection />,
  inline: <InlineObserver />,
  lazy: <LazyContent />,
  cards: <CardList />,
  chapter: (
    <ScrollytellingProvider>
      <Chapter />
    </ScrollytellingProvider>
  ),
  sticky: (
    <ScrollytellingProvider>
      <Toolbar>
        <ActiveSection testId="active" />
      </Toolbar>
      <Section id="first" style={STICKY} />
      <Section id="second" style={STICKY} />
      <Section id="third" style={STICKY} />
      <Spacer height="50vh" />
    </ScrollytellingProvider>
  ),
};

const name = new URLSearchParams(window.location.search).get("case") ?? "";

createRoot(document.getElementById("root")!).render(
  <StrictMode>{cases[name]}</StrictMode>
);
