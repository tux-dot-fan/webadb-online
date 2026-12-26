import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

/**
 * Put a <canvas> into a small always-on-top floating window.
 *
 * Preferred path: Document Picture-in-Picture (Chrome / Edge / Opera). It
 * gives us a real desktop window that can be moved anywhere and resized by
 * dragging its edges or the −/+ controls, and it keeps rendering while the
 * browser tab is hidden. We mirror the scrcpy canvas with drawImage() instead
 * of moving it, so the original stage keeps receiving pointer and keyboard
 * input.
 *
 * Fallback: native video Picture-in-Picture via canvas.captureStream(), for
 * browsers that have video PiP but not Document PiP.
 */

interface CanvasPipApi {
  supported: boolean;
  active: boolean;
  error: string;
  toggle: () => Promise<void>;
}

interface DocumentPipApi {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>;
  window: Window | null;
}

const PIP_VIDEO_STYLE = {
  position: "fixed",
  left: "-9999px",
  top: "0",
  width: "1px",
  height: "1px",
  opacity: "0",
  pointerEvents: "none",
} as const;

const DOC_PIP_STYLE = `
  html, body {
    height: 100%;
    margin: 0;
    overflow: hidden;
    background: #000;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  .root {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    background: #000;
  }
  .mirror {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    background: #000;
  }
  .controls {
    position: absolute;
    top: 8px;
    right: 8px;
    display: flex;
    gap: 4px;
    padding: 4px;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.58);
    opacity: 0.78;
    transition: opacity 0.15s ease;
    backdrop-filter: blur(8px);
  }
  .root:hover .controls,
  .controls:focus-within {
    opacity: 1;
  }
  .controls button {
    display: grid;
    width: 27px;
    height: 27px;
    padding: 0;
    place-items: center;
    border: 0;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.16);
    color: #fff;
    font: 16px/1 system-ui, sans-serif;
    cursor: pointer;
  }
  .controls button:hover {
    background: rgba(255, 255, 255, 0.3);
  }
  .controls button:focus-visible {
    outline: 2px solid #fff;
    outline-offset: 2px;
  }
`;

function initialSize(canvas: HTMLCanvasElement): { width: number; height: number } {
  const aspect =
    canvas.width > 0 && canvas.height > 0 ? canvas.width / canvas.height : 0.5;
  const maxHeight = Math.max(
    240,
    Math.min(760, (window.screen?.availHeight || 900) - 100),
  );
  let height = maxHeight;
  let width = Math.round(height * aspect);
  if (width > 620) {
    width = 620;
    height = Math.round(width / aspect);
  }
  return {
    width: Math.max(220, Math.min(620, width)),
    height: Math.max(180, Math.min(900, height)),
  };
}

