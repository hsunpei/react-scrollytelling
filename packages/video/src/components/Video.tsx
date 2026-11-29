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
  const videoRef = useRef<VideoRef>(null);

  useEffect(() => {
    // update currentTime when the ratio or time prop changes
    const video = videoRef.current;
    if (!video) {
      return;
    }
    if (time === undefined) {
      video.setRatio(ratio);
    } else {
      video.setTime(time);
    }
  }, [ratio, time]);

  return (
    <VideoWithImperativeHandle
      ref={videoRef}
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

/** Closer than this, the frame showing is the one asked for. */
const SAME_FRAME = 1 / 120;

/** A seek running longer than this no longer holds the next one back. */
const STUCK_MS = 500;

type Position = { time: number } | { ratio: number };

export const VideoWithImperativeHandle = React.memo(
  React.forwardRef<VideoRef, VideoProps>(
    (
      { src, srcWebm, width, height, thumbnail, className, loadingOverlay },
      ref
    ) => {
      const videoRef = useRef<HTMLVideoElement>(null);
      const [isLoading, setIsLoading] = useState(true);

      /** The newest position asked for, and the last one dealt with. */
      const wantedRef = useRef<Position | null>(null);
      const soughtRef = useRef<Position | null>(null);
      const seekStartedRef = useRef(0);

      /**
       * Seeks to the newest position asked for, one seek at a time. A seek set
       * over a running one starts it again, so on a heavy file the picture
       * would freeze until the scroll stops.
       */
      const seek = useCallback(() => {
        const video = videoRef.current;
        const wanted = wantedRef.current;
        if (!video || !wanted || Number.isNaN(video.duration)) return;
        if (
          video.seeking &&
          performance.now() - seekStartedRef.current < STUCK_MS
        ) {
          return;
        }

        const seconds =
          "time" in wanted ? wanted.time : wanted.ratio * video.duration;
        const next = Math.min(Math.max(seconds, 0), video.duration);
        soughtRef.current = wanted;
        if (!Number.isFinite(next)) return;
        if (Math.abs(video.currentTime - next) <= SAME_FRAME) return;

        seekStartedRef.current = performance.now();
        video.currentTime = next;
      }, []);

      // Only a position asked for since: a browser may land a hair off the
      // time it was given, and that must not start another seek.
      const handleSeeked = useCallback(() => {
        if (wantedRef.current !== soughtRef.current) seek();
      }, [seek]);

      useImperativeHandle(
        ref,
        () => ({
          setRatio: (ratio) => {
            wantedRef.current = { ratio };
            seek();
          },
          setTime: (time) => {
            wantedRef.current = { time };
            seek();
          },
        }),
        [seek]
      );

      const handleWaiting = useCallback(() => {
        setIsLoading(true);
      }, []);

      const handleCanPlay = useCallback(() => {
        setIsLoading(false);
      }, []);

      return (
        <div style={{ position: "relative", width: "100%", height: "100%" }}>
          <video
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
            onLoadedMetadata={seek}
            onSeeked={handleSeeked}
            onWaiting={handleWaiting}
            onCanPlay={handleCanPlay}
            poster={thumbnail}
          >
            {srcWebm && (
              <source
                src={thumbnail ? srcWebm : `${srcWebm}#t=0.1`}
                type="video/webm"
              />
            )}
            <source src={thumbnail ? src : `${src}#t=0.1`} type="video/mp4" />
          </video>
          <div style={{ position: "absolute", inset: 0 }}>
            {isLoading && loadingOverlay}
          </div>
        </div>
      );
    }
  )
);
