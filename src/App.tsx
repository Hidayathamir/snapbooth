import { useCallback, useRef, useState } from "react";
import {
  ArrowRight,
  Camera as Lens,
  RotateCcw,
  ShieldCheck,
  Timer,
  Upload,
} from "lucide-react";
import { frame, replace, type Shot } from "./session";
import Camera from "./Camera";
import Editor from "./Editor";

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
      <Booth key={generation} reset={() => reset(generation + 1)} />
      <footer>
        <ShieldCheck size={17} />
        Your photos stay on this device
      </footer>
    </main>
  );
}
function Booth({ reset }: { reset: () => void }) {
  const [slots, setSlots] = useState<Shot[]>([null, null, null, null]);
  const [count, setCount] = useState(4);
  const [active, select] = useState(0);
  const [camera, open] = useState(false);
  const [busy, lock] = useState(false);
  const [error, report] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const shots = slots.slice(0, count);
  const [editing, edit] = useState(false);
  const photos = shots.filter((s): s is HTMLCanvasElement => !!s);
  const fail = useCallback(() => {
    open(false);
    lock(false);
    report("Camera unavailable. Check permissions or upload a photo.");
  }, []);
  function save(shot: HTMLCanvasElement) {
    const next = replace(slots, active, shot);
    setSlots(next);
    const empty = next.slice(0, count).indexOf(null);
    if (empty >= 0) select(empty);
    else open(false);
  }
  async function upload(file: File) {
    lock(true);
    open(false);
    report("");
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      save(frame(img));
    } catch {
      report("Cannot read this photo. Try a JPG or PNG.");
    } finally {
      URL.revokeObjectURL(url);
      lock(false);
    }
  }
  if (editing) return <Editor shots={photos} onBack={() => edit(false)} />;
  return (
    <section className="booth">
      <div className="min-w-0">
        <div className="row">
          <h2>Photo booth</h2>
          <span className="flex items-center gap-2 text-sm">
            <Timer size={17} />
            3s timer
          </span>
        </div>
        <div className="finder">
          {camera ? (
            <Camera
              onShot={save}
              onClose={() => open(false)}
              onError={fail}
              lock={lock}
              retake={!!shots[active]}
            />
          ) : (
            <>
              {shots[active] ? (
                <Photo shot={shots[active]} />
              ) : (
                <img className="art" src="./camera.svg" alt="" />
              )}
              <button
                disabled={busy}
                className="primary relative"
                onClick={() => {
                  report("");
                  open(true);
                }}
              >
                <Lens />
                {shots[active] ? "Retake photo" : "Start camera"}
              </button>
            </>
          )}
          <span className="hud">
            SHOT {active + 1} / {count}
          </span>
        </div>
        {error && (
          <p role="alert" className="mt-2">
            {error}
          </p>
        )}
        <div className="actions">
          <input
            hidden
            type="file"
            accept="image/*"
            ref={input}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) upload(file);
            }}
          />
          <button
            className="secondary"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <Upload />
            Upload photo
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
                  setCount(n);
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
              onClick={() => select(i)}
            >
              {shot ? <Photo shot={shot} /> : i + 1}
            </button>
          ))}
        </div>
        <button
          className="primary w-full"
          disabled={photos.length < count || busy}
          onClick={() => {
            open(false);
            edit(true);
          }}
        >
          Customize <ArrowRight />
        </button>
      </aside>
    </section>
  );
}
