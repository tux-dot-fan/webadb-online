// ── Scrcpy pipeline ──────────────────────────────────────────────────────────
//
// Boots the official scrcpy-server on the device, connects the video stream to
// a WebCodecs decoder, and exposes the control channel to the panel.
//
// This is the browser-side half of scrcpy only — the device-side server is the
// unmodified Genymobile/scrcpy-v4.1 binary served from public/scrcpy/.
//
// Lifecycle:
//   1. fetch server binary (cached by the browser)
//   2. push to /data/local/tmp/scrcpy-server.jar through adb sync
//   3. AdbScrcpyClient.start(): reverse/forward tunnel + app_process
//   4. pipe parsed H.264 packets into WebCodecsVideoDecoder → canvas
//   5. keep reading server stdout and device clipboard messages
//
// Every stream must be consumed. The scrcpy server blocks its whole socket if
// nobody drains stdout or the clipboard stream, so the readers below run until
// the server exits (or stop() cancels them).

import {
  AdbScrcpyClient,
  AdbScrcpyExitedError,
  AdbScrcpyOptionsLatest,
  type AdbScrcpyAudioStreamMetadata,
} from "@yume-chan/adb-scrcpy";
import {
  ScrcpyVideoCodecId,
  type ScrcpyAudioStreamPacket,
  type ScrcpyControlMessageWriter,
  type ScrcpyVideoCodecId as ScrcpyVideoCodec,
} from "@yume-chan/scrcpy";
import { ScrcpyAudioPlayer } from "./audio";
import {
  BitmapVideoFrameRenderer,
  WebCodecsVideoDecoder,
} from "@yume-chan/scrcpy-decoder-webcodecs";
import type { AdbSession } from "@/lib/adb-client";

/** Self-hosted official server binary. Keep in sync with public/scrcpy/. */
export const SCRCPY_SERVER_URL = "/scrcpy/scrcpy-server-v4.1";
export const SCRCPY_SERVER_VERSION = "4.1";
/** Standard path the server is pushed to. Matches DefaultServerPath. */
export const SCRCPY_SERVER_PATH = "/data/local/tmp/scrcpy-server.jar";

export type ScrcpyProgressKind =
  | "fetching-server"
  | "pushing-server"
  | "starting-server"
  | "video-config"
  | "first-frame"
  | "playing";

export interface ScrcpyStartOptions {
  canvas: HTMLCanvasElement;
  /** Stream device audio (48 kHz stereo Opus). Defaults to true. */
  audio?: boolean;
  audioMuted?: boolean;
  /** Browser-side playback volume, 0..1. */
  audioVolume?: number;
  /** Scheduling lead for audio, seconds. Lower = tighter A/V sync. */
  audioLeadSeconds?: number;
  /** Audio bitrate sent by the device, bits per second. */
  audioBitRate?: number;
  /**
   * Realtime profile: keyframe every second, prefer hardware decode and a
   * tighter audio lead so sound stays locked to the picture.
   */
  lowLatency?: boolean;
  maxSize?: number;
  videoBitRate?: number;
  maxFps?: number;
  tunnelForward?: boolean;
  stayAwake?: boolean;
  powerOn?: boolean;
  /** scrcpy --new-display: e.g. "1280x720/240". Creates a virtual display. */
  newDisplay?: string;
  /** Hide system decorations on the virtual display. */
  vdSystemDecorations?: boolean;
  onProgress?: (kind: ScrcpyProgressKind, detail?: string) => void;
  onLog?: (line: string) => void;
  onError?: (message: string) => void;
  onReady?: () => void;
  onSize?: (width: number, height: number) => void;
}

export interface ScrcpyHandle {
  /** Control writer for pointer, keyboard, nav and power commands. */
  readonly controller: ScrcpyControlMessageWriter;
  readonly codec: ScrcpyVideoCodec;
  readonly width: number;
  readonly height: number;
  readonly framesDisplayed: number;
  readonly framesDecoded: number;
  setAudioMuted: (muted: boolean) => void;
  setAudioVolume: (volume: number) => void;
  stop: () => Promise<void>;
}

type DeviceSize = { width: number; height: number };

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  return `${(n / 1024).toFixed(0)} KB`;
}

