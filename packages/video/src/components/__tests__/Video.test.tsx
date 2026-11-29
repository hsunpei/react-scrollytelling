import { createRef } from "react";
import { fireEvent, render } from "@testing-library/react";

import { Video, VideoWithImperativeHandle, type VideoRef } from "../Video";

/**
 * Stands in for the browser: jsdom keeps `currentTime` but never loads or
 * seeks. Setting `currentTime` starts a seek, as it does in a browser, and
 * `land` ends it.
 */
function fakeMedia(video: HTMLVideoElement) {
  const state = { duration: NaN, time: 0, seeking: false };
  const writes: number[] = [];

  Object.defineProperties(video, {
    duration: { configurable: true, get: () => state.duration },
    seeking: { configurable: true, get: () => state.seeking },
    currentTime: {
      configurable: true,
      get: () => state.time,
      set: (time: number) => {
        writes.push(time);
        state.time = time;
        state.seeking = true;
      },
    },
  });

  return {
    writes,
    /** The metadata has loaded; a source opens at 0.1 s, as `#t=0.1` asks. */
    load(duration: number) {
      state.duration = duration;
      state.time = 0.1;
      state.seeking = false;
      fireEvent.loadedMetadata(video);
    },
    /** The running seek lands, on the time it was given unless told otherwise. */
    land(at = state.time) {
      state.time = at;
      state.seeking = false;
      fireEvent.seeked(video);
    },
  };
}

function mountHandle() {
  const handle = createRef<VideoRef>();
  const { container } = render(
    <VideoWithImperativeHandle
      ref={handle}
      src="clip.mp4"
      width={320}
      height={180}
    />
  );
  const media = fakeMedia(container.querySelector("video")!);
  return { video: () => handle.current!, media };
}

describe("seeking through the handle", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("seeks to a time at once, without waiting for a frame", () => {
    const { video, media } = mountHandle();
    media.load(10);

    video().setTime(3);
    expect(media.writes).toEqual([3]);
  });

  it("seeks to a share of the whole video", () => {
    const { video, media } = mountHandle();
    media.load(8);

    video().setRatio(0.25);
    expect(media.writes).toEqual([2]);
  });

  it("holds positions asked for during a seek, then seeks once to the newest", () => {
    const { video, media } = mountHandle();
    media.load(10);

    video().setTime(1);
    video().setTime(2);
    video().setTime(3);
    video().setRatio(0.4);
    expect(media.writes).toEqual([1]);

    media.land();
    expect(media.writes).toEqual([1, 4]);

    media.land();
    expect(media.writes).toEqual([1, 4]);
  });

  it("keeps a position asked for before the metadata, and seeks to it once loaded", () => {
    const { video, media } = mountHandle();

    video().setRatio(0.5);
    expect(media.writes).toEqual([]);

    media.load(12);
    expect(media.writes).toEqual([6]);
  });

  it("does not seek to the frame already showing", () => {
    const { video, media } = mountHandle();
    media.load(10);

    video().setTime(0.105);
    expect(media.writes).toEqual([]);
  });

  it("does not seek again when a seek lands a hair off the time it was given", () => {
    const { video, media } = mountHandle();
    media.load(10);

    video().setTime(3);
    media.land(2.97);
    expect(media.writes).toEqual([3]);
  });

  it("keeps a position within the video", () => {
    const { video, media } = mountHandle();
    media.load(10);

    video().setTime(-2);
    media.land();
    video().setTime(12);
    expect(media.writes).toEqual([0, 10]);
  });

  it("ignores a position that is not a number", () => {
    const { video, media } = mountHandle();
    media.load(10);

    video().setTime(NaN);
    expect(media.writes).toEqual([]);
  });

  it("lets the next position through once a seek has run for half a second", () => {
    const { video, media } = mountHandle();
    media.load(10);
    const now = jest.spyOn(performance, "now").mockReturnValue(1000);

    video().setTime(1);
    now.mockReturnValue(1400);
    video().setTime(2);
    expect(media.writes).toEqual([1]);

    now.mockReturnValue(1600);
    video().setTime(3);
    expect(media.writes).toEqual([1, 3]);
  });

  it("seeks again when a new source loads", () => {
    const { video, media } = mountHandle();
    media.load(10);
    video().setTime(3);
    media.land();

    media.load(12);
    expect(media.writes).toEqual([3, 3]);
  });
});

describe("seeking through props", () => {
  type Position = { ratio?: number; time?: number };

  function mountVideo(position: Position) {
    const view = render(
      <Video src="clip.mp4" width={320} height={180} {...position} />
    );
    const media = fakeMedia(view.container.querySelector("video")!);
    const move = (next: Position) =>
      view.rerender(
        <Video src="clip.mp4" width={320} height={180} {...next} />
      );
    return { media, move };
  }

  it("follows the ratio prop", () => {
    const { media, move } = mountVideo({ ratio: 0.5 });

    media.load(10);
    expect(media.writes).toEqual([5]);

    media.land();
    move({ ratio: 0.75 });
    expect(media.writes).toEqual([5, 7.5]);
  });

  it("follows the time prop over the ratio prop", () => {
    const { media, move } = mountVideo({ ratio: 0.5, time: 2 });

    media.load(10);
    expect(media.writes).toEqual([2]);

    media.land();
    move({ ratio: 0.9, time: 4 });
    expect(media.writes).toEqual([2, 4]);
  });
});
