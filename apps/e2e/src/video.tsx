import { StrictMode, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Video,
  VideoWithImperativeHandle,
  type VideoProps,
  type VideoRef,
} from "@react-scrollytelling/video";

/** A 2 s test pattern, WebM because Playwright's Chromium has no H.264. */
const CLIP = "/scrub.webm";

/** The same clip, which takes two seconds to load. */
const SLOW_CLIP = "/slow.webm";

/** About a second of a scroll's positions. */
const STEPS = 60;

const timeAt = (step: number) => 0.3 + (1.2 * step) / STEPS;

function HandleVideo() {
  const handle = useRef<VideoRef>(null);

  // All at once, as a burst of scroll events asks for them.
  const askRatios = () => {
    for (let step = 1; step <= STEPS; step++) {
      handle.current?.setRatio(0.2 + (0.6 * step) / STEPS);
    }
  };
  const askTimes = () => {
    for (let step = 1; step <= STEPS; step++) {
      handle.current?.setTime(timeAt(step));
    }
  };

  // One a frame, as a scrub asks for them.
  const sweepTimes = () => {
    let step = 0;
    const next = () => {
      step += 1;
      handle.current?.setTime(timeAt(step));
      if (step < STEPS) requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
  };

  return (
    <section data-testid="handle">
      <h2>Through the handle</h2>
      <div style={{ width: 320, height: 180 }}>
        {/* Both point at the WebM; its source is listed first. */}
        <VideoWithImperativeHandle
          ref={handle}
          src={CLIP}
          srcWebm={CLIP}
          width={320}
          height={180}
        />
      </div>
      <p style={{ display: "flex", gap: "0.5rem" }}>
        <button type="button" data-testid="ask-ratios" onClick={askRatios}>
          60 ratios at once
        </button>
        <button type="button" data-testid="ask-times" onClick={askTimes}>
          60 times at once
        </button>
        <button type="button" data-testid="sweep-times" onClick={sweepTimes}>
          60 times, one a frame
        </button>
      </p>
    </section>
  );
}

function PropsVideo() {
  // Mounted on a press, so it loads after the page is older than the seek timeout.
  const [shown, setShown] = useState(false);
  const [position, setPosition] = useState<Pick<VideoProps, "ratio" | "time">>({
    time: 1.2,
  });

  return (
    <section data-testid="props">
      <h2>Through props</h2>
      <div style={{ width: 320, height: 180 }}>
        {shown && (
          <Video
            src={CLIP}
            srcWebm={CLIP}
            width={320}
            height={180}
            loadingOverlay={<span>Loading</span>}
            {...position}
          />
        )}
      </div>
      <p style={{ display: "flex", gap: "0.5rem" }}>
        <button
          type="button"
          data-testid="show-props"
          onClick={() => setShown(true)}
        >
          Show, at 1.2 s
        </button>
        <button
          type="button"
          data-testid="props-time"
          onClick={() => setPosition({ time: 0.6 })}
        >
          time 0.6
        </button>
        <button
          type="button"
          data-testid="props-ratio"
          onClick={() => setPosition({ ratio: 0.75 })}
        >
          ratio 0.75
        </button>
        <button
          type="button"
          data-testid="props-both"
          onClick={() => setPosition({ ratio: 0.25, time: 0.9 })}
        >
          ratio 0.25, time 0.9
        </button>
      </p>
    </section>
  );
}

function SlowVideo() {
  const [shown, setShown] = useState(false);
  return (
    <section data-testid="slow">
      <h2>Over a slow connection</h2>
      <div style={{ width: 320, height: 180 }}>
        {shown && (
          <Video
            src={SLOW_CLIP}
            srcWebm={SLOW_CLIP}
            width={320}
            height={180}
            time={1.2}
          />
        )}
      </div>
      <button
        type="button"
        data-testid="show-slow"
        onClick={() => setShown(true)}
      >
        Show, at 1.2 s
      </button>
    </section>
  );
}

function MissingVideo() {
  return (
    <section data-testid="missing">
      <h2>A file that is not there</h2>
      <div style={{ position: "relative", width: 320, height: 180 }}>
        <Video
          src="/missing.mp4"
          srcWebm="/missing.webm"
          width={320}
          height={180}
          loadingOverlay={<span>Loading</span>}
        />
      </div>
    </section>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <main
      style={{ maxWidth: 640, margin: "2rem auto", fontFamily: "system-ui" }}
    >
      <h1>Video</h1>
      <HandleVideo />
      <PropsVideo />
      <SlowVideo />
      <MissingVideo />
    </main>
  </StrictMode>
);