function codecLabel(codec: ScrcpyVideoCodec): string {
  switch (codec) {
    case ScrcpyVideoCodecId.H264:
      return "H.264";
    case ScrcpyVideoCodecId.H265:
      return "H.265";
    case ScrcpyVideoCodecId.Av1:
      return "AV1";
    case ScrcpyVideoCodecId.Vp8:
      return "VP8";
    case ScrcpyVideoCodecId.Vp9:
      return "VP9";
    default:
      return String(codec);
  }
}

export async function startScrcpy(
  session: AdbSession,
  opts: ScrcpyStartOptions,
): Promise<ScrcpyHandle> {
  if (typeof VideoDecoder === "undefined") {
    throw new Error(
      "This browser doesn't support WebCodecs video decoding. " +
        "Use a recent Chrome or Edge, or the compatibility capture mode.",
    );
  }

  const TAG = "[scrcpy]";
  let stopped = false;
  let client: Awaited<ReturnType<typeof AdbScrcpyClient.start>> | null = null;
  let decoder: WebCodecsVideoDecoder | null = null;
  let outputReader: ReadableStreamDefaultReader<string> | null = null;
  let clipboardReader: ReadableStreamDefaultReader<string> | null = null;
  let size: DeviceSize = { width: 0, height: 0 };
  let configSeen = false;

  const log = (line: string) => {
    if (typeof console !== "undefined") {
      console.log(TAG, line);
    }
    opts.onLog?.(line);
  };

  // ── audio setup ─────────────────────────────────────────────────────────
  // Create the AudioContext synchronously, while startScrcpy() is still on
  // the Quick Capture click's call stack: Chrome's autoplay policy only lets
  // an AudioContext start from a user gesture. Decoding happens later, once
  // the server sends its OpusHead configuration packet.
  let audioContext: AudioContext | null = null;
  let audioPlayer: ScrcpyAudioPlayer | null = null;
  let audioReader: ReadableStreamDefaultReader<ScrcpyAudioStreamPacket> | null =
    null;
  let audioStopped = false;
  // Audio packets are already arriving while the video decoder is still
  // warming up. Playing them immediately makes sound lead the picture by the
  // whole startup latency. Hold only the newest few packets until the first
  // video frame is on the canvas, then start audio from "now" and discard the
  // older startup history.
  let audioGateOpen = false;
  let pendingAudioConfig: ScrcpyAudioStreamPacket | null = null;
  const pendingAudioData: ScrcpyAudioStreamPacket[] = [];
  const flushAudioGate = () => {
    if (!audioGateOpen || !audioPlayer) return;
    const config = pendingAudioConfig;
    pendingAudioConfig = null;
    if (config) audioPlayer.push(config);
    const data = pendingAudioData.splice(0);
    for (const packet of data) audioPlayer.push(packet);
  };
  const openAudioGate = () => {
    audioGateOpen = true;
    flushAudioGate();
  };
  if (opts.audio !== false) {
    if (
      typeof AudioDecoder === "undefined" ||
      typeof AudioContext === "undefined"
    ) {
      log("audio unavailable: this browser has no WebCodecs AudioDecoder");
    } else {
      try {
        audioContext = new AudioContext({
          sampleRate: 48_000,
          latencyHint: "interactive",
        });
      } catch {
        try {
          audioContext = new AudioContext({ latencyHint: "interactive" });
        } catch (e) {
          log(
            `audio unavailable: couldn't create AudioContext (${
              e instanceof Error ? e.message : String(e)
            })`,
          );
        }
      }
      if (audioContext) {
        void audioContext.resume().catch((e) => {
          log(
            `audio could not start: ${
              e instanceof Error ? e.message : String(e)
            }`,
          );
        });
      }
    }
  }

  const closeAudio = async () => {
    audioStopped = true;
    pendingAudioConfig = null;
    pendingAudioData.length = 0;
    try {
      await audioReader?.cancel();
    } catch {
      /* ignore */
    }
    audioReader = null;
    try {
      audioPlayer?.close();
    } catch {
      /* ignore */
    }
    audioPlayer = null;
    try {
      await audioContext?.close();
    } catch {
      /* ignore */
    }
    audioContext = null;
  };

  // ── 1. fetch server binary ──────────────────────────────────────────────
  opts.onProgress?.("fetching-server", `scrcpy v${SCRCPY_SERVER_VERSION}`);
  log(`fetching ${SCRCPY_SERVER_URL}`);
  const response = await fetch(SCRCPY_SERVER_URL, { cache: "force-cache" }).catch(
    async (e) => {
      await closeAudio();
      throw new Error(
        `Couldn't load scrcpy server: ${
          e instanceof Error ? e.message : String(e)
        }`,
      );
    },
  );
  if (!response.ok) {
    await closeAudio();
    throw new Error(
      `Couldn't load scrcpy server (${response.status} ${response.statusText}).`,
    );
  }
  const totalBytes = Number(response.headers.get("content-length")) || 0;

  // ── 2. push server binary ───────────────────────────────────────────────
  opts.onProgress?.("pushing-server", totalBytes ? formatBytes(totalBytes) : undefined);
  if (!response.body) {
    await closeAudio();
    throw new Error("The scrcpy server download returned no body.");
  }
  let receivedBytes = 0;
  const sourceReader = response.body.getReader();
  const serverStream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await sourceReader.read();
      if (done) {
        controller.close();
        return;
      }
      receivedBytes += value.byteLength;
      const detail = totalBytes
        ? `${formatBytes(receivedBytes)} / ${formatBytes(totalBytes)}`
        : formatBytes(receivedBytes);
      opts.onProgress?.("pushing-server", detail);
      controller.enqueue(value);
    },
    async cancel(reason) {
      await sourceReader.cancel(reason);
    },
  });

  try {
    await AdbScrcpyClient.pushServer(
      session.adb,
      serverStream as unknown as Parameters<typeof AdbScrcpyClient.pushServer>[1],
      SCRCPY_SERVER_PATH,
    );
    log(`pushed server to ${SCRCPY_SERVER_PATH}`);
  } catch (e) {
    if (e instanceof AdbScrcpyExitedError) {
      for (const line of e.output) log(line);
    }
    await closeAudio();
    throw new Error(
      `Couldn't push scrcpy server to the device: ${
        e instanceof Error ? e.message : String(e)
      }`,
    );
  }

  // ── 3. start server ─────────────────────────────────────────────────────
  opts.onProgress?.("starting-server", "app_process …");
  const options = new AdbScrcpyOptionsLatest({
    audio: audioContext !== null,
    video: true,
    control: true,
    videoCodec: "h264",
    // Keep decoder load below real-time by default. Native resolution at
    // 60 fps can make video lag behind the audio graph on laptop CPUs; 720p /
    // 30 fps / 4 Mbps is the proven balanced point.
    videoBitRate: opts.videoBitRate ?? 4_000_000,
    maxSize: opts.maxSize ?? 1280,
    maxFps: opts.maxFps ?? 30,
    tunnelForward: opts.tunnelForward ?? false,
    stayAwake: opts.stayAwake ?? false,
    powerOn: opts.powerOn ?? true,
    newDisplay: opts.newDisplay,
    vdSystemDecorations: opts.newDisplay
      ? opts.vdSystemDecorations ?? false
      : undefined,
    audioBitRate: opts.audioBitRate ?? (opts.lowLatency ? 192_000 : undefined),
    videoCodecOptions: opts.lowLatency ? "i-frame-interval=1" : undefined,
    powerOffOnClose: false,
    clipboardAutosync: true,
    logLevel: "debug",
  });

  try {
    client = await AdbScrcpyClient.start(
      session.adb,
      SCRCPY_SERVER_PATH,
      options,
    );
  } catch (e) {
    await closeAudio();
    if (e instanceof AdbScrcpyExitedError) {
      for (const line of e.output) log(line);
      throw new Error(
        `scrcpy server exited before the video stream started.\n` +
          `${e.output.slice(-6).join("\n")}`,
      );
    }
    throw new Error(
      `Couldn't start scrcpy server: ${
        e instanceof Error ? e.message : String(e)
      }`,
    );
  }
  log("server started");

  // Device → browser audio. Drain it even when decoding fails: an unread
  // audio stream fills the shared socket and stalls video too. Audio is
  // strictly best-effort — Android 10 and older don't support capture, and
  // the server reports that as disabled/errored while video keeps going.
  const audioContextForStream = audioContext;
  if (audioContextForStream) {
    const audioPromise = client.audioStream as
      | Promise<AdbScrcpyAudioStreamMetadata>
      | undefined;
    if (!audioPromise) {
      log("audio stream wasn't opened (continuing without sound)");
    } else {
      void (async () => {
        try {
          const metadata = await audioPromise;
          if (audioStopped) return;
          if (metadata.type !== "success") {
            log(
              `audio ${metadata.type} by the device — continuing without sound`,
            );
            return;
          }
          log(`audio stream opened (${metadata.codec.optionValue})`);
          const player = new ScrcpyAudioPlayer({
            context: audioContextForStream,
            codec: metadata.codec,
            muted: opts.audioMuted,
            volume: opts.audioVolume,
            leadSeconds: opts.audioLeadSeconds ?? (opts.lowLatency ? 0.02 : undefined),
            onLog: log,
          });
          audioPlayer = player;
          const reader = metadata.stream.getReader();
          audioReader = reader;
          // The video may already have produced its first frame while the
          // audio metadata was resolving; flush anything held for it.
          flushAudioGate();
          for (;;) {
            const { done, value } = await reader.read();
            if (done || audioStopped) break;
            if (!audioGateOpen) {
              if (value.type === "configuration") {
                pendingAudioConfig = value;
              } else {
                pendingAudioData.push(value);
                if (pendingAudioData.length > 4) pendingAudioData.shift();
              }
              continue;
            }
            player.push(value);
          }
        } catch (e) {
          if (!audioStopped) {
            log(
              `audio stream ended: ${
                e instanceof Error ? e.message : String(e)
              }`,
            );
          }
        }
      })();
    }
  }

  // Server stdout is a line stream. Drain it for the log panel and keep the
  // connection unblocked. The initial startup lines are replayed first.
  const outputStream = client.output;
  outputReader = outputStream.getReader();
  void (async () => {
    try {
      for (;;) {
        const { done, value } = await outputReader!.read();
        if (done) break;
        const line = String(value).replace(/\r$/, "");
        if (line) log(line);
      }
    } catch (e) {
      if (!stopped) {
        log(`stdout ended: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  })();

  // Device → browser clipboard. Clipboard writes need focus + a user gesture,
  // so failures are expected when the tab is in the background; swallow them
  // rather than turning a copy action into a stream error.
  const clipboardStream = client.clipboard;
  if (clipboardStream) {
    clipboardReader = clipboardStream.getReader();
    void (async () => {
      try {
        for (;;) {
          const { done, value } = await clipboardReader!.read();
          if (done) break;
          log(`device clipboard: ${value.length} chars`);
          try {
            await navigator.clipboard.writeText(value);
          } catch {
            /* gesture/focus required */
          }
        }
      } catch {
        /* stream cancelled with the session */
      }
    })();
  }

  // If anything below throws after the server came up, shut it down before
  // rethrowing — otherwise a partial start leaves an orphaned app_process
  // holding the reverse tunnel, and the next attempt hits "port in use".
  const cleanupPartial = async () => {
    stopped = true;
    await closeAudio();
    try {
      await outputReader?.cancel();
    } catch {
      /* ignore */
    }
    try {
      await clipboardReader?.cancel();
    } catch {
      /* ignore */
    }
    try {
      decoder?.dispose();
    } catch {
      /* ignore */
    }
    try {
      await client?.close();
    } catch {
      /* ignore */
    }
  };

  // ── 4. video stream → decoder ───────────────────────────────────────────
  const videoPromise = client.videoStream;
  if (!videoPromise) {
    await cleanupPartial();
    throw new Error("scrcpy didn't open a video stream.");
  }
  let video: Awaited<typeof videoPromise>;
  try {
    video = await videoPromise;
  } catch (e) {
    await cleanupPartial();
    throw new Error(
      `scrcpy didn't open a video stream: ${
        e instanceof Error ? e.message : String(e)
      }`,
    );
  }
  const codec = video.metadata.codec;
  log(`video stream opened (${codecLabel(codec)})`);

  try {
    const renderer = new BitmapVideoFrameRenderer({
      canvas: opts.canvas,
    });
    decoder = new WebCodecsVideoDecoder({
      codec,
      renderer,
      // Realtime sessions ask the browser for a hardware decoder first and
      // skip the reorder buffer; WebCodecs still falls back to software.
      ...(opts.lowLatency
        ? { hardwareAcceleration: "prefer-hardware" as const, optimizeForLatency: true }
        : {}),
    });
  } catch (e) {
    await cleanupPartial();
    throw new Error(
      `Couldn't create the video decoder (${codecLabel(codec)}): ${
        e instanceof Error ? e.message : String(e)
      }`,
    );
  }
  log(`decoder created (${codecLabel(codec)}, ${decoder.type})`);

  const emitConfig = (width: number, height: number) => {
    if (width <= 0 || height <= 0) return;
    size = { width, height };
    opts.onSize?.(width, height);
    if (!configSeen) {
      configSeen = true;
      const detail = `${codecLabel(codec)}, ${width}×${height}`;
      log(`video config: ${detail}`);
      opts.onProgress?.("video-config", detail);
    }
  };
  // Sticky event: emits the current size immediately if configuration was
  // already parsed before this listener attached.
  video.sizeChanged(({ width, height }) => emitConfig(width, height));

  let pipeError: unknown = null;
  const pipe = video.stream.pipeTo(decoder.writable).catch((e) => {
    pipeError = e;
    if (!stopped) {
      const msg = e instanceof Error ? e.message : String(e);
      log(`video pipeline ended: ${msg}`);
      opts.onError?.(msg);
    }
  });

  // Watch the decoder counters instead of threading a per-frame callback: the
  // renderer draws on its own schedule, and framesRendered is the ground truth
  // that a decoded frame reached the canvas.
  let firstFrameSent = false;
  const waitForFirstFrame = () => {
    if (stopped || firstFrameSent) return;
    if (decoder && decoder.framesRendered > 0) {
      firstFrameSent = true;
      if (size.width <= 0 || size.height <= 0) {
        emitConfig(video.width, video.height);
      }
      log(`first frame rendered (${size.width}×${size.height})`);
      // Start the audio at the same moment as the visible video. Any packets
      // that arrived during decoder startup are history, not playback.
      openAudioGate();
      opts.onProgress?.("first-frame", `${size.width}×${size.height}`);
      opts.onProgress?.("playing");
      opts.onReady?.();
      return;
    }
    requestAnimationFrame(waitForFirstFrame);
  };
  requestAnimationFrame(waitForFirstFrame);

  // If the server dies on its own (encoder crash, adb disconnect), surface it
  // rather than leaving the canvas frozen. stop() sets `stopped` first.
  void client.exited
    .then(() => {
      if (!stopped) {
        opts.onError?.("scrcpy server exited unexpectedly.");
      }
    })
    .catch(() => {
      /* process status isn't crucial when stopping */
    });

  const controller = client.controller;
  if (!controller) {
    await cleanupPartial();
    throw new Error("scrcpy didn't open a control channel.");
  }

  const stop = async () => {
    if (stopped) return;
    stopped = true;
    log("stopping");
    await closeAudio();
    try {
      await outputReader?.cancel();
    } catch {
      /* ignore */
    }
    try {
      await clipboardReader?.cancel();
    } catch {
      /* ignore */
    }
    try {
      await client?.close();
    } catch {
      /* server may already be gone */
    }
    try {
      decoder?.dispose();
    } catch {
      /* ignore */
    }
    await pipe;
    void pipeError;
  };

  return {
    controller,
    codec,
    get width() {
      return size.width;
    },
    get height() {
      return size.height;
    },
    get framesDisplayed() {
      return decoder?.framesDisplayed ?? 0;
    },
    get framesDecoded() {
      return decoder?.framesDecoded ?? 0;
    },
    setAudioMuted(muted: boolean) {
      audioPlayer?.setMuted(muted);
    },
    setAudioVolume(volume: number) {
      audioPlayer?.setVolume(volume);
    },
    stop,
  };
}
