import { useState } from "react";
import { crop, frame, type Shot } from "./session";

type Props = {
  slots: (Shot | null)[];
  active: number;
  count: number;
  busy: boolean;
  lock: (value: boolean) => void;
  report: (value: string) => void;
  update: (slots: (Shot | null)[]) => void;
};
const scenes = {
  Beach: "./beach.jpg",
  Lake: "./lake.jpg",
  Flowers: "./flowers.jpg",
};
async function readPicture(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return frame(img).image;
}
export default function BackgroundPicker({
  slots,
  active,
  count,
  busy,
  lock,
  report,
  update,
}: Props) {
  const [all, setAll] = useState(false);
  const bg = slots[active]?.background;
  const [color, setColor] = useState("#b3dbf7");
  const [progress, status] = useState("");
  async function apply(name: string, file?: File) {
    lock(true);
    report("");
    status("Preparing background…");
    const url = file ? URL.createObjectURL(file) : undefined;
    try {
      const path = url ?? scenes[name as keyof typeof scenes];
      const picture = path ? await readPicture(path) : undefined;
      const engine = name === "Original" ? null : await import("./segment");
      const next = [...slots];
      for (let i = 0; i < count; i++) {
        const shot = slots[i];
        if (!shot || (!all && active !== i)) continue;
        status(`Processing photo ${i + 1}…`);
        await new Promise((resolve) => setTimeout(resolve, 20));
        const background = engine
          ? {
              name,
              picture,
              color: name === "Color" ? color : undefined,
              mask: await engine.personMask(shot.source),
            }
          : undefined;
        next[i] = crop(
          shot.source,
          shot.zoom,
          shot.x,
          shot.y,
          background,
          shot.adjustments,
        );
      }
      update(next);
    } catch (error) {
      report(
        error instanceof Error && error.message === "No person detected"
          ? "No person found in a photo. Try a brighter portrait or apply to one photo."
          : "Could not change the background. Try a JPG or PNG, or use a browser with WebGL enabled.",
      );
    } finally {
      if (url) URL.revokeObjectURL(url);
      status("");
      lock(false);
    }
  }
  return (
    <details className="backdrops">
      <summary>Photo background · {bg?.name ?? "Original"}</summary>
      <fieldset disabled={busy}>
        <label className="flex gap-2 items-center min-h-11">
          <input
            type="checkbox"
            checked={all}
            onChange={(e) => setAll(e.target.checked)}
          />
          Apply to all photos in this strip
        </label>
        <div className="flex flex-wrap gap-2">
          {["Original", "Blur", ...Object.keys(scenes)].map((name) => (
            <button
              key={name}
              aria-pressed={(bg?.name ?? "Original") === name}
              onClick={() => apply(name)}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 items-center mt-2">
          <input
            aria-label="Background color"
            type="color"
            className="size-11"
            value={color}
            onChange={(e) => setColor(e.target.value)}
          />
          <button onClick={() => apply("Color")}>Apply color</button>
          <label className="relative overflow-hidden">
            Use my image
            <input
              aria-label="Upload background"
              type="file"
              accept="image/*"
              className="absolute inset-0 opacity-0 cursor-pointer"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) apply("Custom", file);
              }}
            />
          </label>
        </div>
      </fieldset>
      <p role="status" className="text-sm mt-2">
        {progress ||
          "Photos stay on your device. The first change may take a few seconds."}
      </p>
    </details>
  );
}
