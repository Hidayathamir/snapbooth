import { fit, photo, type Look } from "./look";

/** Draws everything except the photos, for a page of any size. */
export function ticketPage(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  date: Date,
  { paper, ink, title, subtitle }: Look,
) {
  const side = (width - 1200) / 2;
  ctx.save();
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.strokeRect(38, 38, width - 76, height - 76);
  ctx.lineWidth = 2;
  ctx.strokeRect(54, 54, width - 108, height - 108);
  ctx.translate(side, 0);
  ctx.textAlign = "center";
  function print(text: string, y: number, font: string, x = 600) {
    ctx.font = font;
    ctx.fillText(text, x, y);
  }
  print("✦", 142, "48px serif", 108 - side);
  print("✦", 142, "48px serif", 1092 + side);
  print("★  ★  ★", 142, "46px serif");
  fit(ctx, title, 600, 245, 88, "sans-serif", 1000, "bold");
  fit(ctx, subtitle, 600, 334, 60, "Lobster, cursive", 1000);
  print("LIVE  ·  LAUGH  ·  LOVE", 408, "bold 23px monospace");
  ctx.translate(0, height - 560);
  ctx.setLineDash([12, 12]);
  ctx.beginPath();
  ctx.moveTo(54 - side, 16);
  ctx.lineTo(1146 + side, 16);
  ctx.stroke();
  ctx.setLineDash([]);
  fit(ctx, title, 600, 118, 52, "sans-serif", 1000, "bold");
  print("★  ★  ★", 172, "30px serif");
  const day = date
    .toLocaleDateString("en-GB", { day: "2-digit", month: "short" })
    .toUpperCase();
  const time = date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const fields = [
    ["DATE", day],
    ["TIME", time],
    ["ROW", "38"],
    ["SEAT", "A29"],
  ];
  ctx.lineWidth = 2;
  fields.forEach(([label, value], i) => {
    const x = 90 + i * 255;
    ctx.strokeRect(x, 202, 255, 134);
    print(label, 245, "bold 20px monospace", x + 127);
    print(value, 302, "bold 40px sans-serif", x + 127);
  });
  let x = 258;
  for (const digit of "31211421113312214113211123122114231121421313121121121413231211421113312214") {
    const width = Number(digit) * 4;
    if (x > 938) break;
    ctx.fillRect(x, 379, width, 108);
    x += width + 6;
  }
  ctx.restore();
}

export function ticket(
  canvas: HTMLCanvasElement,
  photos: HTMLCanvasElement,
  count: number,
  date: Date,
  look: Look,
) {
  canvas.width = 1200;
  canvas.height = 1040 + count * 762;
  const ctx = canvas.getContext("2d")!;
  ticketPage(ctx, 1200, canvas.height, date, look);
  ctx.strokeStyle = look.ink;
  for (let i = 0; i < count; i++) {
    const y = 480 + i * 762;
    photo(ctx, photos, i, 120, y, 960, 720, look.radius);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(120, y, 960, 720, look.radius);
    ctx.stroke();
  }
}
