import React, {
  useEffect,
  useImperativeHandle,
  useCallback,
  useRef,
  useState,
} from "react";

export interface VideoProps {
  /** Source of the mp4 video */
  src: string;

  /** Source of the webm video */
  srcWebm?: string;

  /**
   * Thumbnail URL of the video.
   * If not specified, it will use the first frame of the video as the thumbnail.
   */
  thumbnail?: string;

  className?: string;
  width: number;
  height: number;

  /** How far into the video to show, from 0 to 1 */
  ratio?: number;

  /** How far into the video to show, in seconds. When set, `ratio` is ignored. */
  time?: number;

  /** Overlay content to show when the video is loading */
  loadingOverlay?: React.ReactNode;
}

export const Video = ({
  src,
  srcWebm,
  width,
  height,
  thumbnail,
  ratio = 0,
  time,
  className,
  loadingOverlay,
}: VideoProps) => {
  const handleRef = useRef<VideoRef>(null);

  useEffect(() => {
    // update currentTime when the ratio or time prop changes
    const handle = handleRef.current;
    if (!handle) {
      return;
    }
    if (time === undefined) {
      handle.setRatio(ratio);
    } else {
      handle.setTime(time);
    }
  }, [ratio, time]);

  return (
    <VideoWithImperativeHandle
      ref={handleRef}
      width={width}
      height={height}
      src={src}
      srcWebm={srcWebm}
      className={className}
      thumbnail={thumbnail}
      loadingOverlay={loadingOverlay}
    ></VideoWithImperativeHandle>
  );
};

export interface VideoRef {
  /** Seek to a share of the whole video, from 0 to 1. */
  setRatio: (ratio: number) => void;

  /** Seek to a time, in seconds. */
  setTime: (seconds: number) => void;
}

/** A position this close to the time last sought, or to the frame showing, is not sought. */
const SEEK_TOLERANCE_S = 1 / 120;

/** A seek running longer than this no longer holds the next one back. */
const SEEK_TIMEOUT_MS = 500;

type Position = { time: number } | { ratio: number };

/** Safari needs this much of a WebM after a position to show its frame. */
const SAFARI_MARGIN_S = 0.1;

function isWebmInSafari(video: HTMLVideoElement) {
  const webm = video.querySelector<HTMLSourceElement>("[type='video/webm']");
  return video.currentSrc === webm?.src && navigator.vendor.startsWith("Apple");
}

function hasLoaded({ buffered, duration }: HTMLVideoElement, time: number) {
  const end = Math.min(time + SAFARI_MARGIN_S, duration);
  for (let i = 0; i < buffered.length; i++) {
    if (buffered.start(i) <= time && end <= buffered.end(i)) return true;
  }
  return false;
}

