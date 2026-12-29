import { GIFEncoder, quantize, applyPalette } from "gifenc";
import { compose, type Options } from "./composition";

export async function animation(shots: HTMLCanvasElement[], options: Options) {
  const gif = GIFEncoder();
  const full = document.createElement("canvas"),
    scaled = document.createElement("canvas");
  for (const shot of shots) {
    await new Promise((resolve) => setTimeout(resolve, 10));
    compose(full, [shot], { ...options, layout: "Strip" });
    scaled.width = 600;
    scaled.height = Math.round(full.height / 2);
    const ctx = scaled.getContext("2d")!;
    ctx.drawImage(full, 0, 0, scaled.width, scaled.height);
    const { data } = ctx.getImageData(0, 0, scaled.width, scaled.height);
    const palette = quantize(data, 256);
    gif.writeFrame(applyPalette(data, palette), scaled.width, scaled.height, {
      palette,
      delay: 850,
      repeat: 0,
    });
  }
  gif.finish();
  return new Blob([new Uint8Array(gif.bytes())], { type: "image/gif" });
}
