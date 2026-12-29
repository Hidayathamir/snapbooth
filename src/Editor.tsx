import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Download, ImagePlus, Share2 } from "lucide-react";
import PrintPanel from "./PrintPanel";
import VideoPanel from "./VideoPanel";
import StickerLayer from "./StickerLayer";
import { saveFile, shareFile } from "./files";
import { readSticker, type Shot } from "./session";
import { filters, type Border } from "./strip";
import {
  captionColors,
  captionHeight,
  decorate,
  layer,
  place,
  previews,
  templates,
  layouts,
  defaults,
  emojis,
  groups,
  stickers,
  type Placed,
  type Sticker,
  type Options,
} from "./composition";
import { fonts, loadFonts, type Font } from "./fonts";
import { corners as shapes, type Corners } from "./look";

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

const tabNames = ["Template", "Text", "Photo", "Stickers", "More"] as const;
type Tab = (typeof tabNames)[number];

export default function Editor({
  shots,
  originals,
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
  originals: Shot[];
  onBack: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const section = useRef<HTMLElement>(null);
  // On a phone, start at the picture, so more of the choices are visible.
  useEffect(() => {
    if (!matchMedia("(max-width: 760px)").matches) return;
    section.current?.scrollIntoView();
    return () => scrollTo(0, 0);
  }, []);
  const {
    template,
    date,
    layout,
    caption,
    stickers: selected,
    filter,
    border,
    title,
    subtitle,
    paper,
    ink,
    corners,
  } = options;
  // Draw again when the fonts for the current text are ready.
  const [ready, setReady] = useState("");
  const texts = `${caption}${title ?? ""}${subtitle ?? ""} `;
  useEffect(() => {
    let old = false;
    void loadFonts(texts).then(() => {
      if (!old) setReady(texts);
    });
    return () => {
      old = true;
    };
  }, [texts]);
  const thumbs = useMemo(
    () => (ready ? previews(shots, date) : []),
    [shots, date, !ready],
  );
  const base = useRef<HTMLCanvasElement>(null);
  const [active, activate] = useState(-1);
  const sticker = selected[active] as Placed | undefined;
  function change(index: number, patch: Partial<Placed>) {
    update(
      {
        stickers: selected.map((s, i) =>
          i === index ? { ...s, ...patch } : s,
        ),
      },
      `sticker-${index}-${Object.keys(patch)}`,
    );
  }
  function add(name: Sticker, picture?: HTMLCanvasElement) {
    const { width, height } = canvas.current!;
    const bottom = height - (caption.trim() ? captionHeight : 0);
    const placed = place(name, selected.length, width, bottom);
    placed.y *= bottom / height;
    // A photo needs more space than a symbol.
    if (picture) Object.assign(placed, { picture, scale: 2.5, angle: 0 });
    update({ stickers: [...selected, placed] });
    activate(selected.length);
  }
  const [unreadable, setUnreadable] = useState(false);
  async function addPicture(file: File) {
    lock(true);
    setUnreadable(false);
    try {
      add("Picture", await readSticker(file));
    } catch {
      setUnreadable(true);
    } finally {
      lock(false);
    }
  }
  const [group, showGroup] = useState("All");
  const [tab, setTab] = useState<Tab>("Template");
  function openTab(name: Tab) {
    setTab(name);
    if (name !== "Stickers") activate(-1);
  }
  const panel = (name: Tab) => ({
    id: `panel-${name}`,
    role: "tabpanel",
    "aria-labelledby": `tab-${name}`,
    hidden: tab !== name,
  });
  const [failed, report] = useState<"png" | "gif" | null>(null);
  const [shareError, setShareError] = useState(false);
  const [saved, setSaved] = useState("");
  function png() {
    return new Promise<Blob>((resolve, reject) =>
      canvas.current!.toBlob(
        (blob) => (blob ? resolve(blob) : reject(Error("Encoding failed"))),
        "image/png",
      ),
    );
  }
  async function share() {
    lock(true);
    setShareError(false);
    setSaved("");
    report(null);
    try {
      const name = `snapbooth-${Date.now()}.png`;
      if (!(await shareFile(await png(), name))) setShareError(true);
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError"))
        setShareError(true);
    } finally {
      lock(false);
    }
  }
  useLayoutEffect(() => {
    const drawn = layer(shots, {
      template,
      date,
      filter,
      border,
      layout,
      title,
      subtitle,
      paper,
      ink,
      corners,
    });
    base.current = drawn;
    return () => {
      drawn.width = 0;
    };
  }, [
    shots,
    template,
    date,
    filter,
    border,
    layout,
    title,
    subtitle,
    paper,
    ink,
    corners,
    ready,
  ]);
  // Moving a sticker redraws only this layer.
  useLayoutEffect(() => {
    decorate(canvas.current!, base.current!, options);
  }, [shots, options, ready]);
  async function download(format: "png" | "gif") {
    lock(true);
    setSaved("");
    setShareError(false);
    try {
      const blob =
        format === "gif"
          ? await (await import("./animation")).animation(shots, options)
          : await png();
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      const folder = await saveFile(blob, `snapbooth-${timestamp}.${format}`);
      setSaved(folder || (format === "png" ? "Photo saved." : "GIF saved."));
      report(null);
    } catch {
      report(format);
    } finally {
      lock(false);
    }
  }
  return (
    <section className="booth editor" ref={section}>
      <div className="print-preview">
        <div className="stage">
          <canvas ref={canvas} aria-label="Finished photo strip" />
          <StickerLayer
            canvas={canvas}
            stickers={selected}
            active={active}
            disabled={saving}
            select={(index) => {
              setTab("Stickers");
              activate(index);
            }}
            change={change}
          />
        </div>
      </div>
      <div>
        <button disabled={saving} onClick={onBack}>
          <ArrowLeft />
          Back to photos
        </button>
        <div className="tabs" role="tablist" aria-label="Customize">
          {tabNames.map((name, i) => (
            <button
              key={name}
              id={`tab-${name}`}
              role="tab"
              aria-selected={tab === name}
              aria-controls={`panel-${name}`}
              tabIndex={tab === name ? 0 : -1}
              onClick={() => openTab(name)}
              onKeyDown={(e) => {
                const step =
                  Number(e.key === "ArrowRight") -
                  Number(e.key === "ArrowLeft");
                if (!step) return;
                const count = tabNames.length;
                const next = tabNames[(i + step + count) % count];
                openTab(next);
                document.getElementById(`tab-${next}`)?.focus();
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <div {...panel("Template")}>
          <h2>Template</h2>
          <div role="group" aria-label="Template groups" className="text-sm">
            {Object.keys(groups).map((name) => (
              <button
                key={name}
                aria-pressed={group === name}
                onClick={() => showGroup(name)}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="template-grid grid grid-cols-2 gap-1 text-sm">
            {groups[group].map((name) => (
              <button
                key={name}
                disabled={saving}
                aria-pressed={template === name}
                onClick={() => {
                  // Each template starts with its own colors.
                  if (template !== name)
                    update({
                      template: name,
                      paper: undefined,
                      ink: undefined,
                    });
                }}
              >
                <img
                  alt=""
                  src={thumbs[templates.indexOf(name)]}
                  width="36"
                  height="64"
                />
                {name}
              </button>
            ))}
          </div>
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
          {template !== "Classic" && (
            <>
              <h2>Template colors</h2>
              <div className="flex flex-wrap items-center gap-3 justify-center md:justify-start">
                {(
                  [
                    ["Background", "paper"],
                    ["Text", "ink"],
                  ] as const
                ).map(([label, key]) => (
                  <label
                    key={key}
                    className="inline-flex items-center gap-2 cursor-pointer"
                  >
                    <input
                      type="color"
                      aria-label={`Template ${label.toLowerCase()} color`}
                      className="size-11 cursor-pointer"
                      disabled={saving}
                      value={options[key] ?? defaults(template)[key]}
                      onChange={(e) => update({ [key]: e.target.value }, key)}
                    />
                    {label}
                  </label>
                ))}
                {(options.paper || options.ink) && (
                  <button
                    className="secondary"
                    disabled={saving}
                    onClick={() => update({ paper: undefined, ink: undefined })}
                  >
                    Reset colors
                  </button>
                )}
              </div>
            </>
          )}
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
        </div>
        <div {...panel("Text")}>
          {template !== "Classic" && (
            <>
              <h2>Template text</h2>
              <input
                className="w-full rounded-xl p-3 border"
                aria-label="Title"
                placeholder={defaults(template).title}
                maxLength={32}
                value={options.title ?? ""}
                disabled={saving}
                onChange={(e) => update({ title: e.target.value }, "title")}
              />
              <input
                className="w-full rounded-xl p-3 border mt-2"
                aria-label="Subtitle"
                placeholder={defaults(template).subtitle}
                maxLength={40}
                value={options.subtitle ?? ""}
                disabled={saving}
                onChange={(e) =>
                  update({ subtitle: e.target.value }, "subtitle")
                }
              />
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
          {caption.trim() && (
            <>
              <div className="mt-2">
                {(Object.keys(fonts) as Font[]).map((name) => (
                  <button
                    key={name}
                    disabled={saving}
                    aria-pressed={(options.font ?? "Lobster") === name}
                    style={{ fontFamily: fonts[name] }}
                    onClick={() => update({ font: name })}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3 mt-2 justify-center md:justify-start">
                {(
                  [
                    ["background", "captionPaper", captionColors.paper],
                    ["text", "captionColor", captionColors.text],
                  ] as const
                ).map(([label, key, normal]) => (
                  <label
                    key={key}
                    className="inline-flex items-center gap-2 cursor-pointer"
                  >
                    <input
                      type="color"
                      aria-label={`Caption ${label} color`}
                      className="size-11 cursor-pointer"
                      disabled={saving}
                      value={options[key] ?? normal}
                      onChange={(e) => update({ [key]: e.target.value }, key)}
                    />
                    Caption {label}
                  </label>
                ))}
              </div>
            </>
          )}
        </div>
        <div {...panel("Photo")}>
          <h2>Filter</h2>
          {filters.map((name) => (
            <button
              key={name}
              disabled={saving}
              aria-pressed={filter === name}
              onClick={() => update({ filter: name })}
            >
              {name}
            </button>
          ))}
          <h2>Photo corners</h2>
          {(Object.keys(shapes) as Corners[]).map((name) => (
            <button
              key={name}
              disabled={saving}
              aria-pressed={(corners ?? "Square") === name}
              onClick={() => update({ corners: name })}
            >
              {name}
            </button>
          ))}
        </div>
        <div {...panel("Stickers")}>
          <h2>Stickers</h2>
          {Object.entries({ ...stickers, ...emojis }).map(([name, symbol]) => (
            <button
              key={name}
              className="add-sticker"
              title={`Add ${name}`}
              aria-label={`Add ${name}`}
              disabled={saving || selected.length >= 20}
              onClick={() => add(name as Sticker)}
            >
              <span className="text-2xl">{symbol}</span>
            </button>
          ))}
          <input
            hidden
            type="file"
            accept="image/*"
            aria-label="Sticker picture"
            ref={file}
            onChange={(e) => {
              const picture = e.target.files?.[0];
              e.target.value = "";
              if (picture) void addPicture(picture);
            }}
          />
          <button
            className="add-sticker"
            disabled={saving || selected.length >= 20}
            onClick={() => file.current?.click()}
          >
            <ImagePlus />
            Your picture
          </button>
          {unreadable && (
            <p role="alert">Could not read the picture. Try a JPG or PNG.</p>
          )}
          {sticker ? (
            <div className="sticker-tools">
              <label>
                Size
                <input
                  type="range"
                  aria-label="Sticker size"
                  min={0.5}
                  max={4}
                  step={0.05}
                  disabled={saving}
                  value={sticker.scale}
                  onChange={(e) =>
                    change(active, { scale: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                Rotate
                <input
                  type="range"
                  aria-label="Sticker rotation"
                  min={-180}
                  max={180}
                  disabled={saving}
                  value={sticker.angle}
                  onChange={(e) =>
                    change(active, { angle: Number(e.target.value) })
                  }
                />
              </label>
              <button
                className="secondary"
                disabled={saving}
                onClick={() => {
                  update({ stickers: selected.filter((_, i) => i !== active) });
                  activate(-1);
                }}
              >
                Remove sticker
              </button>
              <button disabled={saving} onClick={() => activate(-1)}>
                Done
              </button>
            </div>
          ) : (
            <p className="text-sm">
              {selected.length
                ? "Tap a sticker on the picture to move or change it."
                : "Add a sticker, then drag it on the picture."}
            </p>
          )}
        </div>
        <div {...panel("More")}>
          <VideoPanel
            shots={originals}
            options={options}
            saving={saving}
            lock={lock}
          />
          <h2>GIF</h2>
          <button
            className="secondary"
            disabled={saving}
            onClick={() => download("gif")}
          >
            {failed === "gif" ? "Retry GIF" : "Save GIF"}
          </button>
          <p className="text-sm mt-2">
            The GIF shows the photos one at a time.
          </p>
          <PrintPanel source={canvas} saving={saving} lock={lock} />
        </div>
        <div className="save-bar">
          {saved && <p role="status">{saved}</p>}
          {failed && <p role="alert">Could not save. Try again.</p>}
          {shareError && (
            <p role="status">
              File sharing is unavailable. Tap Save photo, then attach the photo
              in WhatsApp.
            </p>
          )}
          <button
            className="primary"
            disabled={saving}
            onClick={() => download("png")}
          >
            <Download />
            {saving ? "Working…" : failed === "png" ? "Retry" : "Save photo"}
          </button>
          <button className="secondary" disabled={saving} onClick={share}>
            <Share2 /> Share
          </button>
        </div>
      </div>
    </section>
  );
}
