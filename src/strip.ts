export const filters = [
  "Original",
  "Monochrome",
  "Warm",
  "Cool",
  "Vintage",
  "Soft",
  "Film",
] as const;
export type Filter = (typeof filters)[number];
export type Border = `#${string}`;
export const height = (count: number) => 120 + 810 * count + 40 * (count - 1);

/** Changes RGBA pixels in place. The array limits each value to 0-255. */
export function tint(d: Uint8ClampedArray, filter: Filter) {
  if (filter === "Original") return;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i],
      g = d[i + 1],
      b = d[i + 2];
    const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (filter === "Warm") {
      d[i] = r + 15;
      d[i + 2] = b - 10;
    } else if (filter === "Cool") {
      d[i] = r - 12;
      d[i + 2] = b + 16;
    } else if (filter === "Vintage") {
      // Half sepia, with faded dark areas.
      d[i] = 28 + 0.86 * (0.5 * r + 0.5 * light * 1.12);
      d[i + 1] = 22 + 0.84 * (0.5 * g + 0.5 * light * 0.96);
      d[i + 2] = 20 + 0.74 * (0.5 * b + 0.5 * light * 0.76);
    } else if (filter === "Soft") {
      // Lighter, with less contrast and color.
      d[i] = 40 + 0.86 * (0.85 * r + 0.15 * light);
      d[i + 1] = 36 + 0.86 * (0.85 * g + 0.15 * light);
      d[i + 2] = 37 + 0.86 * (0.85 * b + 0.15 * light);
    } else if (filter === "Film") {
      // More contrast, green-blue shadows, and a fixed grain pattern.
      const noise = Math.sin((i / 4) * 12.9898) * 43758.5453;
      const grain = (noise - Math.floor(noise) - 0.5) * 22;
      const shadow = 1 - light / 255;
      d[i] = 128 + (r - 128) * 1.14 + grain - 6 * shadow;
      d[i + 1] = 128 + (g - 128) * 1.1 + grain + 6 * shadow;
      d[i + 2] = 128 + (b - 128) * 1.02 + grain + 10 * shadow;
    } else d[i] = d[i + 1] = d[i + 2] = light;
  }
}

export function paint(
  target: HTMLCanvasElement,
  shots: HTMLCanvasElement[],
  border: Border,
  filter: Filter,
  radius = 0,
) {
  target.width = 1200;
  target.height = height(shots.length);
  const ctx = target.getContext("2d")!;
  ctx.fillStyle = border;
  ctx.fillRect(0, 0, target.width, target.height);
  shots.forEach((shot, index) => {
    const y = 60 + 850 * index;
    ctx.drawImage(shot, 60, y);
    if (filter !== "Original") {
      const pixels = ctx.getImageData(60, y, 1080, 810);
      tint(pixels.data, filter);
      ctx.putImageData(pixels, 60, y);
    }
    if (radius) {
      // Paint the border color over the four corners.
      ctx.beginPath();
      ctx.rect(60, y, 1080, 810);
      ctx.roundRect(60, y, 1080, 810, radius);
      ctx.fill("evenodd");
    }
  });
}

/** Small pictures that show what each filter does. */
export function filterPreviews(shot: HTMLCanvasElement) {
  const canvas = document.createElement("canvas");
  canvas.width = 184;
  canvas.height = 138;
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  return filters.map((filter) => {
    c.drawImage(shot, 0, 0, 184, 138);
    const pixels = c.getImageData(0, 0, 184, 138);
    tint(pixels.data, filter);
    c.putImageData(pixels, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.85);
  });
}
