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

export const when = (time: number) =>
  new Date(time).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export function useDrafts({
  project,
  active,
  editing,
  restore,
  lock,
  tag,
  say,
}: {
  project: Project;
  active: number;
  editing: boolean;
  restore: (project: Project, active: number, editing: boolean) => void;
  lock: (busy: boolean) => void;
  tag: (draft: string) => void;
  say: (message: string) => void;
}) {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const current = drafts.find(({ id }) => id === project.draft);
  useEffect(() => {
    listDrafts()
      .then(setDrafts)
      .catch(() => say("Draft storage is not available."));
  }, [say]);
  async function run(action: string, work: () => Promise<string>) {
    lock(true);
    try {
      const done = await work();
      setDrafts(await listDrafts());
      say(done);
    } catch {
      say(`Could not ${action} the draft. Check storage space and try again.`);
    } finally {
      lock(false);
    }
  }
  return {
    drafts,
    current,
    save(fresh: boolean) {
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
        return old ? `Saved changes to “${name}”.` : `Saved draft “${name}”.`;
      });
    },
    open: ({ id, name }: Draft) =>
      run("open", async () => {
        const draft = await loadDraft(id);
        restore(draft.project, draft.active, draft.editing);
        return `Opened “${name}”.`;
      }),
    rename({ id, name }: Draft) {
      const next = prompt("Draft name", name)?.trim().slice(0, 60);
      if (next && next !== name)
        void run("rename", async () => {
          await renameDraft(id, next);
          return `Renamed to “${next}”.`;
        });
    },
    remove({ id, name }: Draft) {
      if (confirm(`Delete “${name}” from this device?`))
        void run("delete", async () => {
          await deleteDraft(id);
          return `Deleted “${name}”.`;
        });
    },
  };
}
export type Drafts = ReturnType<typeof useDrafts>;
