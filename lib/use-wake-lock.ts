import { useEffect, useRef } from "react";

/**
 * Keep the local screen awake while a stream is running.
 *
 * The Screen Wake Lock API only holds a lock while the page is visible; the
 * browser silently drops it when the tab is hidden. We therefore keep one
 * sentinel alive and re-request it whenever the page becomes visible again.
 * Denied / unsupported requests are ignored — streaming must keep working
 * on browsers without the API.
 */

interface WakeLockSentinelLike extends EventTarget {
  readonly released: boolean;
  release(): Promise<void>;
}

interface WakeLockNavigator {
  wakeLock?: {
    request(type: "screen"): Promise<WakeLockSentinelLike>;
  };
}

export function useWakeLock(active: boolean): void {
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    if (!active || typeof document === "undefined" || typeof navigator === "undefined") {
      return;
    }

    const wakeLock = (navigator as Navigator & WakeLockNavigator).wakeLock;
    if (!wakeLock?.request) return;

    let disposed = false;

    const acquire = async () => {
      if (disposed || document.visibilityState !== "visible") return;
      if (sentinelRef.current && !sentinelRef.current.released) return;

      try {
        const sentinel = await wakeLock.request("screen");
        // The page may have been hidden or the stream stopped while the
        // request was in flight. Don't leave an orphaned lock behind.
        if (disposed || document.visibilityState !== "visible") {
          await sentinel.release().catch(() => undefined);
          return;
        }
        sentinelRef.current = sentinel;
        sentinel.addEventListener("release", () => {
          if (sentinelRef.current === sentinel) sentinelRef.current = null;
        });
      } catch {
        // NotAllowedError, NotSupportedError, or a low-battery rejection.
        // Staying awake is a convenience, not a requirement for mirroring.
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void acquire();
    };

    void acquire();
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      const current = sentinelRef.current;
      sentinelRef.current = null;
      if (current && !current.released) {
        void current.release().catch(() => undefined);
      }
    };
  }, [active]);
}
