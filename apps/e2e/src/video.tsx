import { StrictMode, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  VideoWithImperativeHandle,
  type VideoRef,
} from "@react-scrollytelling/video";

/** A 2 s test pattern, WebM because Playwright's Chromium has no H.264. */
const CLIP = "/scrub.webm";

/** About a second of a scroll's positions. */
const STEPS = 60;

function VideoPage() {
  const video = useRef<VideoRef>(null);

  // All at once, as a burst of scroll events asks for them.
  const askRatios = () => {
    for (let i = 1; i <= STEPS; i++) {
      video.current?.setRatio(0.2 + (0.6 * i) / STEPS);
    }
  };
  const askTimes = () => {
    for (let i = 1; i <= STEPS; i++) {
      video.current?.setTime(0.3 + (1.2 * i) / STEPS);
    }
  };

  // One a frame, as a scrub asks for them.
  const sweepTimes = () => {
    let frame = 0;
    const step = () => {
      frame += 1;
      video.current?.setTime(0.3 + (1.2 * frame) / STEPS);
      if (frame < STEPS) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  return (
    <main
      style={{ maxWidth: 640, margin: "2rem auto", fontFamily: "system-ui" }}
    >
      <h1>Video</h1>
      <div style={{ width: 320, height: 180 }}>
        {/* Both point at the WebM; its source is listed first. */}
        <VideoWithImperativeHandle
          ref={video}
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
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <VideoPage />
  </StrictMode>
);
