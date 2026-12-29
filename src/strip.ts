export type Filter = "Original" | "Monochrome" | "Warm";
export type Border = `#${string}`;
export const height = (count: number) => 120 + 810 * count + 40 * (count - 1);

export function tint(d: Uint8ClampedArray, filter: Filter) {
  for (let i = 0; i < d.length; i += 4) {
    if (filter === "Warm") {
      d[i] += 15;
      d[i + 2] -= 10;
    } else
      d[i] =
        d[i + 1] =
        d[i + 2] =
          0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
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
