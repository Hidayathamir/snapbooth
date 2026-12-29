import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Redo2, Undo2 } from "lucide-react";
import { frame, replace, type Shot } from "./session";
import Camera, { type Settings } from "./Camera";
import Check from "./Check";
import Editor from "./Editor";
import Home from "./Home";
import TopBar from "./TopBar";
import { clearSession, useAutosave } from "./autosave";
import { useDrafts } from "./drafts";
import { isApp } from "./files";
import { useHistory, type Project } from "./history";

type Step = "home" | "shoot" | "check" | "decorate" | "save";
/** How a new strip starts. */
type Start = { id: number; step: Step; count: number; files?: File[] };

export default function App() {
  const [start, begin] = useState<Start>({ id: 0, step: "home", count: 4 });
  const [settings, setSettings] = useState<Settings>({
    duration: 3,
    rear: false,
    flash: false,
    clip: false,
    all: true,
  });
  const [toast, setToast] = useState({ id: 0, text: "" });
  const say = useCallback(
    (text: string) => setToast(({ id }) => ({ id: id + 1, text })),
    [],
  );
  useEffect(() => {
    if (!toast.text) return;
    const timer = setTimeout(() => say(""), 5000);
    return () => clearTimeout(timer);
  }, [toast, say]);
  return (
    <main>
      <Booth
        key={start.id}
        start={start}
        settings={settings}
        set={(patch) => setSettings((old) => ({ ...old, ...patch }))}
        say={say}
        restart={(next) => {
          // A new strip also removes the auto-saved photos from the device.
          if (isApp) void clearSession().catch(() => {});
          say("");
          begin({ ...next, id: start.id + 1 });
        }}
      />
      <div className="toast" role="status">
        {toast.text && <p key={toast.id}>{toast.text}</p>}
      </div>
    </main>
  );
}

