export type Shot = HTMLCanvasElement | null;
export function replace<T>(slots: T[], index: number, shot: T) {
  return slots.map((item, i) => (i === index ? shot : item));
}
export function frame(
  source: HTMLImageElement | HTMLVideoElement,
  mirror = false,
) {
  const [w, h] =
    source instanceof HTMLVideoElement
      ? [source.videoWidth, source.videoHeight]
      : [source.naturalWidth, source.naturalHeight];
  if (!w || !h) throw Error("Empty image");
  const width = Math.min(w, (h * 4) / 3),
    height = width * 0.75;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 810;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 1080, 810);
  if (mirror) {
    ctx.translate(1080, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(
    source,
    (w - width) / 2,
    (h - height) / 2,
    width,
    height,
    0,
    0,
    1080,
    810,
  );
  return canvas;
}
