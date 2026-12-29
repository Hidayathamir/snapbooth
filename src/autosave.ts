import { useEffect, useRef, useState } from "react";
import { getClip, setClip, type ClipFrame } from "./clip";
import type { Placed } from "./composition";
import { autoKey, decode, store } from "./draft";
import { encode } from "./encode";
import { isApp } from "./files";
import type { Project } from "./history";
import { crop } from "./session";

// Pictures are large, so each one is a separate record that is written once.
type Part = { image: Blob; clip?: ClipFrame[] };
type State = {
  slots: ({
    source: string;
    x: number;
    y: number;
    zoom: number;
    adjustments: NonNullable<Project["slots"][number]>["adjustments"];
    background?: {
      name: string;
      color?: string;
      mask: string;
      picture?: string;
    };
  } | null)[];
  count: number;
  options: Omit<Project["options"], "stickers"> & {
    stickers: (Omit<Placed, "picture"> & { picture?: string })[];
  };
  draft?: string;
  active: number;
  editing: boolean;
};
type Session = { project: Project; active: number; editing: boolean };

const names = new WeakMap<HTMLCanvasElement, string>();
const stored = new Set<string>();
const all = () => IDBKeyRange.bound(autoKey, `${autoKey}\uffff`);

// One task at a time, so an old save cannot replace a newer one.
let last: Promise<unknown> = Promise.resolve();
function queue<T>(task: () => Promise<T>) {
  const result = last.then(task);
  last = result.catch(() => {});
  return result;
}

const save = ({ project, active, editing }: Session) =>
  queue(async () => {
    const used = new Set<string>([autoKey]);
    async function part(canvas: HTMLCanvasElement) {
      const name = names.get(canvas) ?? `${autoKey}:${crypto.randomUUID()}`;
      names.set(canvas, name);
      used.add(name);
      if (!stored.has(name)) {
        const value: Part = {
          image: await encode(canvas),
          clip: getClip(canvas),
        };
        await store("readwrite", (table) => table.put(value, name));
        stored.add(name);
      }
      return name;
    }
    const slots: State["slots"] = [];
    for (const shot of project.slots) {
      if (!shot) {
        slots.push(null);
        continue;
      }
      const { x, y, zoom, adjustments, background: bg } = shot;
      slots.push({
        x,
        y,
        zoom,
        adjustments,
        source: await part(shot.source),
        background: bg && {
          name: bg.name,
          color: bg.color,
          mask: await part(bg.mask),
          picture: bg.picture && (await part(bg.picture)),
        },
      });
    }
    const stickers: State["options"]["stickers"] = [];
    for (const { picture, ...rest } of project.options.stickers)
      stickers.push(picture ? { ...rest, picture: await part(picture) } : rest);
    const state: State = {
      slots,
      count: project.count,
      options: { ...project.options, stickers },
      draft: project.draft,
      active,
      editing,
    };
    await store("readwrite", (table) => table.put(state, autoKey));
    // Remove pictures that the session does not use now.
    const keys = await store("readonly", (table) => table.getAllKeys(all()));
    for (const key of keys.map(String))
      if (!used.has(key)) {
        stored.delete(key);
        await store("readwrite", (table) => table.delete(key));
      }
  });

const load = () =>
  queue(async (): Promise<Session> => {
    const state: State | undefined = await store("readonly", (table) =>
      table.get(autoKey),
    );
    if (!state) throw Error("No session");
    async function part(name: string) {
      const saved: Part | undefined = await store("readonly", (table) =>
        table.get(name),
      );
      if (!saved) throw Error("Missing picture");
      const canvas = await decode(saved.image);
      setClip(canvas, saved.clip);
      names.set(canvas, name);
      stored.add(name);
      return canvas;
    }
    const slots: Project["slots"] = [];
    for (const shot of state.slots) {
      if (!shot) {
        slots.push(null);
        continue;
      }
      const { zoom, x, y, adjustments, background: bg } = shot;
      const background = bg && {
        ...bg,
        mask: await part(bg.mask),
        picture: bg.picture ? await part(bg.picture) : undefined,
      };
      slots.push(
        crop(await part(shot.source), zoom, x, y, background, adjustments),
      );
    }
    const stickers: Placed[] = [];
    for (const { picture, ...rest } of state.options.stickers)
      stickers.push(picture ? { ...rest, picture: await part(picture) } : rest);
    const { count, draft, active, editing } = state;
    const options = { ...state.options, stickers };
    return { project: { slots, count, options, draft }, active, editing };
  });

export const clearSession = () =>
  queue(async () => {
    stored.clear();
    await store("readwrite", (table) => table.delete(all()));
  });

/**
 * Keeps the open session in the Android app, which the system can close in the
 * background. A browser can be shared, so there only drafts keep photos.
 */
export function useAutosave(
  project: Project,
  active: number,
  editing: boolean,
) {
  const [offered, offer] = useState(false);
  const [failed, fail] = useState(false);
  const latest = useRef({ project, active, editing });
  useEffect(() => {
    if (!isApp) return;
    let closed = false;
    queue(() => store("readonly", (table) => table.count(autoKey)))
      .then((count) => {
        if (!closed && !latest.current.project.slots.some(Boolean))
          offer(count > 0);
      })
      .catch(() => {});
    return () => {
      closed = true;
    };
  }, []);
  useEffect(() => {
    latest.current = { project, active, editing };
    if (!isApp || !project.slots.some(Boolean)) return;
    offer(false);
    let waiting = true;
    function now() {
      if (!waiting) return;
      waiting = false;
      save({ project, active, editing }).then(
        () => fail(false),
        () => fail(true),
      );
    }
    const timer = setTimeout(now, 1200);
    const hidden = () => document.hidden && now();
    document.addEventListener("visibilitychange", hidden);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [project, active, editing]);
  return {
    offered,
    failed,
    load,
    discard() {
      offer(false);
      return clearSession();
    },
  };
}
