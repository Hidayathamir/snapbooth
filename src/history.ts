import { useRef, useState } from "react";
import type { Options } from "./composition";
import type { Shot } from "./session";

export type Project = {
  slots: (Shot | null)[];
  count: number;
  options: Options;
  /** The saved draft that this session belongs to. */
  draft?: string;
};
export function initial(count = 4): Project {
  return {
    slots: [null, null, null, null],
    count,
    options: {
      template: "Classic",
      layout: "Strip",
      date: new Date(),
      caption: "",
      stickers: [],
      filter: "Original",
      border: "#ffffff",
    },
  };
}
type Timeline = { past: Project[]; present: Project; future: Project[] };
export function useHistory(count?: number) {
  const [history, set] = useState<Timeline>(() => ({
    past: [],
    present: initial(count),
    future: [],
  }));
  const group = useRef("");
  function separate() {
    group.current = "";
  }
  function update(patch: Partial<Project>, key = "") {
    const merge = !!key && group.current === key;
    group.current = key;
    set((h) => {
      const present = { ...h.present, ...patch };
      const past = merge ? h.past : [...h.past, h.present].slice(-20);
      // Limit retained canvas memory when several batches are replaced.
      const seen = new Set<HTMLCanvasElement>();
      let pixels = 0;
      for (let i = past.length; i >= 0; i--) {
        for (const shot of (past[i] ?? present).slots) {
          if (!shot) continue;
          for (const c of [
            shot.source,
            shot.image,
            shot.background?.mask,
            shot.background?.picture,
          ]) {
            if (c && !seen.has(c)) {
              seen.add(c);
              pixels += c.width * c.height;
            }
          }
        }
        if (pixels > 48_000_000 && i < past.length - 1)
          return { past: past.slice(i + 1), present, future: [] };
      }
      return { past, present, future: [] };
    });
  }
  function step(redo: boolean) {
    separate();
    const { past, present, future } = history;
    const next = redo ? future[0] : past.at(-1);
    if (!next) return;
    set(
      redo
        ? { past: [...past, present], present: next, future: future.slice(1) }
        : {
            past: past.slice(0, -1),
            present: next,
            future: [present, ...future],
          },
    );
    return next;
  }
  /** Connects the session to a saved draft, without an undo step. */
  function tag(draft: string) {
    set((h) => {
      const old = h.present.draft;
      const mark = (p: Project) => (p.draft === old ? { ...p, draft } : p);
      return {
        past: h.past.map(mark),
        present: mark(h.present),
        future: h.future.map(mark),
      };
    });
  }
  return { history, update, separate, step, tag };
}
