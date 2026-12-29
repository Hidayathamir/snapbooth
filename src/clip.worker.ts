/// <reference lib="webworker" />
// The page can be too busy with live video to encode pictures, so do it here.
const canvas = new OffscreenCanvas(1, 1);
const c = canvas.getContext("2d")!;
const send = postMessage as (message: unknown) => void;

addEventListener("message", async ({ data }: MessageEvent) => {
  const { id, picture, mirror } = data as {
    id: number;
    picture: ImageBitmap;
    mirror: boolean;
  };
  // Setting the size also resets the mirror.
  canvas.width = picture.width;
  canvas.height = picture.height;
  if (mirror) {
    c.translate(canvas.width, 0);
    c.scale(-1, 1);
  }
  c.drawImage(picture, 0, 0);
  picture.close();
  try {
    const image = await canvas.convertToBlob({
      type: "image/jpeg",
      quality: 0.85,
    });
    send({ id, image });
  } catch {
    send({ id });
  }
});
