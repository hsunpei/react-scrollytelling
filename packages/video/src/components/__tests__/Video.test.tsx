import { createRef } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";

import {
  Video,
  VideoWithImperativeHandle,
  type VideoProps,
  type VideoRef,
} from "../Video";

// jsdom never seeks: here a write to currentTime starts a seek, and finishSeek() ends it.
function fakeMedia(video: HTMLVideoElement) {
  const state = {
    duration: NaN,
    time: 0,
    seeking: false,
    readyState: 0,
    loadedTo: 0,
  };
  const writes: number[] = [];

  Object.defineProperties(video, {
    duration: { configurable: true, get: () => state.duration },
    seeking: { configurable: true, get: () => state.seeking },
    readyState: { configurable: true, get: () => state.readyState },
    buffered: {
      configurable: true,
      get: () => ({ length: 1, start: () => 0, end: () => state.loadedTo }),
    },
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
    /**
     * The metadata has loaded at 0.1 s, as #t=0.1 asks, maybe while the browser still seeks there.
     * An event about the progress can come just before the one about the metadata.
     */
    load(duration: number, { seeking = false, isProgressFirst = false } = {}) {
      state.duration = duration;
      state.time = 0.1;
      state.seeking = seeking;
      state.readyState = HTMLMediaElement.HAVE_METADATA;
      if (isProgressFirst) fireEvent.progress(video);
      fireEvent.loadedMetadata(video);
    },
    /** The first frame has loaded. Safari only now starts its seek to #t=0.1, over a running one. */
    loadFirstFrame({ seeksItself = false } = {}) {
      if (seeksItself) {
        state.time = 0.1;
        state.seeking = true;
      }
      state.readyState = HTMLMediaElement.HAVE_CURRENT_DATA;
      fireEvent.loadedData(video);
    },
    /** The video has loaded up to this time. */
    loadMore(loadedTo: number) {
      state.loadedTo = loadedTo;
      fireEvent.progress(video);
    },
    /** The running seek ends, on the time it was given unless told otherwise. */
    finishSeek(at = state.time) {
      state.time = at;
      state.seeking = false;
      fireEvent.seeked(video);
    },
  };
}

function mountHandle() {
  const ref = createRef<VideoRef>();
  const { container } = render(
    <VideoWithImperativeHandle
      ref={ref}
      src="clip.mp4"
      width={320}
      height={180}
    />
  );
  const media = fakeMedia(container.querySelector("video")!);
  return { handle: () => ref.current!, media };
}

describe("seeking through the handle", () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("seeks to a time at once, without waiting for a frame", () => {
    const { handle, media } = mountHandle();
    media.load(10);

    handle().setTime(3);
    expect(media.writes).toEqual([3]);
  });

  it("seeks to a share of the whole video", () => {
    const { handle, media } = mountHandle();
    media.load(8);

    handle().setRatio(0.25);
    expect(media.writes).toEqual([2]);
  });

  it("holds positions asked for during a seek, then seeks once to the newest", () => {
    const { handle, media } = mountHandle();
    media.load(10);

    handle().setTime(1);
    handle().setTime(2);
    handle().setTime(3);
    handle().setRatio(0.4);
    expect(media.writes).toEqual([1]);

    media.finishSeek();
    expect(media.writes).toEqual([1, 4]);

    media.finishSeek();
    expect(media.writes).toEqual([1, 4]);
  });

  it("keeps a position asked for before the metadata, and seeks to it once loaded", () => {
    const { handle, media } = mountHandle();

    handle().setRatio(0.5);
    expect(media.writes).toEqual([]);

    media.load(12);
    expect(media.writes).toEqual([6]);
  });

  it.each([
    ["the metadata", false],
    ["the progress", true],
  ])(
    "waits for the browser's own first seek of a source when it hears of %s first",
    (_, isProgressFirst) => {
      const { handle, media } = mountHandle();
      // Older than SEEK_TIMEOUT_MS, so that seek would count as stuck if its start were unknown.
      jest.spyOn(performance, "now").mockReturnValue(5000);
      handle().setTime(1.2);

      media.load(10, { seeking: true, isProgressFirst });
      expect(media.writes).toEqual([]);

      media.finishSeek();
      expect(media.writes).toEqual([1.2]);
    }
  );

  it("seeks again when Safari's own first seek replaces its seek", () => {
    const { handle, media } = mountHandle();
    handle().setTime(1.2);
    media.load(10);
    expect(media.writes).toEqual([1.2]);

    media.loadFirstFrame({ seeksItself: true });
    media.finishSeek();
    expect(media.writes).toEqual([1.2, 1.2]);

    media.finishSeek();
    expect(media.writes).toEqual([1.2, 1.2]);
  });

  it("does not seek again when the first frame loads during its seek", () => {
    const { handle, media } = mountHandle();
    handle().setTime(1.2);
    media.load(10);

    media.loadFirstFrame();
    media.finishSeek();
    expect(media.writes).toEqual([1.2]);
  });

  it("does not seek to the frame already showing", () => {
    const { handle, media } = mountHandle();
    media.load(10);

    handle().setTime(0.105);
    expect(media.writes).toEqual([]);
  });

  it("does not seek again when a seek lands slightly off the time it was given", () => {
    const { handle, media } = mountHandle();
    media.load(10);

    handle().setTime(3);
    media.finishSeek(2.97);
    handle().setTime(3);
    expect(media.writes).toEqual([3]);
  });

  it("clamps a position to the video", () => {
    const { handle, media } = mountHandle();
    media.load(10);

    handle().setTime(-2);
    media.finishSeek();
    handle().setTime(12);
    expect(media.writes).toEqual([0, 10]);
  });

  it("ignores a position that is not a finite number, and keeps the one held", () => {
    const { handle, media } = mountHandle();
    media.load(10);

    handle().setTime(NaN);
    handle().setTime(Infinity);
    expect(media.writes).toEqual([]);

    handle().setTime(1);
    handle().setTime(5);
    handle().setRatio(NaN);
    media.finishSeek();
    expect(media.writes).toEqual([1, 5]);
  });

  it("seeks a stream with no length by time, not by ratio", () => {
    const { handle, media } = mountHandle();
    media.load(Infinity);

    handle().setRatio(0.5);
    expect(media.writes).toEqual([]);

    handle().setTime(3);
    expect(media.writes).toEqual([3]);
  });

  it("tries a held position again if the running seek never ends", () => {
    jest.useFakeTimers({ doNotFake: ["performance"] });
    const { handle, media } = mountHandle();
    media.load(10);
    const now = jest.spyOn(performance, "now").mockReturnValue(1000);

    handle().setTime(1);
    now.mockReturnValue(1100);
    handle().setTime(2);
    expect(media.writes).toEqual([1]);

    now.mockReturnValue(1500);
    jest.advanceTimersByTime(400);
    expect(media.writes).toEqual([1, 2]);
  });

  it("lets the next position through once a seek has run for half a second", () => {
    const { handle, media } = mountHandle();
    media.load(10);
    const now = jest.spyOn(performance, "now").mockReturnValue(1000);

    handle().setTime(1);
    now.mockReturnValue(1400);
    handle().setTime(2);
    expect(media.writes).toEqual([1]);

    now.mockReturnValue(1600);
    handle().setTime(3);
    expect(media.writes).toEqual([1, 3]);
  });

  it("seeks again when the video loads its metadata again", () => {
    const { handle, media } = mountHandle();
    media.load(10);
    handle().setTime(3);
    media.finishSeek();

    media.load(12);
    expect(media.writes).toEqual([3, 3]);
  });

  it("loads a new source in a new element, and seeks it to the position", () => {
    const ref = createRef<VideoRef>();
    const view = render(
      <VideoWithImperativeHandle
        ref={ref}
        src="a.mp4"
        width={320}
        height={180}
      />
    );
    const before = view.container.querySelector("video")!;
    const first = fakeMedia(before);
    first.load(10);
    ref.current!.setTime(3);
    first.finishSeek();

    view.rerender(
      <VideoWithImperativeHandle
        ref={ref}
        src="b.mp4"
        width={320}
        height={180}
      />
    );
    const after = view.container.querySelector("video")!;
    expect(after).not.toBe(before);
    expect(after.querySelector("source")!.getAttribute("src")).toBe(
      "b.mp4#t=0.1"
    );

    const second = fakeMedia(after);
    second.load(12);
    expect(first.writes).toEqual([3]);
    expect(second.writes).toEqual([3]);
  });

  it("also waits for the browser's own first seek of the next source", () => {
    const now = jest.spyOn(performance, "now").mockReturnValue(1000);
    const ref = createRef<VideoRef>();
    const videoOf = (src: string) => (
      <VideoWithImperativeHandle ref={ref} src={src} width={320} height={180} />
    );
    const view = render(videoOf("a.mp4"));
    const first = fakeMedia(view.container.querySelector("video")!);
    first.load(10);
    ref.current!.setTime(3);
    first.finishSeek();

    now.mockReturnValue(5000);
    view.rerender(videoOf("b.mp4"));
    const video = view.container.querySelector("video")!;
    const second = fakeMedia(video);
    ref.current!.setTime(4);
    fireEvent.loadStart(video);
    second.load(12, { seeking: true, isProgressFirst: true });
    expect(second.writes).toEqual([]);

    second.finishSeek();
    expect(second.writes).toEqual([4]);
  });

  it("keeps a fragment the URL already has", () => {
    const { container } = render(
      <VideoWithImperativeHandle src="clip.mp4#t=2" width={320} height={180} />
    );
    expect(container.querySelector("source")!.getAttribute("src")).toBe(
      "clip.mp4#t=2"
    );
  });
});

