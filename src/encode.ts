let worker: Worker | undefined;
let next = 0;
const waiting = new Map<number, (image?: Blob) => void>();

export function encodeWorker() {
  return new Worker(new URL("./encode.worker.ts", import.meta.url), {
    type: "module",
  });
}

/** Makes a PNG. A worker does it, because toBlob waits while the camera is on. */
export async function encode(canvas: HTMLCanvasElement) {
  if (!worker) {
    worker = encodeWorker();
    worker.onmessage = ({
      data,
    }: MessageEvent<{ id: number; image?: Blob }>) => {
      waiting.get(data.id)?.(data.image);
      waiting.delete(data.id);
    };
    worker.onerror = () => {
      for (const done of waiting.values()) done();
      waiting.clear();
      worker = undefined;
    };
  }
  const picture = await createImageBitmap(canvas);
  const id = next++;
  const image = await new Promise<Blob | undefined>((resolve) => {
    waiting.set(id, resolve);
    worker!.postMessage({ id, picture, mirror: false, type: "image/png" }, [
      picture,
    ]);
  });
  if (!image) throw Error("Encoding failed");
  return image;
}
