import { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Crop,
  ImageUp,
  Images,
  SlidersHorizontal,
  Trees,
} from "lucide-react";
import BackgroundPicker from "./BackgroundPicker";
import Photo from "./Photo";
import { getClip } from "./clip";
import { crop, neutral, replace, type Shot } from "./session";

const tools = {
  Crop: <Crop />,
  Adjust: <SlidersHorizontal />,
  Background: <Trees />,
};
type Tool = keyof typeof tools;

export default function Check({
  slots,
  count,
  active,
  select,
  setSlots,
  setCount,
  busy,
  lock,
  error,
  report,
  shoot,
  pick,
  next,
}: {
  slots: (Shot | null)[];
  count: number;
  active: number;
  select: (index: number) => void;
  setSlots: (slots: (Shot | null)[], group?: string) => void;
  setCount: (count: number) => void;
  busy: boolean;
  lock: (busy: boolean) => void;
  error: string;
  report: (message: string) => void;
  /** Opens the camera for one photo. */
  shoot: (index: number) => void;
  pick: () => void;
  next: () => void;
}) {
  const shots = slots.slice(0, count);
  const current = shots[active];
  const missing = shots.filter((shot) => !shot).length;
  const [tool, setTool] = useState<Tool | null>(null);
  const [drop, setDrop] = useState<number | null>(null);
  const moved = useRef(false);
  // The distance from the finger to the photo position when the drag started.
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const cropping = tool === "Crop";
  function move(from: number, to: number) {
    if (busy || to === from || to < 0 || to >= count) return;
    const list = [...slots];
    list.splice(to, 0, list.splice(from, 1)[0]);
    setSlots(list);
    select(to);
  }
  function change(patch: Partial<Shot>, group: string) {
    if (!current || busy) return;
    const { source, zoom, x, y, background, adjustments } = {
      ...current,
      ...patch,
    };
    const shot = crop(source, zoom, x, y, background, adjustments);
    setSlots(replace(slots, active, shot), group);
  }
  const ratio = current
    ? (current.source.width * 0.75) / current.source.height
    : 1;
  const fit = Math.min(ratio, 1 / ratio);
  const frame = (zoom: number, x = 0, y = 0) => change({ zoom, x, y }, "crop");
  return (
    <section className="check">
      <div className="finder">
        {current ? (
          <div
            className={cropping ? "movable" : "still"}
            tabIndex={cropping ? 0 : undefined}
            aria-label={
              cropping
                ? "Drag photo or use arrow keys to move it"
                : `Photo ${active + 1}`
            }
            role="group"
            onPointerDown={(e) => {
              if (!cropping || !e.isPrimary || busy) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              const scale = 1080 / e.currentTarget.clientWidth;
              drag.current = {
                id: e.pointerId,
                x: current.x - e.clientX * scale,
                y: current.y - e.clientY * scale,
              };
            }}
            onLostPointerCapture={() => {
              drag.current = null;
            }}
            onPointerMove={(e) => {
              const start = drag.current;
              if (!start || start.id !== e.pointerId) return;
              const scale = 1080 / e.currentTarget.clientWidth;
              frame(
                current.zoom,
                start.x + e.clientX * scale,
                start.y + e.clientY * scale,
              );
            }}
            onKeyDown={(e) => {
              if (!cropping) return;
              const dx =
                Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
              const dy =
                Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
              if (!dx && !dy) return;
              e.preventDefault();
              frame(current.zoom, current.x + dx * 30, current.y + dy * 30);
            }}
          >
            <Photo shot={current.image} />
            {cropping && <span className="hint">Drag to move</span>}
          </div>
        ) : (
          <div className="empty">
            <p>Photo {active + 1} is empty</p>
            <button
              className="outlined"
              disabled={busy}
              onClick={() => shoot(active)}
            >
              <Camera /> Take this photo
            </button>
          </div>
        )}
      </div>
      <div className="side">
        <div className="strip-row">
          <div className="paper">
            {shots.map((shot, i) => (
              <button
                disabled={busy}
                key={i}
                aria-label={`Photo ${i + 1}${shot ? "" : ", empty"}`}
                aria-pressed={active === i}
                data-index={i}
                data-drop={drop === i}
                onPointerDown={(e) => {
                  moved.current = false;
                  if (shot && e.isPrimary)
                    e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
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
          <div className="strip-tools">
            <button
              className="icon"
              aria-label="Move earlier"
              title="Move earlier"
              disabled={!current || active === 0 || busy}
              onClick={() => move(active, active - 1)}
            >
              <ArrowLeft />
            </button>
            <span>Drag to change the order</span>
            <button
              className="icon"
              aria-label="Move later"
              title="Move later"
              disabled={!current || active === count - 1 || busy}
              onClick={() => move(active, active + 1)}
            >
              <ArrowRight />
            </button>
            <div className="switch" role="group" aria-label="Number of photos">
              {[3, 4].map((n) => (
                <button
                  key={n}
                  disabled={busy}
                  aria-label={`${n} photos`}
                  aria-pressed={n === count}
                  onClick={() => setCount(n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>
        {error && <p role="alert">{error}</p>}
        {current && (
          <>
            <div className="tool-row" role="group" aria-label="Edit this photo">
              <button disabled={busy} onClick={() => shoot(active)}>
                <Camera /> Retake
              </button>
              {(Object.keys(tools) as Tool[]).map((name) => (
                <button
                  key={name}
                  disabled={busy}
                  aria-expanded={tool === name}
                  aria-pressed={tool === name}
                  onClick={() => setTool(tool === name ? null : name)}
                >
                  {tools[name]} {name}
                </button>
              ))}
              <button disabled={busy} onClick={pick}>
                <ImageUp /> Replace
              </button>
            </div>
            {cropping && (
              <div className="tool-panel">
                <label className="slider">
                  Zoom
                  <input
                    type="range"
                    min={fit}
                    max={3}
                    step="any"
                    value={current.zoom}
                    disabled={busy}
                    onChange={(e) => {
                      const zoom = Number(e.target.value);
                      frame(
                        zoom,
                        (current.x * zoom) / current.zoom,
                        (current.y * zoom) / current.zoom,
                      );
                    }}
                  />
                </label>
                <button
                  className="chip"
                  disabled={busy}
                  onClick={() => frame(fit)}
                >
                  Show whole photo
                </button>
                <button
                  className="chip"
                  disabled={busy}
                  onClick={() => frame(1)}
                >
                  Fill frame
                </button>
              </div>
            )}
            {tool === "Adjust" && (
              <div className="tool-panel">
                {(["Brightness", "Contrast", "Saturation"] as const).map(
                  (key) => (
                    <label key={key} className="slider">
                      {key}
                      <input
                        aria-label={key}
                        type="range"
                        min={0}
                        max={200}
                        disabled={busy}
                        value={current.adjustments[key]}
                        onChange={(e) =>
                          change(
                            {
                              adjustments: {
                                ...current.adjustments,
                                [key]: Number(e.target.value),
                              },
                            },
                            "tone",
                          )
                        }
                      />
                      <output>{current.adjustments[key]}%</output>
                    </label>
                  ),
                )}
                <button
                  className="chip"
                  disabled={busy}
                  onClick={() => change({ adjustments: neutral }, "tone")}
                >
                  Reset adjustments
                </button>
              </div>
            )}
            {tool === "Background" && (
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
          </>
        )}
        <div className="action-bar">
          {missing ? (
            <>
              <button
                className="primary"
                disabled={busy}
                onClick={() => shoot(shots.indexOf(null))}
              >
                <Camera /> Take {missing} more
              </button>
              <button className="outlined" disabled={busy} onClick={pick}>
                <Images /> Gallery
              </button>
            </>
          ) : (
            <button className="primary" disabled={busy} onClick={next}>
              Decorate <ArrowRight />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
