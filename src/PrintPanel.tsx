import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { marks, papers, sheet, printPDF } from "./print";
import { Printer } from "lucide-react";
import { saveFile } from "./files";

export default function PrintPanel({
  source,
  saving,
  lock,
}: {
  source: RefObject<HTMLCanvasElement | null>;
  saving: boolean;
  lock: (value: boolean) => void;
}) {
  const [open, toggle] = useState(false);
  const [size, choose] = useState<keyof typeof papers>("4 × 6 in (4R)");
  const [copies, count] = useState(2);
  const [trim, show] = useState(true);
  const [error, report] = useState(false);
  const [saved, setSaved] = useState("");
  const preview = useRef<HTMLCanvasElement>(null);
  // The editor redraws the source in its layout effect. Read it after that commit.
  useLayoutEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => {
      const photo = source.current,
        canvas = preview.current;
      if (!photo || !canvas) return;
      const page = sheet(papers[size], copies, photo.width / photo.height);
      const scale = 640 / Math.max(page.width, page.height);
      canvas.width = Math.round(page.width * scale);
      canvas.height = Math.round(page.height * scale);
      const c = canvas.getContext("2d")!;
      c.scale(scale, scale);
      c.fillStyle = "white";
      c.fillRect(0, 0, page.width + 1, page.height + 1);
      for (const { x, y, w, h } of page.boxes) c.drawImage(photo, x, y, w, h);
      if (trim) {
        c.lineWidth = 1 / scale;
        marks(page, (x, y, x2, y2) => {
          c.moveTo(x, y);
          c.lineTo(x2, y2);
        });
        c.stroke();
      }
    });
    return () => cancelAnimationFrame(id);
  });
  async function download() {
    lock(true);
    report(false);
    setSaved("");
    try {
      const photo = source.current!;
      const page = sheet(papers[size], copies, photo.width / photo.height);
      const blob = await printPDF(photo, page, trim);
      const paper = size === "A4" ? size : size.slice(-3, -1);
      setSaved(await saveFile(blob, `snapbooth-${paper}-${Date.now()}.pdf`));
    } catch {
      report(true);
    } finally {
      lock(false);
    }
  }
  return (
    <details
      className="print-panel"
      onToggle={(e) => toggle(e.currentTarget.open)}
    >
      <summary>
        <Printer />
        <span>
          Print <small>Makes a PDF with cut marks</small>
        </span>
      </summary>
      {open && (
        <fieldset disabled={saving} className="grid gap-3 pb-2">
          <label>
            Paper size{" "}
            <select
              value={size}
              onChange={(e) => choose(e.target.value as keyof typeof papers)}
            >
              {Object.keys(papers).map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            Copies per page{" "}
            <select
              value={copies}
              onChange={(e) => count(Number(e.target.value))}
            >
              {[1, 2, 4].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={trim}
              onChange={(e) => show(e.target.checked)}
            />{" "}
            Cut marks
          </label>
          <canvas ref={preview} aria-label="Print preview" />
          <p className="text-sm">
            Print on the selected paper at actual size (100%). Turn off “Fit to
            page”.
          </p>
          <button className="outlined" onClick={download}>
            {saving ? "Preparing…" : "Save PDF"}
          </button>
          {saved && <p role="status">{saved}</p>}
          {error && (
            <p role="alert">Could not create the PDF. Please try again.</p>
          )}
        </fieldset>
      )}
    </details>
  );
}
