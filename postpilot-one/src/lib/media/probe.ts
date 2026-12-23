import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { env } from "../env";

const run = promisify(execFile);

export interface ProbeResult {
  width: number | null;
  height: number | null;
  durationSec: number | null;
  videoCodec: string | null;
  audioCodec: string | null;
}

/** Liest technische Metadaten mit ffprobe (FFmpeg). Ohne ffprobe: null-Werte, die der Content-Check als „unbekannt“ meldet. */
export async function probe(filePath: string): Promise<ProbeResult | null> {
  try {
    const { stdout } = await run(env.ffprobePath, ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", filePath], { timeout: 30000, maxBuffer: 4 * 1024 * 1024 });
    return parseProbe(JSON.parse(stdout));
  } catch {
    return null;
  }
}

interface FfStream { codec_type?: string; codec_name?: string; width?: number; height?: number; duration?: string; tags?: { rotate?: string }; side_data_list?: { rotation?: number }[] }

export function parseProbe(json: { streams?: FfStream[]; format?: { duration?: string } }): ProbeResult {
  const streams = json.streams ?? [];
  const v = streams.find((s) => s.codec_type === "video");
  const a = streams.find((s) => s.codec_type === "audio");
  let width = v?.width ?? null;
  let height = v?.height ?? null;
  // Hochkant aufgenommene Handyvideos sind oft als Querformat mit Rotation gespeichert.
  const rot = Math.abs(Number(v?.tags?.rotate ?? v?.side_data_list?.find((d) => d.rotation != null)?.rotation ?? 0));
  if (rot === 90 || rot === 270) [width, height] = [height, width];
  const dur = Number(json.format?.duration ?? v?.duration ?? NaN);
  const isStill = v && ["mjpeg", "png", "webp", "gif", "bmp"].includes(v.codec_name ?? "");
  return {
    width,
    height,
    durationSec: Number.isFinite(dur) && !isStill ? dur : null,
    videoCodec: v?.codec_name ?? null,
    audioCodec: a?.codec_name ?? null,
  };
}

/** Extrahiert gleichmäßig verteilte Einzelbilder (JPEG) aus einem Video – für Analyse und Vorschaubild-Vorschläge. */
export async function extractFrames(filePath: string, durationSec: number, count = 4): Promise<Buffer[]> {
  const frames: Buffer[] = [];
  for (let i = 0; i < count; i++) {
    const t = Math.max(0, (durationSec * (i + 0.5)) / count);
    try {
      const { stdout } = await run(env.ffmpegPath, ["-v", "error", "-ss", t.toFixed(2), "-i", filePath, "-frames:v", "1", "-vf", "scale='min(1024,iw)':-2", "-f", "image2", "-c:v", "mjpeg", "pipe:1"], { encoding: "buffer", timeout: 30000, maxBuffer: 10 * 1024 * 1024 });
      if (stdout.length) frames.push(stdout);
    } catch {
      /* einzelnes Bild überspringen */
    }
  }
  return frames;
}
