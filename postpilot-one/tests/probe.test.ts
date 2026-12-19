import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseProbe, probe } from "../src/lib/media/probe";

describe("ffprobe-Auswertung", () => {
  it("berücksichtigt die Rotation von Handyvideos", () => {
    const r = parseProbe({ streams: [{ codec_type: "video", codec_name: "h264", width: 1920, height: 1080, side_data_list: [{ rotation: -90 }] }, { codec_type: "audio", codec_name: "aac" }], format: { duration: "12.5" } });
    expect(r).toEqual({ width: 1080, height: 1920, durationSec: 12.5, videoCodec: "h264", audioCodec: "aac" });
  });
  it("liest echte Videodateien, wenn FFmpeg installiert ist", async () => {
    let hasFfmpeg = true;
    try { execFileSync("ffmpeg", ["-version"], { stdio: "ignore" }); } catch { hasFfmpeg = false; }
    if (!hasFfmpeg) return;
    const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pp-")), "t.mp4");
    execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=c=teal:s=360x640:d=2", "-c:v", "libx264", "-pix_fmt", "yuv420p", f]);
    const r = await probe(f);
    expect(r?.width).toBe(360);
    expect(r?.height).toBe(640);
    expect(r?.durationSec).toBeCloseTo(2, 0);
  });
});