function Booth({
  start,
  settings,
  set,
  say,
  restart,
}: {
  start: Start;
  settings: Settings;
  set: (patch: Partial<Settings>) => void;
  say: (message: string) => void;
  restart: (next: Omit<Start, "id">) => void;
}) {
  const {
    history,
    update,
    separate,
    step: travel,
    tag,
  } = useHistory(start.count);
  const { slots, count, options } = history.present;
  const [step, go] = useState<Step>(start.step);
  const [active, select] = useState(0);
  // The size of the next strip. It does not change the photos that are open.
  const [wanted, want] = useState(start.count);
  const [busy, lock] = useState(false);
  const [error, report] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const shots = useMemo(() => slots.slice(0, count), [slots, count]);
  const photos = useMemo(
    () => shots.flatMap((s) => (s ? [s.image] : [])),
    [shots],
  );
  const originals = useMemo(
    () => shots.flatMap((s) => (s ? [s] : [])),
    [shots],
  );
  const full = photos.length === count;
  const editing = step === "decorate" || step === "save";
  const autosave = useAutosave(history.present, active, editing);
  function restore(project: Project, index: number, editor: boolean) {
    update(project);
    select(index);
    report("");
    go(editor ? "decorate" : "check");
  }
  const drafts = useDrafts({
    project: history.present,
    active,
    editing,
    restore,
    lock,
    tag,
    say,
  });
  const setSlots = (next: (Shot | null)[], group = "") =>
    update({ slots: next }, group);

  const setRear = useCallback(() => {
    set({ rear: false });
    say("Back camera not available. Using the front camera.");
  }, [set, say]);
  const leaveCamera = useCallback(
    (hasPhotos: boolean) => go(hasPhotos ? "check" : "home"),
    [],
  );
  const some = useRef(false);
  some.current = photos.length > 0;
  const fail = useCallback(() => {
    lock(false);
    report(
      "The camera is not available. Allow the camera in your settings, or choose photos from your gallery.",
    );
    leaveCamera(some.current);
  }, [leaveCamera]);
  function save(shot: Shot) {
    const retake = !!slots[active];
    const next = replace(slots, active, shot);
    setSlots(next);
    const empty = next.slice(0, count).indexOf(null);
    if (retake || empty < 0) {
      if (!retake) select(0);
      go("check");
    } else select(empty);
  }
  async function upload(files: File[]) {
    const targets = [
      active,
      ...shots.flatMap((shot, i) => (!shot && i !== active ? [i] : [])),
    ];
    if (files.length > targets.length) {
      report(
        `You selected ${files.length} photos. Choose up to ${targets.length}.`,
      );
      return;
    }
    lock(true);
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
      go("check");
    } catch {
      report("Could not read all photos. Try JPG or PNG files.");
    } finally {
      lock(false);
    }
  }
  // Photos that the user chose for a new strip.
  const first = useRef(start.files);
  useEffect(() => {
    const files = first.current;
    first.current = undefined;
    if (files) void upload(files);
  });

  // Photos that are open now, or that the app saved before it closed.
  const kept = photos.length > 0 || autosave.offered;
  const discard = () =>
    !kept ||
    confirm(
      "Start a new strip? This deletes the photos of your last strip. Drafts stay.",
    );
  const home = () => {
    report("");
    go("home");
  };
  function back() {
    if (step === "save") go("decorate");
    else if (step === "decorate") go("check");
    else if (step === "shoot") {
      lock(false);
      leaveCamera(photos.length > 0);
    } else home();
  }
  // The Android Back button does the same as Back on the screen.
  useEffect(() => {
    function key(event: Event) {
      if (step === "home" && !busy) return;
      event.preventDefault();
      if (step === "shoot" || !busy) back();
    }
    window.addEventListener("appback", key);
    return () => window.removeEventListener("appback", key);
  });
  function navigate(redo: boolean) {
    const next = travel(redo);
    if (!next) return;
    const changed = next.slots.findIndex((s, i) => s !== slots[i]);
    select(Math.min(next.count - 1, changed >= 0 ? changed : active));
    if (next.slots !== slots || next.count !== count) go("check");
    else if (
      next.options !== options &&
      next.slots.slice(0, next.count).every(Boolean)
    )
      go("decorate");
    report("");
  }
  const undo = (
    <>
      <button
        className="icon"
        aria-label="Undo"
        title="Undo"
        disabled={busy || !history.past.length}
        onClick={() => navigate(false)}
      >
        <Undo2 />
      </button>
      <button
        className="icon"
        aria-label="Redo"
        title="Redo"
        disabled={busy || !history.future.length}
        onClick={() => navigate(true)}
      >
        <Redo2 />
      </button>
    </>
  );
  const session =
    photos.length > 0
      ? {
          photos,
          resume: () => go("check"),
          remove() {
            if (confirm("Delete the last strip? Drafts stay."))
              restart({ step: "home", count });
          },
        }
      : autosave.offered
        ? {
            photos: [],
            async resume() {
              lock(true);
              report("");
              try {
                const last = await autosave.load();
                restore(last.project, last.active, last.editing);
              } catch {
                report("Could not open the last strip.");
              } finally {
                lock(false);
              }
            },
            remove() {
              if (confirm("Delete the last strip? Drafts stay."))
                void autosave.discard().catch(() => {});
            },
          }
        : undefined;
  return (
    <div
      className="booth"
      data-step={step}
      onPointerDownCapture={separate}
      onBlurCapture={separate}
    >
      <input
        hidden
        type="file"
        multiple
        accept="image/*"
        aria-label="Photos from your gallery"
        ref={input}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (!files.length) return;
          if (step !== "home" || !kept) void upload(files);
          else if (discard()) restart({ step: "home", count: wanted, files });
        }}
      />
      {autosave.failed && (
        <p role="alert">
          Auto-save does not work now. Save a draft to keep your photos.
        </p>
      )}
      {step === "home" && (
        <Home
          count={wanted}
          setCount={(n) => {
            want(n);
            if (!photos.length && n !== count) update({ count: n });
          }}
          shoot={() => {
            report("");
            if (!kept) {
              select(0);
              go("shoot");
            } else if (discard()) restart({ step: "shoot", count: wanted });
          }}
          pick={() => input.current?.click()}
          session={session}
          disabled={busy}
          error={error}
          drafts={drafts}
          openDraft={(draft) => {
            // Undo can bring back open photos, but not an auto-saved strip.
            if (
              photos.length ||
              !autosave.offered ||
              confirm(
                `Open “${draft.name}”? This deletes the photos of your last strip.`,
              )
            )
              void drafts.open(draft);
          }}
        />
      )}
      {step === "shoot" && (
        <Camera
          settings={settings}
          set={set}
          shots={shots}
          active={active}
          onShot={save}
          onClose={() => leaveCamera(photos.length > 0)}
          onError={fail}
          fallback={setRear}
          lock={lock}
        />
      )}
      {step === "check" && (
        <>
          <TopBar title="Check photos" step={1} back={back} disabled={busy}>
            {undo}
          </TopBar>
          <Check
            slots={slots}
            count={count}
            active={active}
            select={select}
            setSlots={setSlots}
            setCount={(n) => {
              if (n !== count) update({ count: n });
              select(Math.min(active, n - 1));
            }}
            busy={busy}
            lock={lock}
            error={error}
            report={report}
            shoot={(index) => {
              report("");
              select(index);
              go("shoot");
            }}
            pick={() => input.current?.click()}
            next={() => {
              report("");
              go("decorate");
            }}
          />
        </>
      )}
      {editing && full && (
        <>
          <TopBar
            title={step === "save" ? "Save your strip" : "Decorate"}
            step={step === "save" ? 3 : 2}
            back={back}
            disabled={busy}
          >
            {step === "decorate" && undo}
          </TopBar>
          <Editor
            shots={photos}
            originals={originals}
            options={options}
            update={(patch, group) =>
              update({ options: { ...options, ...patch } }, group)
            }
            saving={busy}
            lock={lock}
            say={say}
            done={step === "save"}
            finish={() => go("save")}
            drafts={drafts}
            restart={() => {
              if (discard()) restart({ step: "home", count });
            }}
          />
        </>
      )}
    </div>
  );
}
