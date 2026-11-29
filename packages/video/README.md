# @react-scrollytelling/video

Scroll-driven video playback.

## Installation

```bash
npm install @react-scrollytelling/video
```

The examples below read the scroll with `@react-scrollytelling/core`, so install it too to follow them.

## Usage

You could use the `<Video>` component to create a video that plays based on the scroll progress:

```tsx
import { useRef } from "react";
import { Video } from "@react-scrollytelling/video";
import { useSectionScrollState } from "@react-scrollytelling/core";

export const ScrollVideo = ({ src }: { src: string }) => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const { scrolledRatio } = useSectionScrollState(sectionRef);

  return (
    <section ref={sectionRef}>
      <Video src={src} width={1440} height={810} ratio={scrolledRatio} />
    </section>
  );
};
```

## Props

- `src`: Source of the mp4 video.
- `srcWebm`: Source of the webm video. Optional.
- `width`, `height`: The size of the video.
- `ratio`: The scroll progress, from `0` to `1`. Default value: `0`.
- `time`: How far into the video to show, in seconds. When set, `ratio` is ignored. Optional.
- `thumbnail`: Thumbnail URL of the video. If not specified, it will use the first frame of the video as the thumbnail.
- `className`: The class name of the video.
- `loadingOverlay`: Overlay content to show when the video is loading.

## Seeking without re-rendering

`<Video>` re-renders whenever `ratio` or `time` changes. To seek from a scroll callback or a frame loop instead, give `VideoWithImperativeHandle` a ref and call it:

- `setRatio(ratio)`: seek to a share of the whole video, from `0` to `1`.
- `setTime(seconds)`: seek to a time.

The handle seeks as soon as it is called. The scroll hooks in `@react-scrollytelling/core` call back at most once a frame; if you call it from raw `scroll` events, throttle them to one a frame with `useRafThrottle` from `@react-scrollytelling/core`.

```tsx
import { useCallback, useRef } from "react";
import {
  type SectionScrollInfo,
  useSectionScroll,
} from "@react-scrollytelling/core";
import {
  type VideoRef,
  VideoWithImperativeHandle,
} from "@react-scrollytelling/video";

export const ScrollVideo = ({ src }: { src: string }) => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<VideoRef>(null);

  // Seconds 2 to 6 over the first half of the section, then it holds.
  const onScroll = useCallback(({ scrolledRatio }: SectionScrollInfo) => {
    videoRef.current?.setTime(2 + 4 * Math.min(scrolledRatio * 2, 1));
  }, []);
  useSectionScroll(sectionRef, onScroll);

  return (
    <section ref={sectionRef}>
      <VideoWithImperativeHandle
        ref={videoRef}
        src={src}
        width={1440}
        height={810}
      />
    </section>
  );
};
```

## One seek at a time

The video seeks to the newest position asked for, one seek at a time: a position asked for while a seek is running waits for it to finish. A seek set over a running one would start it again, so a large video would show nothing until the scroll stops. A position asked for before the video has loaded is kept until it has.

See [One seek at a time](https://hsunpei.github.io/react-scrollytelling/video_playback#one-seek-at-a-time) in the documentation for what it changes.

## Smooth playback

If the playback is not smooth, try to re-create the video with a smaller keyframe interval.
See [Smooth playback](https://hsunpei.github.io/react-scrollytelling/video_playback#smooth-playback) in the documentation for an example.

Documentation: [Video Playback](https://hsunpei.github.io/react-scrollytelling/video_playback)
