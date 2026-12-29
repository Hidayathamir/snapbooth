import { encodeWorker } from "./encode";

/** One picture of a clip. The photo itself is at time 0, so times are negative. */
export type ClipFrame = { time: number; image: Blob };
export const clipSeconds = 3;
export const clipRate = 12;

// A clip belongs to the original photo, so crops and colors keep it.
const clips = new WeakMap<HTMLCanvasElement, ClipFrame[]>();
export const getClip = (source: HTMLCanvasElement) => clips.get(source);
export function setClip(source: HTMLCanvasElement, frames?: ClipFrame[]) {
  if (frames?.length) clips.set(source, frames);
}

/** The frame that shows at a time, or the first frame if the clip is shorter. */
export function frameAt(frames: ClipFrame[], time: number) {
  return frames.findLast((frame) => frame.time <= time) ?? frames[0];
}

/** Records small pictures from the camera. It keeps only the last seconds. */
export function recorder(video: HTMLVideoElement, mirror: boolean) {
  const worker = encodeWorker();
  const scale = Math.min(1, 720 / video.videoWidth);
  const size = {
    resizeWidth: Math.max(1, Math.round(video.videoWidth * scale)),
    resizeHeight: Math.max(1, Math.round(video.videoHeight * scale)),
  };
  let frames: ClipFrame[] = [];
  let next = 0;
  const waiting = new Map<number, { time: number; target: ClipFrame[] }>();
  worker.onmessage = ({ data }: MessageEvent<{ id: number; image?: Blob }>) => {
    const { time, target } = waiting.get(data.id)!;
    waiting.delete(data.id);
    if (data.image) target.push({ time, image: data.image });
    while (target.length && target[0].time < time - clipSeconds) target.shift();
  };
  const timer = setInterval(async () => {
    // Skip a frame if the device is too slow.
    if (waiting.size > 2) return;
    const id = next++;
    waiting.set(id, { time: performance.now() / 1000, target: frames });
    try {
      const picture = await createImageBitmap(video, size);
      worker.postMessage({ id, picture, mirror, type: "image/jpeg" }, [
        picture,
      ]);
    } catch {
      waiting.delete(id);
    }
  }, 1000 / clipRate);
  return {
    /** Ends the clip for this photo and starts the next one. */
    take() {
      const now = performance.now() / 1000;
      const taken = frames.map((f) => ({ ...f, time: f.time - now }));
      frames = [];
      return taken.filter((f) => f.time >= -clipSeconds);
    },
    stop() {
      clearInterval(timer);
      worker.terminate();
    },
  };
}
