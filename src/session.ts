export type Background = {
  name: string;
  mask: HTMLCanvasElement;
  picture?: HTMLCanvasElement;
  color?: string;
};
export const neutral = { Brightness: 100, Contrast: 100, Saturation: 100 };
export type Shot = {
  adjustments: typeof neutral;
  background?: Background;
  source: HTMLCanvasElement;
  image: HTMLCanvasElement;
  x: number;
  y: number;
  zoom: number;
};
export function crop(
  source: HTMLCanvasElement,
  zoom = 1,
  x = 0,
  y = 0,
  background?: Background,
  adjustments = neutral,
): Shot {
  const scale = Math.max(1080 / source.width, 810 / source.height) * zoom;
  const w = source.width * scale,
    h = source.height * scale;
  const clamp = (offset: number, extra: number) => {
    const limit = Math.max(0, extra / 2);
    return Math.min(limit, Math.max(-limit, offset));
  };
  x = clamp(x, w - 1080);
  y = clamp(y, h - 810);
  const image = document.createElement("canvas");
  image.width = 1080;
  image.height = 810;
  const ctx = image.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 1080, 810);
  ctx.drawImage(source, (1080 - w) / 2 + x, (810 - h) / 2 + y, w, h);
  if (background) {
    const mask = document.createElement("canvas");
    mask.width = 1080;
    mask.height = 810;
    mask
      .getContext("2d")!
      .drawImage(background.mask, (1080 - w) / 2 + x, (810 - h) / 2 + y, w, h);
    const backdrop = background.picture ?? document.createElement("canvas");
    if (background.name === "Blur") {
      backdrop.width = 30;
      backdrop.height = 23;
      backdrop.getContext("2d")!.drawImage(image, 0, 0, 30, 23);
    }
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(mask, 0, 0);
    ctx.globalCompositeOperation = "destination-over";
    if (background.color) {
      ctx.fillStyle = background.color;
      ctx.fillRect(0, 0, 1080, 810);
    } else ctx.drawImage(backdrop, 0, 0, 1080, 810);
    ctx.globalCompositeOperation = "source-over";
  }
  const { Brightness, Contrast, Saturation } = adjustments;
  if (Brightness !== 100 || Contrast !== 100 || Saturation !== 100) {
    const pixels = ctx.getImageData(0, 0, 1080, 810);
    const d = pixels.data;
    const gain = (Brightness * Contrast) / 10000,
      offset = 128 * (1 - Contrast / 100);
    for (let i = 0; i < d.length; i += 4) {
      const gray = d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722;
      for (let j = i; j < i + 3; j++)
        d[j] = (gray + ((d[j] - gray) * Saturation) / 100) * gain + offset;
    }
    ctx.putImageData(pixels, 0, 0);
  }
  return { source, image, x, y, zoom, background, adjustments };
}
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
  const scale = Math.min(1, 3000 / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d")!;
  if (mirror) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return crop(canvas);
}

/** Reads a sticker picture. Transparent areas stay transparent. */
export async function readSticker(file: Blob) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const [w, h] = [img.naturalWidth, img.naturalHeight];
    if (!w || !h) throw Error("Empty image");
    const scale = Math.min(1, 800 / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const c = canvas.getContext("2d")!;
    c.imageSmoothingQuality = "high";
    c.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}
