import { useEffect, useState } from "react";
import { deleteDraft, hasDraft, loadDraft, saveDraft } from "./draft";
import type { Project } from "./history";

type Props = {
  project: Project;
  active: number;
  editing: boolean;
  disabled: boolean;
  restore: (project: Project, active: number, editing: boolean) => void;
  lock: (busy: boolean) => void;
};
export default function DraftTools({
  project,
  active,
  editing,
  disabled,
  restore,
  lock,
}: Props) {
  const [exists, mark] = useState(false);
  const [message, tell] = useState("");
  useEffect(() => {
    hasDraft()
      .then((n) => mark(n > 0))
      .catch(() => tell("Draft storage is unavailable."));
  }, []);
  async function run(action: "save" | "load" | "delete") {
    if (
      action === "delete" &&
      !confirm("Delete the saved draft from this browser?")
    )
      return;
    if (
      action === "save" &&
      !confirm(
        exists
          ? "Replace your saved draft?"
          : "Save all photos, including originals, in this browser? Anyone using this browser can open them.",
      )
    )
      return;
    lock(true);
    tell("Working…");
    try {
      if (action === "save") {
        await saveDraft(project, active, editing);
        mark(true);
        tell("Draft saved in this browser.");
      } else if (action === "load") {
        const draft = await loadDraft();
        restore(draft.project, draft.active, draft.editing);
        tell("Draft opened.");
      } else {
        await deleteDraft();
        mark(false);
        tell("Saved draft deleted.");
      }
    } catch {
      tell(`Could not ${action} draft. Check browser storage and permissions.`);
    } finally {
      lock(false);
    }
  }
  return (
    <>
      <button
        disabled={disabled || !project.slots.some(Boolean)}
        onClick={() => run("save")}
      >
        Save draft
      </button>
      {exists && (
        <>
          <button disabled={disabled} onClick={() => run("load")}>
            Open draft
          </button>
          <button disabled={disabled} onClick={() => run("delete")}>
            Delete draft
          </button>
        </>
      )}
      {message && <small role="status">{message}</small>}
    </>
  );
}