export const VideoWithImperativeHandle = React.memo(
  React.forwardRef<VideoRef, VideoProps>(
    (
      { src, srcWebm, width, height, thumbnail, className, loadingOverlay },
      ref
    ) => {
      const videoRef = useRef<HTMLVideoElement>(null);
      const [isLoading, setIsLoading] = useState(true);

      /** The newest position asked for. */
      const wantedRef = useRef<Position | null>(null);
      /** The time last given to the browser, or null until a source's first seek. */
      const targetRef = useRef<number | null>(null);
      /** When the running seek started, or null until a source is first found busy. */
      const seekStartedRef = useRef<number | null>(null);
      const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
      const seekRef = useRef<() => void>(() => {});

      /**
       * Seeks to the newest position asked for, one seek at a time. A seek set
       * over a running one starts it again, so on a heavy file the picture
       * would freeze until the scroll stops.
       */
      const seek = useCallback(() => {
        const video = videoRef.current;
        const wanted = wantedRef.current;
        if (!video || !wanted || Number.isNaN(video.duration)) return;

        const seconds =
          "time" in wanted ? wanted.time : wanted.ratio * video.duration;
        const next = Math.min(Math.max(seconds, 0), video.duration);
        if (!Number.isFinite(next)) return;
        // Against the time last sought, since a browser may land slightly off it.
        const current = targetRef.current ?? video.currentTime;
        if (Math.abs(current - next) <= SEEK_TOLERANCE_S) return;

        // Safari can show no picture, or an old one, when it seeks in a WebM before
        // the position or the first frame has loaded. It loads a WebM from the start
        // on, and progress and suspend run this again.
        const isSafariWebm = isWebmInSafari(video);
        const isLoading = video.networkState === video.NETWORK_LOADING;
        if (isSafariWebm && isLoading && !hasLoaded(video, next)) return;
        const hasNoFrame = video.readyState < video.HAVE_CURRENT_DATA;
        const isBusy = video.seeking || (isSafariWebm && hasNoFrame);

        // The browser may already be seeking a new source to #t=0.1; that seek
        // counts as just started.
        const now = performance.now();
        const startedAt = seekStartedRef.current ?? now;
        const running = now - startedAt;
        if (isBusy && running < SEEK_TIMEOUT_MS) {
          seekStartedRef.current = startedAt;
          // seeked normally runs this again; the timer covers a seek that never ends.
          if (retryRef.current === null) {
            retryRef.current = setTimeout(() => {
              retryRef.current = null;
              seekRef.current();
            }, SEEK_TIMEOUT_MS - running);
          }
          return;
        }

        video.currentTime = next;
        targetRef.current = next;
        seekStartedRef.current = now;
      }, []);

      useEffect(() => {
        seekRef.current = seek;
        return () => {
          if (retryRef.current !== null) clearTimeout(retryRef.current);
          retryRef.current = null;
        };
      }, [seek]);

      const handleLoadedMetadata = useCallback(() => {
        targetRef.current = null;
        seekStartedRef.current = null;
        seek();
      }, [seek]);

      // Safari only starts its own seek to #t=0.1 here, over the one from above.
      // Without a target, this seek and the next seeked compare with where the video really is.
      const handleLoadedData = useCallback(() => {
        targetRef.current = null;
        seek();
        targetRef.current = null;
      }, [seek]);

      const ask = useCallback(
        (position: Position) => {
          // Not a position: keep the one already asked for.
          const value = "time" in position ? position.time : position.ratio;
          if (!Number.isFinite(value)) return;
          wantedRef.current = position;
          seek();
        },
        [seek]
      );

      useImperativeHandle(
        ref,
        () => ({
          setRatio: (ratio) => ask({ ratio }),
          setTime: (time) => ask({ time }),
        }),
        [ask]
      );

      // Another event can come before the one about the metadata of a new source.
      const handleLoadStart = useCallback(() => {
        seekStartedRef.current = null;
        setIsLoading(true);
      }, []);

      const handleWaiting = useCallback(() => {
        setIsLoading(true);
      }, []);

      const handleLoadEnd = useCallback(() => {
        setIsLoading(false);
      }, []);

      // On a page from a server, the video can be loaded before React listens to its events.
      useEffect(() => {
        const frame = requestAnimationFrame(() => {
          const video = videoRef.current;
          if (!video) return;
          const canPlay = video.readyState >= video.HAVE_FUTURE_DATA;
          // A new video may still have no source either, but it has not tried one.
          const hasFailed =
            video.networkState === video.NETWORK_NO_SOURCE &&
            video.currentSrc !== "";
          if (canPlay || hasFailed) handleLoadEnd();
        });
        return () => cancelAnimationFrame(frame);
      }, [handleLoadEnd]);

      const handleError = useCallback(
        ({ target, currentTarget }: React.SyntheticEvent) => {
          // React also passes on the errors of the sources
          if (target === currentTarget) handleLoadEnd();
        },
        [handleLoadEnd]
      );

      // #t=0.1 shows a first frame when there is no thumbnail.
      const sourceOf = (url: string) =>
        thumbnail || url.includes("#") ? url : `${url}#t=0.1`;
      const webm = srcWebm ? sourceOf(srcWebm) : undefined;
      const mp4 = sourceOf(src);

      return (
        <div style={{ position: "relative", width: "100%", height: "100%" }}>
          <video
            // A changed <source> does not reload a video; a new element does.
            key={`${webm ?? ""} ${mp4}`}
            ref={videoRef}
            width={width}
            height={height}
            className={className}
            muted
            disablePictureInPicture
            disableRemotePlayback
            playsInline
            controls={false}
            // preload the video
            preload="auto"
            onLoadStart={handleLoadStart}
            onLoadedMetadata={handleLoadedMetadata}
            onLoadedData={handleLoadedData}
            onSeeked={seek}
            onProgress={seek}
            onSuspend={seek}
            onWaiting={handleWaiting}
            onCanPlay={handleLoadEnd}
            onError={handleError}
            poster={thumbnail}
          >
            {webm && <source src={webm} type="video/webm" />}
            {/* The last source: the browser has nothing left to load after its error. */}
            <source src={mp4} type="video/mp4" onError={handleLoadEnd} />
          </video>
          <div style={{ position: "absolute", inset: 0 }}>
            {isLoading && loadingOverlay}
          </div>
        </div>
      );
    }
  )
);
