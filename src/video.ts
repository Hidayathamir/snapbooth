import {
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  Quality,
  WebMOutputFormat,
  getFirstEncodableVideoCodec,
} from "mediabunny";
import { clipRate, clipSeconds, frameAt, getClip } from "./clip";
import { compose, type Options } from "./composition";
import { crop, type Shot } from "./session";

// The finished photos stay on the screen at the end.
const hold = 1.5;

/** Limits the size for phones. Video encoders need multiples of 16. */
export function videoSize(width: number, height: number) {
  const scale = Math.min(
    1,
    1920 / Math.max(width, height),
    1080 / Math.min(width, height),
  );
  const round = (size: number) =>
    Math.max(16, Math.round((size * scale) / 16) * 16);
  return { width: round(width), height: round(height) };
}

/** Prefers MP4, because WhatsApp needs it. Some phones do not support all H.264 profiles. */
async function encoder(size: { width: number; height: number }) {
  const quality = new Quality({ bitrate: 6_000_000 });
  if ("VideoEncoder" in window)
    // High, Main, then Baseline.
    for (const profile of ["avc1.640028", "avc1.4d0028", "avc1.42e028"]) {
      const config = { ...size, codec: profile, bitrate: 6_000_000 };
      const { supported } = await VideoEncoder.isConfigSupported(config);
      if (supported)
        return { codec: "avc" as const, fullCodecString: profile, quality };
    }
  const codec = await getFirstEncodableVideoCodec(["vp9", "vp8"], {
    ...size,
    quality,
  });
  if (!codec) throw Error("No video encoder");
  return { codec, quality };
}

async function read(image: Blob) {
  const bitmap = await createImageBitmap(image);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
  bitmap.close();
  return canvas;
}

/** Draws one clip frame with the crop, background and colors of its photo. */
async function moving(shot: Shot, time: number) {
  const clip = getClip(shot.source);
  if (!clip) return shot.image;
  const source = await read(frameAt(clip, time).image);
  let { background } = shot;
  if (background) {
    const { personMask } = await import("./segment");
    try {
      background = { ...background, mask: await personMask(source) };
    } catch {
      // No person in this frame: use the outline from the photo.
    }
  }
  const { zoom, x, y, adjustments } = shot;
  const { image } = crop(source, zoom, x, y, background, adjustments);
  source.width = 0;
  return image;
}

export async function video(
  shots: Shot[],
  options: Options,
  progress: (part: number) => void,
) {
  const full = document.createElement("canvas"),
    scaled = document.createElement("canvas");
  const stills = shots.map((shot) => shot.image);
  compose(full, stills, options);
  const size = videoSize(full.width, full.height);
  Object.assign(scaled, size);
  const c = scaled.getContext("2d")!;
  c.imageSmoothingQuality = "high";
  const config = await encoder(size);
  const mp4 = config.codec === "avc";
  const target = new BufferTarget();
  const output = new Output({
    format: mp4 ? new Mp4OutputFormat() : new WebMOutputFormat(),
    target,
  });
  const track = new CanvasSource(scaled, config);
  output.addVideoTrack(track, { frameRate: clipRate });
  try {
    await output.start();
    const motion = clipSeconds * clipRate;
    const total = motion + hold * clipRate;
    for (let i = 0; i < total; i++) {
      // After the clip, the same finished photos repeat.
      if (i <= motion) {
        const images: HTMLCanvasElement[] = [];
        for (const shot of shots)
          images.push(
            i < motion
              ? await moving(shot, i / clipRate - clipSeconds)
              : shot.image,
          );
        compose(full, images, options);
        c.drawImage(full, 0, 0, scaled.width, scaled.height);
        for (const image of images)
          if (!stills.includes(image)) image.width = 0;
      }
      await track.add(i / clipRate, 1 / clipRate);
      progress((i + 1) / total);
      // Let the page show the progress.
      await new Promise((resolve) => setTimeout(resolve));
    }
    await output.finalize();
  } catch (error) {
    await output.cancel().catch(() => {});
    throw error;
  } finally {
    full.width = 0;
  }
  return new Blob([target.buffer!], { type: mp4 ? "video/mp4" : "video/webm" });
}
