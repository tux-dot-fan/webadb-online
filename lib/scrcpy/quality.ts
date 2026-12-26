/**
 * Quality presets for the browser-side scrcpy pipeline.
 *
 * `maxSize` is scrcpy's cap on the longer screen edge. A 20:9 phone at 1280
 * therefore sends roughly 576×1280, which keeps hardware WebCodecs decode
 * comfortably real-time on laptops. Native resolution (0) is available for
 * people who want it, but is intentionally not the default: when the video
 * decoder cannot keep up, the audio graph keeps playing and sound drifts
 * ahead of the picture.
 */

export type ScrcpyQualityKey = "smooth" | "balanced" | "sharp" | "native";

export interface ScrcpyQualitySettings {
  key: ScrcpyQualityKey;
  /** Longer-edge cap passed to scrcpy; 0 means native resolution. */
  maxSize: number;
  /** Video encoder bitrate in bits per second. */
  videoBitRate: number;
  /** Frames per second cap; 0 means the device's native frame rate. */
  maxFps: number;
  /** Short resolution label, language-neutral. */
  resolution: string;
}

export const SCRCPY_QUALITY: Record<ScrcpyQualityKey, ScrcpyQualitySettings> = {
  smooth: {
    key: "smooth",
    maxSize: 960,
    videoBitRate: 2_000_000,
    maxFps: 30,
    resolution: "540p",
  },
  balanced: {
    key: "balanced",
    maxSize: 1280,
    videoBitRate: 4_000_000,
    maxFps: 30,
    resolution: "720p",
  },
  sharp: {
    key: "sharp",
    maxSize: 2400,
    videoBitRate: 8_000_000,
    maxFps: 60,
    resolution: "1080p",
  },
  native: {
    key: "native",
    maxSize: 0,
    videoBitRate: 12_000_000,
    maxFps: 60,
    resolution: "Native",
  },
};

export const SCRCPY_QUALITY_KEYS: ScrcpyQualityKey[] = [
  "smooth",
  "balanced",
  "sharp",
  "native",
];

/**
 * 720p / 30 fps / 4 Mbps is the default. It is sharp enough for UI text and
 * video, and leaves enough decoder headroom that sound stays with the picture
 * on an average laptop.
 */
export const DEFAULT_SCRCPY_QUALITY: ScrcpyQualityKey = "balanced";

export function qualityOptionLabel(
  key: ScrcpyQualityKey,
  nativeLabel: string,
): string {
  const q = SCRCPY_QUALITY[key];
  const resolution = key === "native" ? nativeLabel : q.resolution;
  return `${resolution} · ${q.maxFps} fps · ${q.videoBitRate / 1_000_000} Mbps`;
}
