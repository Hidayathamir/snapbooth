import { useEffect, useState } from "react";
import {
  deleteDraft,
  listDrafts,
  loadDraft,
  renameDraft,
  saveDraft,
  type Draft,
} from "./draft";
import type { Project } from "./history";

type Props = {
  project: Project;
  active: number;
  editing: boolean;
  disabled: boolean;
  restore: (project: Project, active: number, editing: boolean) => void;
  lock: (busy: boolean) => void;
  tag: (draft: string) => void;
};
const when = (time: number) =>
  new Date(time).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
export default function DraftTools({
  project,
  active,
  editing,
  disabled,
  restore,
  lock,
  tag,
}: Props) {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [open, show] = useState(false);
  const [message, tell] = useState("");
  const current = drafts.find(({ id }) => id === project.draft);
  useEffect(() => {
    listDrafts()
      .then(setDrafts)
      .catch(() => tell("Draft storage is unavailable."));
  }, []);
  // The Android Back button closes the list first.
  useEffect(() => {
    if (!open) return;
    function back(event: Event) {
      event.preventDefault();
      show(false);
    }
    document.addEventListener("appback", back);
    return () => document.removeEventListener("appback", back);
  }, [open]);
  async function run(action: string, work: () => Promise<string>) {
    lock(true);
    tell("Working…");
    try {
      const done = await work();
      setDrafts(await listDrafts());
      tell(done);
    } catch {
      tell(`Could not ${action} the draft. Check storage space and try again.`);
    } finally {
      lock(false);
    }
  }
  function save(fresh: boolean) {
    if (
      !drafts.length &&
      !confirm(
        "Save all photos, including originals, on this device? Anyone who uses this device can open them.",
      )
    )
      return;
    const old = fresh ? undefined : current;
    const id = old?.id ?? crypto.randomUUID();
    const { title, caption } = project.options;
    const name =
      old?.name ?? (title?.trim() || caption.trim() || when(Date.now()));
    void run("save", async () => {
      await saveDraft(id, name, project, active, editing);
      tag(id);
      return old ? `Saved changes to “${name}”.` : `Saved “${name}”.`;
    });
  }
  const empty = !project.slots.some(Boolean);
  return (
    <>
      <button disabled={disabled || empty} onClick={() => save(false)}>
        Save draft
      </button>
      {current && (
        <button disabled={disabled || empty} onClick={() => save(true)}>
          Save as new
        </button>
      )}
      {drafts.length > 0 && (
        <button
          disabled={disabled}
          aria-expanded={open}
          onClick={() => show(!open)}
        >
          Drafts ({drafts.length})
        </button>
      )}
      {message && <small role="status">{message}</small>}
      {open && drafts.length > 0 && (
        <ul className="drafts" aria-label="Saved drafts">
          {drafts.map(({ id, name, savedAt, thumb }) => (
            <li key={id} aria-current={id === project.draft || undefined}>
              {thumb ? <img src={thumb} alt="" /> : <span />}
              <div>
                <strong>{name}</strong>
                <small>
                  {id === project.draft && "Open now · "}
                  {savedAt ? when(savedAt) : "From an older version"}
                </small>
                <div>
                  <button
                    disabled={disabled}
                    aria-label={`Open ${name}`}
                    onClick={() =>
                      run("open", async () => {
                        const draft = await loadDraft(id);
                        restore(draft.project, draft.active, draft.editing);
                        show(false);
                        return `Opened “${name}”. Undo returns to your last photos.`;
                      })
                    }
                  >
                    Open
                  </button>
                  <button
                    disabled={disabled}
                    aria-label={`Rename ${name}`}
                    onClick={() => {
                      const next = prompt("Draft name", name)
                        ?.trim()
                        .slice(0, 60);
                      if (next && next !== name)
                        void run("rename", async () => {
                          await renameDraft(id, next);
                          return `Renamed to “${next}”.`;
                        });
                    }}
                  >
                    Rename
                  </button>
                  <button
                    disabled={disabled}
                    aria-label={`Delete ${name}`}
                    onClick={() => {
                      if (confirm(`Delete “${name}” from this device?`))
                        void run("delete", async () => {
                          await deleteDraft(id);
                          return `Deleted “${name}”.`;
                        });
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
