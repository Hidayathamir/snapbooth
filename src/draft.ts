import { crop, type Shot } from "./session";
import type { Project } from "./history";
import { getClip, setClip } from "./clip";
import { encode } from "./encode";
import { compose, place, type Placed, type Sticker } from "./composition";

/** Records that start with this key belong to the auto-saved session. */
export const autoKey = "auto";

export async function store<T>(
  mode: IDBTransactionMode,
  request: (table: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open("snapbooth", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("drafts");
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction("drafts", mode);
      const result = request(tx.objectStore("drafts"));
      tx.oncomplete = () => resolve(result.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
async function pack(shot: Shot) {
  const { source, background: bg, x, y, zoom, adjustments } = shot;
  return {
    x,
    y,
    zoom,
    adjustments,
    source: await encode(source),
    clip: getClip(source),
    background: bg && {
      name: bg.name,
      color: bg.color,
      mask: await encode(bg.mask),
      picture: bg.picture && (await encode(bg.picture)),
    },
  };
}
type Saved = {
  slots: (Awaited<ReturnType<typeof pack>> | null)[];
  count: number;
  options: Omit<Project["options"], "stickers"> & {
    // Older drafts have only the names of the corner stickers.
    stickers: (Sticker | (Omit<Placed, "picture"> & { picture?: Blob }))[];
  };
  editing: boolean;
  active: number;
  // The single draft of older versions does not have these.
  name?: string;
  savedAt?: number;
  thumb?: string;
};
export type Draft = {
  id: string;
  name: string;
  savedAt: number;
  thumb?: string;
};
function preview({ slots, count, options }: Project) {
  const shots = slots.slice(0, count).flatMap((s) => (s ? [s.image] : []));
  const full = document.createElement("canvas"),
    small = document.createElement("canvas");
  if (shots.length === count) compose(full, shots, options);
  const source = shots.length === count ? full : shots[0];
  if (!source) return;
  const scale = Math.min(1, 200 / Math.max(source.width, source.height));
  small.width = Math.max(1, Math.round(source.width * scale));
  small.height = Math.max(1, Math.round(source.height * scale));
  const c = small.getContext("2d")!;
  c.imageSmoothingQuality = "high";
  c.drawImage(source, 0, 0, small.width, small.height);
  full.width = 0;
  return small.toDataURL("image/jpeg", 0.85);
}
export async function saveDraft(
  id: string,
  name: string,
  project: Project,
  active: number,
  editing: boolean,
) {
  const slots: Saved["slots"] = [];
  for (const shot of project.slots) slots.push(shot ? await pack(shot) : null);
  const { count } = project;
  const stickers: Saved["options"]["stickers"] = [];
  for (const { picture, ...rest } of project.options.stickers)
    stickers.push(picture ? { ...rest, picture: await encode(picture) } : rest);
  const options = { ...project.options, stickers };
  const saved: Saved = {
    slots,
    count,
    options,
    editing,
    active,
    name,
    savedAt: Date.now(),
    thumb: preview(project),
  };
  await store("readwrite", (table) => table.put(saved, id));
}
export async function decode(blob: Blob) {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
  bitmap.close();
  return canvas;
}
export async function loadDraft(id: string) {
  const saved: Saved | undefined = await store("readonly", (table) =>
    table.get(id),
  );
  if (!saved) throw Error("Missing draft");
  const slots: Project["slots"] = [];
  for (const shot of saved.slots) {
    if (!shot) {
      slots.push(null);
      continue;
    }
    const { background: bg, source, x, y, zoom, adjustments } = shot;
    const background = bg && {
      ...bg,
      mask: await decode(bg.mask),
      picture: bg.picture && (await decode(bg.picture)),
    };
    const original = await decode(source);
    setClip(original, shot.clip);
    slots.push(crop(original, zoom, x, y, background, adjustments));
  }
  const stickers: Placed[] = [];
  for (const [i, sticker] of saved.options.stickers.entries()) {
    if (typeof sticker === "string") stickers.push(place(sticker, i));
    else {
      const { picture, ...rest } = sticker;
      stickers.push(
        picture ? { ...rest, picture: await decode(picture) } : rest,
      );
    }
  }
  return {
    project: {
      slots,
      draft: id,
      count: saved.count,
      options: { ...saved.options, stickers },
    },
    active: saved.active,
    editing: saved.editing,
  };
}
/** Returns the newest draft first. */
export async function listDrafts() {
  const drafts: Draft[] = [];
  await store("readonly", (table) => {
    const request = table.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      const id = String(cursor.key);
      if (id.startsWith(autoKey)) {
        cursor.continue();
        return;
      }
      const {
        name = "Saved draft",
        savedAt = 0,
        thumb,
      } = cursor.value as Saved;
      drafts.push({ id, name, savedAt, thumb });
      cursor.continue();
    };
    return request;
  });
  return drafts.sort((a, b) => b.savedAt - a.savedAt);
}
export const renameDraft = (id: string, name: string) =>
  store("readwrite", (table) => {
    const request: IDBRequest<Saved> = table.get(id);
    request.onsuccess = () => {
      if (request.result) table.put({ ...request.result, name }, id);
    };
    return request;
  });
export const deleteDraft = (id: string) =>
  store("readwrite", (table) => table.delete(id));