export function useCanvasPip(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  enabled: boolean,
  fps = 30,
): CanvasPipApi {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const docPipWinRef = useRef<Window | null>(null);
  const docPipRafRef = useRef(0);
  const [supported, setSupported] = useState(false);
  const [active, setActive] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const hasDocPip =
      typeof window !== "undefined" &&
      typeof (window as Window & { documentPictureInPicture?: DocumentPipApi })
        .documentPictureInPicture?.requestWindow === "function";
    const hasVideoPip =
      typeof document !== "undefined" &&
      document.pictureInPictureEnabled === true &&
      typeof HTMLVideoElement.prototype.requestPictureInPicture ===
        "function" &&
      typeof HTMLCanvasElement.prototype.captureStream === "function";
    setSupported(hasDocPip || hasVideoPip);
  }, []);

  const cleanupDocPip = useCallback(() => {
    const win = docPipWinRef.current;
    docPipWinRef.current = null;
    const raf = docPipRafRef.current;
    docPipRafRef.current = 0;
    if (win && !win.closed) {
      if (raf) {
        try {
          win.cancelAnimationFrame(raf);
        } catch {
          /* window is already going away */
        }
      }
      try {
        win.close();
      } catch {
        /* already closed */
      }
    }
  }, []);

  const cleanupNative = useCallback(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    videoRef.current = null;
    streamRef.current = null;
    if (video) {
      if (document.pictureInPictureElement === video) {
        void document.exitPictureInPicture().catch(() => undefined);
      }
      video.pause();
      video.srcObject = null;
      video.remove();
    }
    stream?.getTracks().forEach((track) => track.stop());
  }, []);

  const cleanup = useCallback(() => {
    cleanupDocPip();
    cleanupNative();
    setActive(false);
  }, [cleanupDocPip, cleanupNative]);

  // Stop mirroring when the stream stops or the component unmounts. Never
  // exit a PiP window that belongs to some other video on the page.
  useEffect(() => {
    if (enabled) return;
    cleanup();
  }, [enabled, cleanup]);

  useEffect(() => cleanup, [cleanup]);

  const toggle = useCallback(async () => {
    if (!enabled) return;

    if (active) {
      cleanup();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const docPip = (
      window as Window & { documentPictureInPicture?: DocumentPipApi }
    ).documentPictureInPicture;

    if (docPip?.requestWindow) {
      setError("");
      let win: Window | null = null;
      try {
        win = await docPip.requestWindow(initialSize(canvas));
        if (win.closed) return;
        docPipWinRef.current = win;

        const doc = win.document;
        const style = doc.createElement("style");
        style.textContent = DOC_PIP_STYLE;
        doc.head.appendChild(style);

        const root = doc.createElement("div");
        root.className = "root";
        const mirror = doc.createElement("canvas");
        mirror.className = "mirror";
        const controls = doc.createElement("div");
        controls.className = "controls";

        const button = (label: string, title: string) => {
          const el = doc.createElement("button");
          el.type = "button";
          el.textContent = label;
          el.title = title;
          el.setAttribute("aria-label", title);
          controls.appendChild(el);
          return el;
        };
        const shrink = button("−", "Smaller");
        const grow = button("+", "Larger");
        const close = button("×", "Close");

        root.appendChild(mirror);
        root.appendChild(controls);
        doc.body.appendChild(root);

        const aspect = () => {
          const w = canvas.width;
          const h = canvas.height;
          return w > 0 && h > 0 ? w / h : 0.5;
        };
        let width = win.innerWidth || initialSize(canvas).width;
        const resizeBy = (delta: number) => {
          if (!win || win.closed) return;
          width = Math.max(240, Math.min(760, width + delta));
          const height = Math.max(
            160,
            Math.min(1000, Math.round(width / aspect())),
          );
          win.resizeTo(width, height);
        };
        shrink.addEventListener("click", () => resizeBy(-80));
        grow.addEventListener("click", () => resizeBy(80));
        close.addEventListener("click", () => win?.close());

        const onPageHide = () => {
          if (docPipWinRef.current !== win) return;
          docPipWinRef.current = null;
          docPipRafRef.current = 0;
          setActive(false);
        };
        win.addEventListener("pagehide", onPageHide);

        const ctx = mirror.getContext("2d");
        const frameMs = 1000 / Math.max(15, Math.min(60, fps));
        let last = 0;
        const draw = (timestamp: number) => {
          if (win!.closed || docPipWinRef.current !== win) return;
          if (timestamp - last >= frameMs) {
            last = timestamp;
            if (canvas.width > 0 && canvas.height > 0) {
              if (mirror.width !== canvas.width) mirror.width = canvas.width;
              if (mirror.height !== canvas.height) mirror.height = canvas.height;
              ctx?.drawImage(canvas, 0, 0);
            }
          }
          docPipRafRef.current = win!.requestAnimationFrame(draw);
        };
        docPipRafRef.current = win.requestAnimationFrame(draw);
        setActive(true);
      } catch (e) {
        if (win && !win.closed) {
          try {
            win.close();
          } catch {
            /* ignore */
          }
        }
        docPipWinRef.current = null;
        docPipRafRef.current = 0;
        setActive(false);
        const message = e instanceof Error ? e.message : String(e);
        setError(message);
        // eslint-disable-next-line no-console
        console.warn("[scrcpy] picture-in-picture failed", e);
      }
      return;
    }

    if (!supported) {
      setError("Picture-in-picture is not available in this browser.");
      return;
    }

    // Native <video> PiP fallback (canvas.captureStream → hidden video).
    setError("");
    let video: HTMLVideoElement | null = null;
    try {
      const stream = canvas.captureStream(fps);
      video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.autoplay = true;
      Object.assign(video.style, PIP_VIDEO_STYLE);
      video.srcObject = stream;
      videoRef.current = video;
      streamRef.current = stream;
      document.body.appendChild(video);

      video.addEventListener(
        "enterpictureinpicture",
        () => setActive(true),
        { once: true },
      );
      video.addEventListener(
        "leavepictureinpicture",
        () => {
          if (videoRef.current === video) {
            cleanupNative();
            setActive(false);
          }
        },
        { once: true },
      );

      await new Promise<void>((resolve, reject) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          resolve();
        };
        const fail = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          reject(new Error("No video frame reached the picture-in-picture window."));
        };
        const timer = window.setTimeout(fail, 2000);
        if (video!.readyState >= 1) finish();
        else video!.addEventListener("loadedmetadata", finish, { once: true });
      });

      await video.play();
      await video.requestPictureInPicture();
      setActive(true);
    } catch (e) {
      cleanupNative();
      setActive(false);
      const message = e instanceof Error ? e.message : String(e);
      setError(message);
      // eslint-disable-next-line no-console
      console.warn("[scrcpy] picture-in-picture failed", e);
    }
  }, [active, canvasRef, cleanup, cleanupNative, enabled, fps, supported]);

  return { supported, active, error, toggle };
}