describe("seeking to a time that has not loaded yet", () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  function mountLoading({ vendor = "Apple Computer, Inc.", type = "webm" }) {
    jest.spyOn(navigator, "vendor", "get").mockReturnValue(vendor);
    const ref = createRef<VideoRef>();
    const { container } = render(
      <VideoWithImperativeHandle
        ref={ref}
        src="clip.mp4"
        srcWebm="clip.webm"
        width={320}
        height={180}
      />
    );
    const video = container.querySelector("video")!;
    const { src } = container.querySelector<HTMLSourceElement>(
      `[type="video/${type}"]`
    )!;
    jest.spyOn(video, "currentSrc", "get").mockReturnValue(src);
    const networkState = jest
      .spyOn(video, "networkState", "get")
      .mockReturnValue(HTMLMediaElement.NETWORK_LOADING);

    const media = fakeMedia(video);
    ref.current!.setTime(6);
    media.load(10);
    return {
      media,
      stopLoading: () => {
        networkState.mockReturnValue(HTMLMediaElement.NETWORK_IDLE);
        fireEvent.suspend(video);
      },
    };
  }

  it("waits for a WebM in Safari until that time has loaded", () => {
    const { media } = mountLoading({});
    media.loadFirstFrame();
    media.loadMore(6);
    expect(media.writes).toEqual([]);

    media.loadMore(6.2);
    expect(media.writes).toEqual([6]);
  });

  it("waits for the first frame of a WebM in Safari, also when the rest is there", () => {
    const { media, stopLoading } = mountLoading({});
    media.loadMore(10);
    stopLoading();
    expect(media.writes).toEqual([]);

    media.loadFirstFrame();
    expect(media.writes).toEqual([6]);
  });

  it("waits half a second at most when Safari does not load the first frame", () => {
    jest.useFakeTimers({ doNotFake: ["performance"] });
    const now = jest.spyOn(performance, "now").mockReturnValue(1000);
    const { media } = mountLoading({});
    media.loadMore(10);
    expect(media.writes).toEqual([]);

    now.mockReturnValue(1500);
    jest.advanceTimersByTime(500);
    expect(media.writes).toEqual([6]);
  });

  it("does not wait any longer when Safari stops loading before that time", () => {
    const { media, stopLoading } = mountLoading({});
    media.loadFirstFrame();
    expect(media.writes).toEqual([]);

    stopLoading();
    expect(media.writes).toEqual([6]);
  });

  it.each([
    ["an MP4 in Safari", { type: "mp4" }],
    ["a WebM in another browser", { vendor: "Google Inc." }],
  ])("does not wait for %s, which loads from there on", (_, options) => {
    const { media } = mountLoading(options);
    expect(media.writes).toEqual([6]);
  });
});

