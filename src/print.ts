export const papers = {
  "4 × 6 in (4R)": [101.6, 152.4],
  "5 × 7 in (5R)": [127, 177.8],
  A4: [210, 297],
} as const;

// All dimensions are in millimeters. Leave space for trim marks on each side.
export function sheet(
  paper: readonly [number, number],
  copies: number,
  ratio: number,
) {
  function arrange(width: number, height: number, cols: number) {
    const rows = copies / cols;
    const w = Math.min(
      (width - 8 * (cols + 1)) / cols,
      (ratio * (height - 8 * (rows + 1))) / rows,
    );
    const h = w / ratio;
    const left = (width - cols * w - 8 * (cols - 1)) / 2;
    const top = (height - rows * h - 8 * (rows - 1)) / 2;
    const boxes = Array.from({ length: copies }, (_, i) => ({
      x: left + (i % cols) * (w + 8),
      y: top + Math.floor(i / cols) * (h + 8),
      w,
      h,
    }));
    return { width, height, boxes };
  }
  return [paper, [paper[1], paper[0]]]
    .flatMap(([w, h]) =>
      [1, 2, 4]
        .filter((cols) => cols <= copies)
        .map((cols) => arrange(w, h, cols)),
    )
    .sort((a, b) => b.boxes[0].w - a.boxes[0].w)[0];
}
type Sheet = ReturnType<typeof sheet>;
export function marks(
  page: Sheet,
  line: (x: number, y: number, x2: number, y2: number) => void,
) {
  for (const { x, y, w, h } of page.boxes) {
    for (const dx of [-1, 1])
      for (const dy of [-1, 1]) {
        const a = dx < 0 ? x : x + w,
          b = dy < 0 ? y : y + h;
        line(a + dx, b, a + 3.5 * dx, b);
        line(a, b + dy, a, b + 3.5 * dy);
      }
  }
}
export async function printPDF(
  source: HTMLCanvasElement,
  page: Sheet,
  trim: boolean,
) {
  const { jsPDF } = await import("jspdf");
  const { width, height, boxes } = page;
  const pdf = new jsPDF({
    unit: "mm",
    format: [width, height],
    orientation: width > height ? "landscape" : "portrait",
  });
  const photo = source.toDataURL("image/jpeg", 0.98);
  for (const { x, y, w, h } of boxes)
    pdf.addImage(photo, "JPEG", x, y, w, h, "strip");
  if (trim) {
    pdf.setLineWidth(0.18);
    pdf.setDrawColor(95);
    marks(page, (x, y, x2, y2) => pdf.line(x, y, x2, y2));
  }
  return pdf.output("blob");
}
