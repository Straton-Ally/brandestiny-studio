import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type VideoHTMLAttributes } from "react";

type LazyVideoProps = Omit<VideoHTMLAttributes<HTMLVideoElement>, "src" | "poster" | "preload" | "autoPlay"> & {
  src: string;
  poster?: string;
  /** Extra gate, e.g. only load once a drawer/overlay is open. */
  enabled?: boolean;
  /** How far outside the viewport to start loading. */
  rootMargin?: string;
};

/**
 * Muted, looping background-style video that does not download anything
 * (video or poster) until it is close to the viewport, and pauses while
 * off-screen. Prevents offscreen/hidden clips from inflating page payload.
 */
const LazyVideo = forwardRef<HTMLVideoElement, LazyVideoProps>(
  ({ src, poster, enabled = true, rootMargin = "200px", ...rest }, forwardedRef) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [isNear, setIsNear] = useState(false);
    const [isVisible, setIsVisible] = useState(false);

    useImperativeHandle(forwardedRef, () => videoRef.current as HTMLVideoElement);

    useEffect(() => {
      const node = videoRef.current;
      if (!node) return;

      if (typeof IntersectionObserver === "undefined") {
        setIsNear(true);
        setIsVisible(true);
        return;
      }

      const nearObserver = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) {
            setIsNear(true);
            nearObserver.disconnect();
          }
        },
        { rootMargin },
      );
      const visibleObserver = new IntersectionObserver(([entry]) => {
        setIsVisible(Boolean(entry?.isIntersecting));
      });

      nearObserver.observe(node);
      visibleObserver.observe(node);

      return () => {
        nearObserver.disconnect();
        visibleObserver.disconnect();
      };
    }, [rootMargin]);

    const active = enabled && isNear;

    useEffect(() => {
      const node = videoRef.current;
      if (!node || !active) return;

      if (isVisible) {
        node.play?.()?.catch(() => {
          // Autoplay can be refused (e.g. data saver); the poster stays visible.
        });
      } else {
        node.pause?.();
      }
    }, [active, isVisible]);

    return (
      <video
        ref={videoRef}
        src={active ? src : undefined}
        poster={active ? poster : undefined}
        preload={active ? "auto" : "none"}
        muted
        loop
        playsInline
        {...rest}
      />
    );
  },
);

LazyVideo.displayName = "LazyVideo";

export default LazyVideo;
