// ── Scrcpy audio player ─────────────────────────────────────────────────────
//
// The official server captures device audio at 48 kHz stereo and encodes it
// with Opus (ScrcpyAudioCodec.Opus). The audio stream starts with a
// configuration packet (an OpusHead, extracted by scrcpy-server) followed by
// bare Opus packets with 12-byte frame headers.
//
// Decode with WebCodecs AudioDecoder, then schedule the decoded PCM through
// the Web Audio graph. A small lead time absorbs decode jitter; if playback
// falls behind, rebase instead of queuing delayed audio.

import type { ScrcpyAudioStreamPacket } from "@yume-chan/scrcpy";

const SAMPLE_RATE = 48_000;
const CHANNELS = 2;
/** Keep ~60 ms of audio queued so the next 20 ms Opus packet has arrived. */
const LEAD_SECONDS = 0.06;

export interface ScrcpyAudioPlayerOptions {
  context: AudioContext;
  /** `ScrcpyAudioCodec` instance from the parsed stream metadata. */
  codec: { webCodecId: string; optionValue: string };
  muted?: boolean;
  /** Browser-side playback volume, 0..1. Not forwarded to the device. */
  volume?: number;
  /** Scheduling lead in seconds that absorbs decode jitter. Default 0.06. */
  leadSeconds?: number;
  onLog?: (line: string) => void;
}

function clampVolume(volume: number): number {
  if (!Number.isFinite(volume)) return 1;
  return Math.min(1, Math.max(0, volume));
}

export class ScrcpyAudioPlayer {
  readonly #context: AudioContext;
  readonly #codec: { webCodecId: string; optionValue: string };
  readonly #gain: GainNode;
  readonly #onLog?: (line: string) => void;
  readonly #sources = new Set<AudioBufferSourceNode>();
  #decoder: AudioDecoder | null = null;
  #nextStart = 0;
  #pendingTimestamp = 0;
  #closed = false;
  #loggedPlaying = false;
  #muted: boolean;
  #volume: number;
  #leadSeconds: number;

  constructor(options: ScrcpyAudioPlayerOptions) {
    this.#context = options.context;
    this.#codec = options.codec;
    this.#onLog = options.onLog;
    this.#muted = !!options.muted;
    this.#volume = clampVolume(options.volume ?? 1);
    this.#leadSeconds = Math.max(
      0,
      options.leadSeconds ?? LEAD_SECONDS,
    );
    this.#gain = this.#context.createGain();
    this.#applyGain();
    this.#gain.connect(this.#context.destination);
  }

  /** Feed one parsed packet from `client.audioStream`. */
  push(packet: ScrcpyAudioStreamPacket): void {
    if (this.#closed) return;
    if (packet.type === "configuration") {
      this.#configure(packet.data);
      return;
    }
    // Some hosts omit the configuration packet; Opus is self-describing at
    // 48 kHz stereo (the format scrcpy always uses).
    if (!this.#decoder) this.#configure();
    if (!this.#decoder) return;

    const timestamp =
      packet.pts !== undefined && packet.pts > 0n
        ? Number(packet.pts)
        : this.#pendingTimestamp;
    this.#pendingTimestamp = timestamp + 20_000;
    try {
      const chunk = new EncodedAudioChunk({
        type: "key",
        timestamp,
        duration: 20_000,
        data: packet.data,
      });
      this.#decoder.decode(chunk);
    } catch (e) {
      this.#log(
        `audio decode failed: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }

  setMuted(muted: boolean): void {
    this.#muted = muted;
    this.#applyGain();
  }

  /** Adjust browser-side playback volume (0..1) without changing mute. */
  setVolume(volume: number): void {
    this.#volume = clampVolume(volume);
    this.#applyGain();
  }

  #applyGain(): void {
    if (this.#closed) return;
    const now = this.#context.currentTime;
    try {
      this.#gain.gain.cancelScheduledValues(now);
      this.#gain.gain.setValueAtTime(
        this.#muted ? 0 : this.#volume,
        now,
      );
    } catch {
      /* context closed */
    }
  }

  close(): void {
    if (this.#closed) return;
    this.#closed = true;
    try {
      if (this.#decoder && this.#decoder.state !== "closed") {
        this.#decoder.close();
      }
    } catch {
      /* ignore */
    }
    this.#decoder = null;
    for (const source of this.#sources) {
      try {
        source.stop();
      } catch {
        /* already stopped */
      }
      try {
        source.disconnect();
      } catch {
        /* ignore */
      }
    }
    this.#sources.clear();
    try {
      this.#gain.disconnect();
    } catch {
      /* ignore */
    }
  }

  #configure(description?: Uint8Array): void {
    if (this.#closed || this.#decoder) return;
    const codec = this.#codec.webCodecId;
    if (!codec) {
      this.#log(
        `audio codec ${this.#codec.optionValue} isn't decodable in the browser`,
      );
      return;
    }
    try {
      const config: AudioDecoderConfig = {
        codec,
        sampleRate: SAMPLE_RATE,
        numberOfChannels: CHANNELS,
      };
      if (description && description.byteLength > 0) {
        config.description = description;
      }
      const decoder = new AudioDecoder({
        output: (data) => this.#enqueue(data),
        error: (e) => {
          this.#log(`audio decoder error: ${e.message}`);
        },
      });
      decoder.configure(config);
      this.#decoder = decoder;
      this.#log(
        `audio decoder ready (${codec}, ${
          description ? `${description.byteLength} B config` : "no config"
        })`,
      );
    } catch (e) {
      this.#log(
        `couldn't configure audio decoder: ${
          e instanceof Error ? e.message : String(e)
        }`,
      );
    }
  }

  #enqueue(data: AudioData): void {
    try {
      if (this.#closed) return;
      const frames = data.numberOfFrames;
      const channels = data.numberOfChannels;
      if (!frames || !channels) return;

      const buffer = this.#context.createBuffer(
        channels,
        frames,
        data.sampleRate || SAMPLE_RATE,
      );
      for (let ch = 0; ch < channels; ch++) {
        const plane = new Float32Array(frames);
        // AudioData.copyTo can convert between interleaved and planar; Web
        // Audio wants one Float32Array per channel.
        data.copyTo(plane, { format: "f32-planar", planeIndex: ch });
        buffer.copyToChannel(plane, ch);
      }

      const now = this.#context.currentTime;
      if (this.#nextStart < now + 0.02) {
        // First packet, or we fell behind; start just ahead of now.
        this.#nextStart = now + this.#leadSeconds;
      }
      const source = this.#context.createBufferSource();
      source.buffer = buffer;
      source.connect(this.#gain);
      source.onended = () => {
        this.#sources.delete(source);
        try {
          source.disconnect();
        } catch {
          /* ignore */
        }
      };
      this.#sources.add(source);
      source.start(this.#nextStart);
      this.#nextStart += buffer.duration;

      if (!this.#loggedPlaying) {
        this.#loggedPlaying = true;
        this.#log(
          `audio playing (${data.sampleRate || SAMPLE_RATE} Hz, ${channels} ch)`,
        );
      }
    } catch (e) {
      this.#log(
        `audio output failed: ${e instanceof Error ? e.message : String(e)}`,
      );
    } finally {
      try {
        data.close();
      } catch {
        /* ignore */
      }
    }
  }

  #log(line: string): void {
    this.#onLog?.(line);
  }
}
