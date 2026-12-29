import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  Check,
  Download,
  Film,
  ImagePlus,
  LayoutGrid,
  LayoutTemplate,
  Plus,
  Share2,
  Sticker as StickerIcon,
  SwatchBook,
  Trash2,
  Type,
} from "lucide-react";
import PrintPanel from "./PrintPanel";
import VideoPanel from "./VideoPanel";
import StickerLayer from "./StickerLayer";
import { saveFile, shareFile } from "./files";
import { readSticker, type Shot } from "./session";
import { filterPreviews, filters, type Border } from "./strip";
import type { Drafts } from "./drafts";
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

const tabs = {
  Template: <LayoutTemplate />,
  Layout: <LayoutGrid />,
  Text: <Type />,
  Filter: <SwatchBook />,
  Stickers: <StickerIcon />,
};
const tabNames = Object.keys(tabs) as Tab[];
type Tab = keyof typeof tabs;

export default function Editor({
  shots,
  originals,
  options,
  update,
  saving,
  lock,
  say,
  done,
  finish,
  drafts,
  restart,
}: {
  options: Options;
  update: (patch: Partial<Options>, group?: string) => void;
  saving: boolean;
  lock: (saving: boolean) => void;
  shots: HTMLCanvasElement[];
  originals: Shot[];
  say: (message: string) => void;
  /** Shows the finished strip and the ways to save it. */
  done: boolean;
  finish: () => void;
  drafts: Drafts;
  restart: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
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
  const looks = useMemo(() => filterPreviews(shots[0]), [shots]);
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
  const [saved, setSaved] = useState(false);
  // A change makes the last saved photo old.
  useEffect(() => {
    setSaved(false);
    if (done) activate(-1);
  }, [options, shots, done]);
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
    setShareError(false);
    try {
      const blob =
        format === "gif"
          ? await (await import("./animation")).animation(shots, options)
          : await png();
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      const folder = await saveFile(blob, `snapbooth-${timestamp}.${format}`);
      say(folder || (format === "png" ? "Photo saved." : "GIF saved."));
      if (format === "png") setSaved(true);
      report(null);
    } catch {
      report(format);
    } finally {
      lock(false);
    }
  }
  const color = (
    label: string,
    name: string,
    value: string,
    set: (color: string) => void,
  ) => (
    <label className="color">
      <input
        type="color"
        aria-label={name}
        disabled={saving}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
      {label}
    </label>
  );
  return (
    <section className={done ? "finish" : "decorate"}>
      <div className="stage-area">
        <div className="stage">
          <canvas ref={canvas} aria-label="Finished photo strip" />
          {!done && (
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
          )}
        </div>
      </div>
      {done ? (
        <div className="ways">
          <div className="save-main">
            <button
              className="primary big"
              disabled={saving}
              onClick={() => download("png")}
            >
              {saved ? <Check /> : <Download />}
              {saving
                ? "Working…"
                : failed === "png"
                  ? "Try again"
                  : saved
                    ? "Photo saved"
                    : "Save photo"}
            </button>
            <button className="outlined big" disabled={saving} onClick={share}>
              <Share2 /> Share
            </button>
          </div>
          {failed && <p role="alert">Could not save. Try again.</p>}
          {shareError && (
            <p role="alert">
              File sharing is not available here. Tap Save photo, then attach
              the photo in WhatsApp.
            </p>
          )}
          <VideoPanel
            shots={originals}
            options={options}
            saving={saving}
            lock={lock}
          />
          <div className="more">
            <button disabled={saving} onClick={() => download("gif")}>
              <Film />
              <span>
                Save GIF <small>Shows the photos one at a time</small>
              </span>
            </button>
            <button disabled={saving} onClick={() => drafts.save(false)}>
              <Bookmark />
              <span>
                {drafts.current ? "Save changes to draft" : "Save draft"}{" "}
                <small>
                  {drafts.current?.name ?? "Keep it here to edit it later"}
                </small>
              </span>
            </button>
            {drafts.current && (
              <button disabled={saving} onClick={() => drafts.save(true)}>
                <Bookmark />
                <span>
                  Save as new draft <small>Keeps the old draft too</small>
                </span>
              </button>
            )}
            <PrintPanel source={canvas} saving={saving} lock={lock} />
            <button disabled={saving} onClick={restart}>
              <Plus />
              <span>
                New strip <small>Start again with new photos</small>
              </span>
            </button>
          </div>
        </div>
      ) : (
        <div className="tools">
          <div className="tabs" role="tablist" aria-label="Decorate">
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
                  const next =
                    tabNames[(i + step + tabNames.length) % tabNames.length];
                  openTab(next);
                  document.getElementById(`tab-${next}`)?.focus();
                }}
              >
                {tabs[name]}
                {name}
              </button>
            ))}
          </div>
          <div className="panels">
            <div {...panel("Template")}>
              <div className="chips" role="group" aria-label="Template groups">
                {Object.keys(groups).map((name) => (
                  <button
                    key={name}
                    className="chip"
                    aria-pressed={group === name}
                    onClick={() => showGroup(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <div className="cards template-grid" key={group}>
                {groups[group].map((name) => (
                  <button
                    key={name}
                    className="card"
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
                      width="58"
                      height="102"
                    />
                    {name}
                  </button>
                ))}
              </div>
              {template === "Classic" ? (
                <div className="line" role="group" aria-label="Strip color">
                  {Object.entries(colors).map(([name, value]) => (
                    <button
                      key={name}
                      disabled={saving}
                      aria-label={name}
                      title={name}
                      aria-pressed={border === value}
                      onClick={() => update({ border: value })}
                      className="swatch"
                      style={{ backgroundColor: value }}
                    />
                  ))}
                  {color("Your color", "Strip color", border, (value) =>
                    update({ border: value as Border }, "border"),
                  )}
                </div>
              ) : (
                <div className="line">
                  {color(
                    "Background",
                    "Template background color",
                    paper ?? defaults(template).paper,
                    (value) => update({ paper: value }, "paper"),
                  )}
                  {color(
                    "Text",
                    "Template text color",
                    ink ?? defaults(template).ink,
                    (value) => update({ ink: value }, "ink"),
                  )}
                  {(paper || ink) && (
                    <button
                      className="chip"
                      disabled={saving}
                      onClick={() =>
                        update({ paper: undefined, ink: undefined })
                      }
                    >
                      Reset colors
                    </button>
                  )}
                </div>
              )}
            </div>
            <div {...panel("Layout")}>
              <div className="cards" role="group" aria-label="Layout">
                {layouts.map((name) => (
                  <button
                    key={name}
                    className="card"
                    disabled={saving}
                    aria-pressed={layout === name}
                    onClick={() => update({ layout: name })}
                  >
                    <span
                      className={`shape ${name.toLowerCase()}`}
                      aria-hidden="true"
                    >
                      {shots.map((_, i) => (
                        <i key={i} />
                      ))}
                    </span>
                    {name}
                  </button>
                ))}
              </div>
              <h2>Photo corners</h2>
              <div className="chips">
                {(Object.keys(shapes) as Corners[]).map((name) => (
                  <button
                    key={name}
                    className="chip"
                    disabled={saving}
                    aria-pressed={(corners ?? "Square") === name}
                    onClick={() => update({ corners: name })}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
            <div {...panel("Text")}>
              {template !== "Classic" && (
                <>
                  <label className="field">
                    Title
                    <input
                      aria-label="Title"
                      placeholder={defaults(template).title}
                      maxLength={32}
                      value={title ?? ""}
                      disabled={saving}
                      onChange={(e) =>
                        update({ title: e.target.value }, "title")
                      }
                    />
                  </label>
                  <label className="field">
                    Subtitle
                    <input
                      aria-label="Subtitle"
                      placeholder={defaults(template).subtitle}
                      maxLength={40}
                      value={subtitle ?? ""}
                      disabled={saving}
                      onChange={(e) =>
                        update({ subtitle: e.target.value }, "subtitle")
                      }
                    />
                  </label>
                </>
              )}
              <label className="field">
                Caption
                <input
                  aria-label="Caption"
                  placeholder="Names, date or a short message"
                  maxLength={65}
                  value={caption}
                  disabled={saving}
                  onChange={(e) =>
                    update({ caption: e.target.value }, "caption")
                  }
                />
              </label>
              {caption.trim() && (
                <>
                  <div className="chips" role="group" aria-label="Caption font">
                    {(Object.keys(fonts) as Font[]).map((name) => (
                      <button
                        key={name}
                        className="chip"
                        disabled={saving}
                        aria-pressed={(options.font ?? "Lobster") === name}
                        style={{ fontFamily: fonts[name] }}
                        onClick={() => update({ font: name })}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                  <div className="line">
                    {color(
                      "Background",
                      "Caption background color",
                      options.captionPaper ?? captionColors.paper,
                      (value) =>
                        update({ captionPaper: value }, "captionPaper"),
                    )}
                    {color(
                      "Text",
                      "Caption text color",
                      options.captionColor ?? captionColors.text,
                      (value) =>
                        update({ captionColor: value }, "captionColor"),
                    )}
                  </div>
                </>
              )}
            </div>
            <div {...panel("Filter")}>
              <div className="cards" role="group" aria-label="Filter">
                {filters.map((name, i) => (
                  <button
                    key={name}
                    className="card"
                    disabled={saving}
                    aria-pressed={filter === name}
                    onClick={() => update({ filter: name })}
                  >
                    <img alt="" src={looks[i]} width="92" height="69" />
                    {name}
                  </button>
                ))}
              </div>
            </div>
            <div {...panel("Stickers")}>
              {sticker && (
                <div className="sticker-tools">
                  <label className="slider">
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
                  <label className="slider">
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
                    className="chip"
                    disabled={saving}
                    onClick={() => {
                      update({
                        stickers: selected.filter((_, i) => i !== active),
                      });
                      activate(-1);
                    }}
                  >
                    <Trash2 /> Remove sticker
                  </button>
                  <button
                    className="chip"
                    disabled={saving}
                    onClick={() => activate(-1)}
                  >
                    <Check /> Done
                  </button>
                </div>
              )}
              {!sticker && (
                <p>
                  {selected.length
                    ? "Tap a sticker on the picture to move or change it."
                    : "Tap a sticker to add it, then drag it on the picture."}
                </p>
              )}
              {unreadable && (
                <p role="alert">
                  Could not read the picture. Try a JPG or PNG.
                </p>
              )}
              <div className="sticker-grid">
                <button
                  className="chip"
                  disabled={saving || selected.length >= 20}
                  onClick={() => file.current?.click()}
                >
                  <ImagePlus /> Your picture
                </button>
                {Object.entries({ ...stickers, ...emojis }).map(
                  ([name, symbol]) => (
                    <button
                      key={name}
                      title={`Add ${name}`}
                      aria-label={`Add ${name}`}
                      disabled={saving || selected.length >= 20}
                      onClick={() => add(name as Sticker)}
                    >
                      {symbol}
                    </button>
                  ),
                )}
              </div>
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
            </div>
          </div>
          <div className="action-bar">
            <button className="primary" disabled={saving} onClick={finish}>
              Save & share <ArrowRight />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
