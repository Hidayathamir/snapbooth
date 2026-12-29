import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Camera as Lens,
  RotateCcw,
  ShieldCheck,
  Timer,
  Upload,
} from "lucide-react";
import { crop, frame, neutral, replace, type Shot } from "./session";
import Camera from "./Camera";
import Viewfinder from "./Viewfinder";
import Editor from "./Editor";
import BackgroundPicker from "./BackgroundPicker";
import { useHistory } from "./history";
import DraftTools from "./DraftTools";
import { getClip } from "./clip";
import { clearSession, useAutosave } from "./autosave";
import { isApp } from "./files";

function Photo({ shot }: { shot: HTMLCanvasElement }) {
  return (
    <canvas
      width="1080"
      height="810"
      className="absolute inset-0 size-full object-cover"
      ref={(node) => {
        node?.getContext("2d")?.drawImage(shot, 0, 0);
      }}
    />
  );
}
export default function App() {
  const [generation, reset] = useState(0);
  return (
    <main>
      <header>
        <span>✦</span>
        <h1>Snapbooth</h1>
        <span>✦</span>
      </header>
      <Booth
        key={generation}
        reset={() => {
          // Reset also removes the auto-saved photos from the device.
          if (isApp) void clearSession().catch(() => {});
          reset(generation + 1);
        }}
      />
      <footer>
        <ShieldCheck size={17} />
        Your photos stay on this device · v{__VERSION__}
      </footer>
    </main>
  );
}
function Booth({ reset }: { reset: () => void }) {
  const { history, update, separate, step, tag } = useHistory();
  const { slots, count, options } = history.present;
  function setSlots(next: (Shot | null)[], group = "") {
    update({ slots: next }, group);
  }
  const [storing, store] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [active, select] = useState(0);
  const [camera, open] = useState(false);
  const [duration, setDuration] = useState(3);
  const [rear, setRear] = useState(false);
  const [filming, film] = useState(false);
  const fallback = useCallback(() => {
    setRear(false);
    report("Back camera unavailable. Using the front camera.");
  }, []);
  const [busy, lock] = useState(false);
  const [error, report] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const shots = slots.slice(0, count);
  const [editing, edit] = useState(false);
  const photos = useMemo(
    () => slots.slice(0, count).flatMap((s) => (s ? [s.image] : [])),
    [slots, count],
  );
  const autosave = useAutosave(history.present, active, editing);
  const current = shots[active];
  const [drop, setDrop] = useState<number | null>(null);
  const moved = useRef(false);
  function move(from: number, to: number) {
    if (busy || camera || to === from || to < 0 || to >= count) return;
    const next = [...slots];
    next.splice(to, 0, next.splice(from, 1)[0]);
    setSlots(next);
    select(to);
  }
  function tune(values: typeof neutral) {
    if (current)
      setSlots(
        replace(
          slots,
          active,
          crop(
            current.source,
            current.zoom,
            current.x,
            current.y,
            current.background,
            values,
          ),
        ),
        "tone",
      );
  }
  const ratio = current
    ? (current.source.width * 0.75) / current.source.height
    : 1;
  const fit = Math.min(ratio, 1 / ratio);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  function adjust(zoom: number, x = 0, y = 0) {
    if (current && !busy)
      setSlots(
        replace(
          slots,
          active,
          crop(
            current.source,
            zoom,
            x,
            y,
            current.background,
            current.adjustments,
          ),
        ),
        "crop",
      );
  }
  const fail = useCallback(() => {
    open(false);
    lock(false);
    report("Camera unavailable. Check permissions or upload a photo.");
  }, []);
  function save(shot: Shot) {
    const next = replace(slots, active, shot);
    setSlots(next);
    const empty = next.slice(0, count).indexOf(null);
    if (empty >= 0) select(empty);
    else open(false);
  }
  async function upload(files: File[]) {
    const targets = [
      active,
      ...shots.flatMap((shot, i) => (!shot && i !== active ? [i] : [])),
    ];
    if (files.length > targets.length) {
      report(
        `Choose up to ${targets.length} photo(s), or reset the strip first.`,
      );
      return;
    }
    lock(true);
    open(false);
    report("");
    const next = [...slots];
    try {
      for (const [i, file] of files.entries()) {
        const url = URL.createObjectURL(file);
        try {
          const img = new Image();
          img.src = url;
          await img.decode();
          next[targets[i]] = frame(img);
        } finally {
          URL.revokeObjectURL(url);
        }
      }
      setSlots(next);
      const empty = next.slice(0, count).indexOf(null);
      if (empty >= 0) select(empty);
    } catch {
      report("Could not read all photos. Try JPG or PNG files.");
    } finally {
      lock(false);
    }
  }
  const disabled = busy || camera || storing || exporting;
  // The Android Back button. Full screen handles it first, on the document.
  useEffect(() => {
    function back(event: Event) {
      if (event.defaultPrevented) return;
      if (camera) {
        open(false);
        lock(false);
      } else if (!busy && !storing && !exporting) {
        if (!editing) return;
        edit(false);
      }
      event.preventDefault();
    }
    window.addEventListener("appback", back);
    return () => window.removeEventListener("appback", back);
  }, [camera, busy, storing, exporting, editing]);
  function navigate(redo: boolean) {
    const next = step(redo);
    if (!next) return;
    const changed = next.slots.findIndex((s, i) => s !== slots[i]);
    select(Math.min(next.count - 1, changed >= 0 ? changed : active));
    if (next.slots !== slots || next.count !== count) edit(false);
    else if (
      next.options !== options &&
      next.slots.slice(0, next.count).every(Boolean)
    )
      edit(true);
    report("");
  }
  return (
    <div onPointerDownCapture={separate} onBlurCapture={separate}>
      <nav className="history-tools" aria-label="Session controls">
        <button
          disabled={disabled || !history.past.length}
          onClick={() => navigate(false)}
        >
          Undo
        </button>
        <button
          disabled={disabled || !history.future.length}
          onClick={() => navigate(true)}
        >
          Redo
        </button>
        <DraftTools
          project={history.present}
          editing={editing}
          active={active}
          disabled={disabled}
          lock={store}
          tag={tag}
          restore={(project, index, editor) => {
            update(project);
            select(index);
            edit(editor);
            report("");
          }}
        />
      </nav>
      {autosave.failed && (
        <p role="alert">
          Auto-save does not work now. Save a draft to keep your photos.
        </p>
      )}
      {autosave.offered && (
        <section className="offer" aria-label="Last session">
          <p>
            <strong>Continue your last session?</strong> New photos replace it.
          </p>
          <button
            className="primary"
            disabled={disabled}
            onClick={async () => {
              store(true);
              report("");
              try {
                const last = await autosave.load();
                update(last.project);
                select(last.active);
                edit(last.editing);
              } catch {
                report("Could not open the last session.");
              } finally {
                store(false);
              }
            }}
          >
            Continue
          </button>
          <button
            disabled={disabled}
            onClick={() => void autosave.discard().catch(() => {})}
          >
            Delete it
          </button>
        </section>
      )}
      <div inert={storing}>
        {editing ? (
          <Editor
            shots={photos}
            originals={shots.flatMap((s) => (s ? [s] : []))}
            onBack={() => edit(false)}
            options={options}
            update={(patch, group) =>
              update({ options: { ...options, ...patch } }, group)
            }
            saving={exporting}
            lock={setExporting}
          />
        ) : (
          <section className="booth">
            <div className="min-w-0">
              <Viewfinder camera={camera} available={camera || !current}>
                <div className="row">
                  <h2>Photo booth</h2>
                  {current && !camera ? (
                    <button
                      disabled={busy}
                      onClick={() => {
                        report("");
                        open(true);
                      }}
                    >
                      <Lens />
                      Retake photo
                    </button>
                  ) : (
                    <label className="flex items-center gap-2 text-sm">
                      <Timer size={17} />
                      <select
                        aria-label="Camera timer"
                        className="h-11 rounded-full border border-current/40 px-2 bg-[#481312]"
                        disabled={busy}
                        value={duration}
                        onChange={(e) => setDuration(Number(e.target.value))}
                      >
                        {[3, 5, 10].map((n) => (
                          <option value={n} key={n}>
                            {n}s timer
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                <div className="finder">
                  {camera ? (
                    <Camera
                      duration={duration}
                      key={rear ? "back" : "front"}
                      rear={rear}
                      filming={filming}
                      film={film}
                      fallback={fallback}
                      flip={() => {
                        report("");
                        setRear(!rear);
                      }}
                      onShot={save}
                      emptyCount={count - photos.length}
                      onClose={() => open(false)}
                      onError={fail}
                      lock={lock}
                      retake={!!shots[active]}
                    />
                  ) : current ? (
                    <div
                      className="absolute inset-0 touch-none cursor-grab active:cursor-grabbing focus-visible:outline-4 -outline-offset-4"
                      tabIndex={0}
                      aria-label="Drag photo or use arrow keys to move it"
                      onPointerDown={(e) => {
                        if (!e.isPrimary || busy) return;
                        e.currentTarget.setPointerCapture(e.pointerId);
                        drag.current = {
                          id: e.pointerId,
                          x: e.clientX,
                          y: e.clientY,
                        };
                      }}
                      onLostPointerCapture={() => {
                        drag.current = null;
                      }}
                      onPointerMove={(e) => {
                        const start = drag.current;
                        if (!start || start.id !== e.pointerId) return;
                        const scale = 1080 / e.currentTarget.clientWidth;
                        adjust(
                          current.zoom,
                          current.x + (e.clientX - start.x) * scale,
                          current.y + (e.clientY - start.y) * scale,
                        );
                        start.x = e.clientX;
                        start.y = e.clientY;
                      }}
                      onKeyDown={(e) => {
                        const dx =
                          Number(e.key === "ArrowRight") -
                          Number(e.key === "ArrowLeft");
                        const dy =
                          Number(e.key === "ArrowDown") -
                          Number(e.key === "ArrowUp");
                        if (dx || dy) {
                          e.preventDefault();
                          adjust(
                            current.zoom,
                            current.x + dx * 30,
                            current.y + dy * 30,
                          );
                        }
                      }}
                    >
                      <Photo shot={current.image} />
                    </div>
                  ) : (
                    <>
                      <img className="art" src="./camera.svg" alt="" />
                      <button
                        disabled={busy}
                        className="primary relative"
                        onClick={() => {
                          report("");
                          open(true);
                        }}
                      >
                        <Lens />
                        Start camera
                      </button>
                    </>
                  )}
                  {(!current || camera) && (
                    <span className={camera ? "hud live-hud" : "hud"}>
                      SHOT {active + 1} / {count}
                    </span>
                  )}
                </div>
              </Viewfinder>
              {current && !camera && (
                <div className="mt-3">
                  <p className="text-sm">
                    Drag to move. Choose Fit to show the whole photo.
                  </p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <label className="flex gap-2 items-center flex-1">
                      Zoom
                      <input
                        className="min-w-16 w-full h-11 accent-amber-200"
                        type="range"
                        min={fit}
                        max={3}
                        step="any"
                        value={current.zoom}
                        disabled={busy}
                        onChange={(e) => {
                          const zoom = Number(e.target.value);
                          adjust(
                            zoom,
                            (current.x * zoom) / current.zoom,
                            (current.y * zoom) / current.zoom,
                          );
                        }}
                      />
                    </label>
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() => adjust(fit)}
                    >
                      Fit
                    </button>
                    <button disabled={busy} onClick={() => adjust(1)}>
                      Fill
                    </button>
                  </div>
                  <details className="backdrops">
                    <summary>Photo adjustments</summary>
                    {(["Brightness", "Contrast", "Saturation"] as const).map(
                      (key) => (
                        <label
                          key={key}
                          className="grid grid-cols-[6rem_1fr_3rem] gap-2 items-center text-sm"
                        >
                          {key}
                          <input
                            aria-label={key}
                            className="min-w-0 w-full h-11 accent-amber-200"
                            type="range"
                            min={0}
                            max={200}
                            disabled={busy}
                            value={current.adjustments[key]}
                            onChange={(e) =>
                              tune({
                                ...current.adjustments,
                                [key]: Number(e.target.value),
                              })
                            }
                          />
                          {current.adjustments[key]}%
                        </label>
                      ),
                    )}
                    <button disabled={busy} onClick={() => tune(neutral)}>
                      Reset adjustments
                    </button>
                  </details>
                </div>
              )}
              {current && !camera && (
                <BackgroundPicker
                  slots={slots}
                  active={active}
                  count={count}
                  busy={busy}
                  lock={lock}
                  report={report}
                  update={setSlots}
                />
              )}
              {error && (
                <p role="alert" className="mt-2">
                  {error}
                </p>
              )}
              <div className="actions">
                <input
                  hidden
                  type="file"
                  multiple
                  accept="image/*"
                  ref={input}
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    e.target.value = "";
                    if (files.length) upload(files);
                  }}
                />
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => input.current?.click()}
                >
                  <Upload />
                  Upload photos
                </button>
                <button onClick={reset}>
                  <RotateCcw />
                  Reset
                </button>
              </div>
            </div>
            <aside>
              <div className="row">
                <h2>Your strip</h2>
                <div className="switch">
                  {[3, 4].map((n) => (
                    <button
                      key={n}
                      disabled={busy}
                      aria-label={`${n} photos`}
                      aria-pressed={n === count}
                      onClick={() => {
                        if (n !== count) update({ count: n });
                        select(Math.min(active, n - 1));
                      }}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div className="paper">
                {shots.map((shot, i) => (
                  <button
                    disabled={busy}
                    key={i}
                    aria-label={`Photo ${i + 1}${shot ? ", replace" : ""}`}
                    aria-pressed={active === i}
                    data-index={i}
                    data-drop={drop === i}
                    onPointerDown={(e) => {
                      moved.current = false;
                      if (!camera && shot && e.isPrimary)
                        e.currentTarget.setPointerCapture(e.pointerId);
                    }}
                    onPointerMove={(e) => {
                      if (!e.currentTarget.hasPointerCapture(e.pointerId))
                        return;
                      const target = document
                        .elementFromPoint(e.clientX, e.clientY)
                        ?.closest<HTMLElement>("[data-index]");
                      setDrop(target ? Number(target.dataset.index) : null);
                    }}
                    onPointerUp={(e) => {
                      if (drop !== null && drop !== i) {
                        moved.current = true;
                        move(i, drop);
                        e.currentTarget.blur();
                      }
                      setDrop(null);
                    }}
                    onPointerCancel={() => setDrop(null)}
                    onClick={(event) => {
                      if (event.detail && moved.current) return;
                      open(false);
                      select(i);
                    }}
                  >
                    {shot ? <Photo shot={shot.image} /> : i + 1}
                    {shot && getClip(shot.source) && (
                      <span className="clip-mark" title="Has a video clip">
                        ▶
                      </span>
                    )}
                  </button>
                ))}
              </div>
              {current && !camera && photos.length > 1 && (
                <div className="order-tools">
                  <span>Drag to reorder</span>
                  <button
                    aria-label="Move earlier"
                    disabled={active === 0 || busy}
                    onClick={() => move(active, active - 1)}
                  >
                    ←
                  </button>
                  <button
                    aria-label="Move later"
                    disabled={active === count - 1 || busy}
                    onClick={() => move(active, active + 1)}
                  >
                    →
                  </button>
                </div>
              )}
              <button
                className="primary w-full next-step"
                disabled={photos.length < count || busy}
                onClick={() => {
                  open(false);
                  edit(true);
                }}
              >
                {photos.length < count ? (
                  `Add ${count - photos.length} more photo${count - photos.length > 1 ? "s" : ""}`
                ) : (
                  <>
                    Customize & save <ArrowRight />
                  </>
                )}
              </button>
            </aside>
          </section>
        )}
      </div>
    </div>
  );
}