describe("seeking through props", () => {
  type TimeProps = Pick<VideoProps, "ratio" | "time">;

  function mountVideo(position: TimeProps) {
    const view = render(
      <Video src="clip.mp4" width={320} height={180} {...position} />
    );
    const media = fakeMedia(view.container.querySelector("video")!);
    const move = (next: TimeProps) =>
      view.rerender(
        <Video src="clip.mp4" width={320} height={180} {...next} />
      );
    return { media, move };
  }

  it("follows the ratio prop", () => {
    const { media, move } = mountVideo({ ratio: 0.5 });

    media.load(10);
    expect(media.writes).toEqual([5]);

    media.finishSeek();
    move({ ratio: 0.75 });
    expect(media.writes).toEqual([5, 7.5]);
  });

  it("follows the time prop over the ratio prop", () => {
    const { media, move } = mountVideo({ ratio: 0.5, time: 2 });

    media.load(10);
    expect(media.writes).toEqual([2]);

    media.finishSeek();
    move({ ratio: 0.9, time: 4 });
    expect(media.writes).toEqual([2, 4]);

    media.finishSeek();
    move({ ratio: 0.5 });
    expect(media.writes).toEqual([2, 4, 5]);
  });
});

describe("the loading overlay", () => {
  function mountOverlay() {
    const { container } = render(
      <Video
        src="clip.mp4"
        srcWebm="clip.webm"
        width={320}
        height={180}
        loadingOverlay={<span>Loading</span>}
      />
    );
    return {
      video: container.querySelector("video")!,
      sources: Array.from(container.querySelectorAll("source")),
    };
  }

  const overlay = () => screen.queryByText("Loading");

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("is hidden once the video can play", () => {
    const { video } = mountOverlay();
    expect(overlay()).not.toBeNull();

    fireEvent.canPlay(video);
    expect(overlay()).toBeNull();
  });

  it("is hidden once none of the sources could be loaded", () => {
    const { sources } = mountOverlay();
    const [webm, mp4] = sources;

    // the browser tries the next source
    fireEvent.error(webm!);
    expect(overlay()).not.toBeNull();

    fireEvent.error(mp4!);
    expect(overlay()).toBeNull();
  });

  type MediaState = Partial<
    Pick<HTMLMediaElement, "readyState" | "networkState" | "currentSrc">
  >;
  const { HAVE_FUTURE_DATA, NETWORK_NO_SOURCE } = HTMLMediaElement;

  function mountOverlayWith(state: MediaState) {
    jest.useFakeTimers();
    for (const [property, value] of Object.entries(state)) {
      jest
        .spyOn(HTMLMediaElement.prototype, property as keyof MediaState, "get")
        .mockReturnValue(value);
    }
    mountOverlay();
    act(() => void jest.runAllTimers());
  }

  it.each<[string, MediaState]>([
    ["has loaded", { readyState: HAVE_FUTURE_DATA }],
    ["has failed", { networkState: NETWORK_NO_SOURCE, currentSrc: "clip.mp4" }],
  ])("is hidden when the video %s before React", (_, state) => {
    mountOverlayWith(state);
    expect(overlay()).toBeNull();
  });

  it.each<[string, MediaState]>([
    ["loads", {}],
    // In Chromium a new video starts in the same state as one that has failed.
    ["looks for its source", { networkState: NETWORK_NO_SOURCE }],
  ])("is shown while the video %s", (_, state) => {
    mountOverlayWith(state);
    expect(overlay()).not.toBeNull();
  });

  it("is hidden when the video breaks off", () => {
    const { video } = mountOverlay();

    fireEvent.error(video);
    expect(overlay()).toBeNull();
  });
});
