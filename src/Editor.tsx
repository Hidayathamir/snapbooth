import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Download } from "lucide-react";
import PrintPanel from "./PrintPanel";
import { type Border } from "./strip";
import {
  compose,
  previews,
  templates,
  layouts,
  stickers,
  type Sticker,
  type Options,
} from "./composition";

const colors = {
  White: "#ffffff",
  Black: "#000000",
  Cream: "#ffe6bb",
  Rose: "#ffb3c6",
  Lavender: "#cbbaff",
  Sky: "#99d9ff",
  Mint: "#97e6c8",
  Cherry: "#b51e39",
} as const;

export default function Editor({
  shots,
  onBack,
  options,
  update,
  saving,
  lock,
}: {
  options: Options;
  update: (patch: Partial<Options>, group?: string) => void;
  saving: boolean;
  lock: (saving: boolean) => void;
  shots: HTMLCanvasElement[];
  onBack: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const {
    template,
    date,
    layout,
    caption,
    stickers: selected,
    filter,
    border,
  } = options;
  const thumbs = useMemo(() => previews(shots, date), [shots, date]);
  function setSelected(stickers: Sticker[]) {
    update({ stickers });
  }
  const [failed, report] = useState<"png" | "gif" | null>(null);
  useLayoutEffect(() => {
    compose(canvas.current!, shots, {
      template,
      date,
      filter,
      border,
      layout,
      caption,
      stickers: selected,
    });
  }, [shots, border, filter, template, date, layout, caption, selected]);
  async function download(format: "png" | "gif") {
    lock(true);
    try {
      const blob =
        format === "gif"
          ? await (
              await import("./animation")
            ).animation(shots, {
              template,
              date,
              filter,
              border,
              layout,
              caption,
              stickers: selected,
            })
          : await new Promise<Blob | null>((resolve) =>
              canvas.current!.toBlob(resolve, "image/png"),
            );
      if (!blob) throw Error("Encoding failed");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      link.download = `snapbooth-${timestamp}.${format}`;
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      link.click();
      report(null);
    } catch {
      report(format);
    } finally {
      lock(false);
    }
  }
  return (
    <section className="booth editor">
      <div className="print-preview">
        <canvas ref={canvas} aria-label="Finished photo strip" />
      </div>
      <div>
        <button disabled={saving} onClick={onBack}>
          <ArrowLeft />
          Back to photos
        </button>
        <h2>Layout</h2>
        {layouts.map((name) => (
          <button
            key={name}
            disabled={saving}
            aria-pressed={layout === name}
            onClick={() => update({ layout: name })}
          >
            {name}
          </button>
        ))}
        <h2>Template</h2>
        <div className="template-grid grid grid-cols-2 gap-1 text-sm">
          {templates.map((name, i) => (
            <button
              key={name}
              disabled={saving}
              aria-pressed={template === name}
              onClick={() => update({ template: name })}
            >
              <img alt="" src={thumbs[i]} width="36" height="64" />
              {name}
            </button>
          ))}
        </div>
        <h2>Filter</h2>
        {(["Original", "Monochrome", "Warm"] as const).map((name) => (
          <button
            key={name}
            disabled={saving}
            aria-pressed={filter === name}
            onClick={() => update({ filter: name })}
          >
            {name}
          </button>
        ))}
        {template === "Classic" && (
          <>
            <h2>Strip background</h2>
            <div className="flex flex-wrap justify-center md:justify-start">
              {Object.entries(colors).map(([name, color]) => (
                <button
                  key={name}
                  disabled={saving}
                  aria-label={name}
                  title={name}
                  aria-pressed={border === color}
                  onClick={() => update({ border: color })}
                  className="swatch"
                >
                  <span style={{ backgroundColor: color }} />
                </button>
              ))}
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="color"
                className="size-11 cursor-pointer"
                disabled={saving}
                value={border}
                onChange={(e) =>
                  update({ border: e.target.value as Border }, "border")
                }
              />
              Custom color
            </label>
          </>
        )}
        <h2>Caption</h2>
        <input
          className="w-full rounded-xl p-3 border"
          aria-label="Caption"
          placeholder="Names, date or a short message"
          maxLength={65}
          value={caption}
          disabled={saving}
          onChange={(e) => update({ caption: e.target.value }, "caption")}
        />
        <h2>Stickers</h2>
        {(Object.keys(stickers) as Sticker[]).map((name) => (
          <button
            key={name}
            title={name}
            aria-label={name}
            disabled={saving}
            aria-pressed={selected.includes(name)}
            onClick={() =>
              setSelected(
                selected.includes(name)
                  ? selected.filter((s) => s !== name)
                  : [...selected, name],
              )
            }
          >
            <span className="text-2xl">{stickers[name]}</span>
          </button>
        ))}
        <div className="flex gap-3 flex-wrap mt-6">
          <button
            className="primary"
            disabled={saving}
            onClick={() => download("png")}
          >
            <Download />
            {saving ? "Saving…" : failed === "png" ? "Retry" : "Download PNG"}
          </button>
          <button
            className="secondary"
            disabled={saving}
            onClick={() => download("gif")}
          >
            {failed === "gif" ? "Retry GIF" : "Download GIF"}
          </button>
        </div>
        <p className="text-sm mt-3">
          GIFs loop through the photos one at a time.
        </p>
        {failed && <p role="alert">Could not save the strip. Try again.</p>}
        <PrintPanel source={canvas} saving={saving} lock={lock} />
      </div>
    </section>
  );
}
