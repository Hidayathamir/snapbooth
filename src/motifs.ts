/** Small drawings for the title corners. The center is 0,0 and the radius is about 80. */
type Draw = (
  c: CanvasRenderingContext2D,
  ink: string,
  paper: string,
  side: -1 | 1,
) => void;

function dot(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}
function shape(
  c: CanvasRenderingContext2D,
  color: string,
  ...points: [number, number][]
) {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
function text(
  c: CanvasRenderingContext2D,
  value: string,
  y: number,
  font: string,
  color: string,
) {
  c.font = font;
  c.fillStyle = color;
  c.fillText(value, 0, y);
}

export const motifs = {
  "New Baby": (c, ink) => {
    // A teddy bear.
    for (const x of [-42, 42]) {
      dot(c, x, -42, 24, "#c79a6b");
      dot(c, x, -42, 12, "#f3d7b4");
    }
    dot(c, 0, 0, 62, "#c79a6b");
    c.beginPath();
    c.ellipse(0, 22, 30, 24, 0, 0, Math.PI * 2);
    c.fillStyle = "#f3d7b4";
    c.fill();
    for (const x of [-22, 22]) dot(c, x, -12, 7, ink);
    dot(c, 0, 14, 9, ink);
    c.strokeStyle = ink;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(0, 22, 12, 0.2 * Math.PI, 0.8 * Math.PI);
    c.stroke();
  },
  Graduation: (c, ink, _paper, side) => {
    c.rotate(side * 0.14);
    shape(c, "#3f64a3", [-40, 0], [40, 0], [40, 40], [0, 58], [-40, 40]);
    shape(c, ink, [0, -52], [84, -14], [0, 24], [-84, -14]);
    c.strokeStyle = "#e0564f";
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(0, -14);
    c.lineTo(62, 4);
    c.lineTo(62, 48);
    c.stroke();
    shape(c, "#e0564f", [62, 40], [74, 74], [50, 74]);
  },
  Ramadan: (c, ink, paper, side) => {
    c.scale(-side, 1);
    dot(c, 0, 0, 66, ink);
    dot(c, 27, -14, 55, paper);
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(36, -84);
    c.lineTo(36, -22);
    c.stroke();
    c.font = "62px serif";
    c.fillStyle = "#ffffff";
    c.fillText("★", 36, 18);
  },
  "Mother's Day": (c, ink) => {
    // Three tulips.
    for (const [angle, color] of [
      [-0.5, "#f2a13b"],
      [0.5, "#b06fc4"],
      [0, "#e5527f"],
    ] as const) {
      c.save();
      c.translate(0, 70);
      c.rotate(angle);
      c.strokeStyle = "#4e8b5b";
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -90);
      c.stroke();
      c.beginPath();
      c.moveTo(-27, -138);
      c.lineTo(-13, -119);
      c.lineTo(0, -144);
      c.lineTo(13, -119);
      c.lineTo(27, -138);
      c.bezierCurveTo(36, -76, -36, -76, -27, -138);
      c.fillStyle = color;
      c.fill();
      c.restore();
    }
    shape(c, ink, [0, 48], [-26, 34], [-26, 64]);
    shape(c, ink, [0, 48], [26, 34], [26, 64]);
  },
  "Father's Day": (c, ink, paper) => {
    // A necktie.
    shape(c, ink, [-24, -80], [24, -80], [15, -44], [-15, -44]);
    shape(c, ink, [-15, -40], [15, -40], [36, 46], [0, 82], [-36, 46]);
    c.save();
    c.clip();
    c.strokeStyle = "#d9893b";
    c.lineWidth = 9;
    for (let y = -40; y < 120; y += 34) {
      c.beginPath();
      c.moveTo(-50, y + 26);
      c.lineTo(50, y - 26);
      c.stroke();
    }
    c.restore();
    c.strokeStyle = paper;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-20, -42);
    c.lineTo(20, -42);
    c.stroke();
  },
  Engagement: (c, ink) => {
    // A diamond ring.
    c.strokeStyle = "#c79a45";
    c.lineWidth = 11;
    c.beginPath();
    c.arc(0, 32, 44, 0, Math.PI * 2);
    c.stroke();
    shape(c, "#bfe3ee", [-24, -76], [24, -76], [42, -52], [0, -8], [-42, -52]);
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.stroke();
    c.beginPath();
    c.moveTo(-42, -52);
    c.lineTo(42, -52);
    c.moveTo(-15, -52);
    c.lineTo(0, -8);
    c.lineTo(15, -52);
    c.lineTo(0, -76);
    c.closePath();
    c.stroke();
  },
  "Our Story": (c, ink) => {
    // An open book.
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(0, -26);
      c.bezierCurveTo(side * 24, -50, side * 58, -46, side * 82, -34);
      c.lineTo(side * 82, 44);
      c.bezierCurveTo(side * 58, 32, side * 24, 28, 0, 52);
      c.closePath();
      c.fillStyle = "#fffaf0";
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = 6;
      c.lineJoin = "round";
      c.stroke();
    }
    text(c, "♥", -36, "66px serif", "#c8434f");
  },
  "Retro Film": (c, ink, paper) => {
    // A film reel.
    dot(c, 0, 0, 74, ink);
    dot(c, 0, 0, 11, paper);
    for (let i = 0; i < 5; i++) {
      c.rotate((Math.PI * 2) / 5);
      dot(c, 0, -42, 19, paper);
    }
  },
  "Comic Book": (c, ink, _paper, side) => {
    c.rotate(side * 0.16);
    const burst = (size: number) =>
      Array.from({ length: 24 }, (_, i): [number, number] => {
        const angle = (i / 24) * Math.PI * 2;
        const r = i % 2 ? size * 0.72 : size;
        return [Math.cos(angle) * r * 1.12, Math.sin(angle) * r];
      });
    shape(c, ink, ...burst(106));
    shape(c, side < 0 ? "#e8332a" : "#1f8fe0", ...burst(92));
    text(c, side < 0 ? "POW!" : "WOW!", 20, "58px Bangers, cursive", "#fff");
  },
  Newspaper: (c, ink, _paper, side) => {
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.strokeRect(-90, -52, 180, 92);
    const lines = side < 0 ? ["SPECIAL", "EDITION"] : ["PRICE:", "ONE HUG"];
    lines.forEach((line, i) =>
      text(c, line, -12 + i * 36, "bold 28px 'Playfair Display', serif", ink),
    );
  },
  "Travel Postcard": (c, ink, _paper, side) => {
    c.rotate(side * 0.08);
    if (side < 0) {
      // A postmark.
      c.strokeStyle = ink;
      c.lineWidth = 5;
      for (const r of [68, 48]) {
        c.beginPath();
        c.arc(-14, 0, r, 0, Math.PI * 2);
        c.stroke();
      }
      for (const y of [-26, 0, 26]) {
        c.beginPath();
        c.moveTo(50, y);
        c.bezierCurveTo(64, y - 16, 78, y + 16, 98, y);
        c.stroke();
      }
      c.font = "50px serif";
      c.fillStyle = ink;
      c.fillText("✈", -14, 18);
      return;
    }
    // A stamp with a beach.
    c.fillStyle = "#fff";
    c.fillRect(-62, -78, 124, 156);
    c.setLineDash([8, 8]);
    c.strokeStyle = ink;
    c.lineWidth = 4;
    c.strokeRect(-62, -78, 124, 156);
    c.setLineDash([]);
    c.fillStyle = "#8fd3ea";
    c.fillRect(-48, -64, 96, 128);
    dot(c, 18, -30, 18, "#ffc23d");
    c.fillStyle = "#2a83ad";
    c.fillRect(-48, 4, 96, 32);
    c.fillStyle = "#f0cf92";
    c.fillRect(-48, 34, 96, 30);
  },
} satisfies Record<string, Draw>;
