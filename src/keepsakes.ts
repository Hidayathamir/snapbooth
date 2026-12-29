export const keepsakes = {
  "Family Album": ["#f8edce", "#354c3c", "Our Family", "TOGETHER AT HOME"],
  "Sunny Days": ["#fff6cf", "#984116", "Happy Days", "A LITTLE SUNSHINE"],
  Birthday: ["#e9e2ff", "#502673", "Happy Birthday!", "MAKE A WISH"],
  "Love Letter": ["#ffe5e7", "#9f2143", "You & Me", "WITH LOVE"],
  Anniversary: ["#163d38", "#ffe1a0", "Always Us", "HAPPY ANNIVERSARY"],
  "Flower Garden": ["#f8f1f5", "#764061", "In Bloom", "GROWING TOGETHER"],
} as const;

export type Keepsake = keyof typeof keepsakes;
export function drawKeepsake(
  canvas: HTMLCanvasElement,
  photos: HTMLCanvasElement,
  count: number,
  date: Date,
  name: Keepsake,
) {
  const [paper, ink, title, caption] = keepsakes[name];
  const footer = 340 + count * 800;
  canvas.width = 1200;
  canvas.height = footer + 192;
  const c = canvas.getContext("2d")!;
  c.fillStyle = paper;
  c.fillRect(0, 0, 1200, canvas.height);
  c.textAlign = "center";
  function dot(x: number, y: number, r: number, color: string) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }
  function motif(x: number, y: number) {
    c.save();
    c.translate(x, y);
    switch (name) {
      case "Sunny Days":
        c.fillStyle = "#f19622";
        for (let i = 0; i < 12; i++) {
          c.rotate(Math.PI / 6);
          c.fillRect(-5, 45, 10, 25);
        }
        dot(0, 0, 36, "#ffbb22");
        break;
      case "Flower Garden":
        for (let i = 0; i < 8; i++) {
          c.rotate(Math.PI / 4);
          dot(0, 38, 21, "#db89ac");
        }
        dot(0, 0, 22, "#ffbe4f");
        break;
      case "Love Letter":
        c.rotate(x < 600 ? -0.25 : 0.25);
        c.fillStyle = "#db425c";
        c.font = "125px serif";
        c.fillText("♥", 0, 40);
        break;
      case "Anniversary":
        c.strokeStyle = ink;
        c.lineWidth = 7;
        for (const offset of [-23, 23]) {
          c.beginPath();
          c.arc(offset, 0, 37, 0, 2 * Math.PI);
          c.stroke();
        }
        break;
      case "Birthday":
        for (const [i, color] of ["#ef5279", "#329f99", "#ffa42a"].entries()) {
          c.strokeStyle = ink;
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(0, 74);
          c.lineTo((i - 1) * 38, i === 1 ? -40 : -8);
          c.stroke();
          dot((i - 1) * 38, i === 1 ? -40 : -8, 30, color);
        }
        break;
      case "Family Album":
        c.strokeStyle = ink;
        c.lineWidth = 10;
        c.lineJoin = "round";
        c.beginPath();
        c.moveTo(-60, 0);
        c.lineTo(0, -53);
        c.lineTo(60, 0);
        c.moveTo(-44, -14);
        c.lineTo(-44, 49);
        c.lineTo(44, 49);
        c.lineTo(44, -14);
        c.stroke();
        c.fillStyle = "#b34732";
        c.font = "54px serif";
        c.fillText("♥", 0, 28);
    }
    c.restore();
  }
  for (let y = 0; y < canvas.height; y += 80) {
    if (name === "Family Album") {
      c.fillStyle = "#79957444";
      c.fillRect(0, y, 1200, 40);
    } else if (name === "Birthday") {
      for (const x of [44, 1156]) {
        c.save();
        c.translate(x, y);
        c.rotate(y * 0.01 + x);
        c.fillStyle = ["#ef5279", "#329f99", "#ffa42a"][(y / 80) % 3];
        c.fillRect(-6, -16, 12, 32);
        c.restore();
      }
    } else if (
      name === "Flower Garden" &&
      y % 400 === 0 &&
      y >= 400 &&
      y < footer
    ) {
      for (const x of [48, 1152]) {
        c.save();
        c.translate(x, y);
        c.scale(0.54, 0.54);
        motif(0, 0);
        c.restore();
      }
    }
  }
  if (name === "Family Album") {
    for (let x = 0; x < 1200; x += 80) c.fillRect(x, 0, 40, canvas.height);
    c.fillStyle = paper;
    c.fillRect(65, 50, 1070, canvas.height - 100);
  }
  if (name === "Anniversary" || name === "Love Letter") {
    c.strokeStyle = ink;
    c.lineWidth = 4;
    if (name === "Love Letter") c.setLineDash([18, 12]);
    c.strokeRect(36, 36, 1128, canvas.height - 72);
    c.setLineDash([]);
    if (name === "Anniversary") c.strokeRect(52, 52, 1096, canvas.height - 104);
  }
  motif(178, 177);
  motif(1022, 177);
  c.fillStyle = ink;
  c.font =
    name === "Anniversary"
      ? "italic 116px Georgia,serif"
      : "108px Lobster,cursive";
  c.fillText(title, 600, 195, 665);
  c.font = "bold 30px monospace";
  c.fillText(caption, 600, 271);
  for (let i = 0; i < count; i++) {
    const y = 340 + i * 800;
    c.fillStyle = name === "Anniversary" ? ink : "#fff";
    c.fillRect(86, y - 14, 1028, 778);
    c.drawImage(photos, 60, 60 + i * 850, 1080, 810, 100, y, 1000, 750);
    if (name === "Family Album") {
      for (const x of [132, 1068]) {
        c.save();
        c.translate(x, y + 16);
        c.rotate(x < 600 ? -0.55 : 0.55);
        c.fillStyle = "#deb46acc";
        c.fillRect(-85, -22, 170, 44);
        c.restore();
      }
    }
  }
  c.fillStyle = ink;
  c.font = "bold 38px monospace";
  c.fillText(
    date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }),
    600,
    footer + 76,
  );
}
