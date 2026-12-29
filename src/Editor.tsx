import { useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, Download } from "lucide-react";
import { paint, type Border, type Filter } from "./strip";

export default function Editor({
  shots,
  onBack,
}: {
  shots: HTMLCanvasElement[];
  onBack: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [filter, choose] = useState<Filter>("Original");
  const [border, change] = useState<Border>("White");
  const [failed, report] = useState(false);
  const [saving, lock] = useState(false);
  useLayoutEffect(() => {
    paint(canvas.current!, shots, border, filter);
  }, [shots, border, filter]);
  async function download() {
    lock(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.current!.toBlob(resolve, "image/png"),
      );
      if (!blob) throw Error("Encoding failed");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "snapbooth.png";
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      link.click();
      report(false);
    } catch {
      report(true);
    } finally {
      lock(false);
    }
  }
  return (
    <section className="booth editor">
      <canvas ref={canvas} aria-label="Finished photo strip" />
      <div>
        <button disabled={saving} onClick={onBack}>
          <ArrowLeft />
          Back to photos
        </button>
        <h2>Filter</h2>
        {(["Original", "Monochrome", "Warm"] as const).map((name) => (
          <button
            key={name}
            disabled={saving}
            aria-pressed={filter === name}
            onClick={() => choose(name)}
          >
            {name}
          </button>
        ))}
        <h2>Frame</h2>
        {(["White", "Black"] as const).map((name) => (
          <button
            key={name}
            disabled={saving}
            aria-pressed={border === name}
            onClick={() => change(name)}
          >
            {name}
          </button>
        ))}
        <button className="primary mt-6" disabled={saving} onClick={download}>
          <Download />
          {saving ? "Saving…" : failed ? "Retry" : "Download PNG"}
        </button>
        {failed && <p role="alert">Could not save the strip. Try again.</p>}
      </div>
    </section>
  );
}
