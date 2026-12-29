import { crop, type Shot } from "./session";
import type { Project } from "./history";
import { place, type Placed, type Sticker } from "./composition";

async function store<T>(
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
function encode(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error("Encoding failed"))),
      "image/png",
    ),
  );
}
async function pack(shot: Shot) {
  const { source, background: bg, x, y, zoom, adjustments } = shot;
  return {
    x,
    y,
    zoom,
    adjustments,
    source: await encode(source),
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
  options: Project["options"];
  editing: boolean;
  active: number;
};
export async function saveDraft(
  project: Project,
  active: number,
  editing: boolean,
) {
  const slots: Saved["slots"] = [];
  for (const shot of project.slots) slots.push(shot ? await pack(shot) : null);
  const saved: Saved = { ...project, slots, editing, active };
  await store("readwrite", (table) => table.put(saved, "current"));
}
async function decode(blob: Blob) {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
  bitmap.close();
  return canvas;
}
export async function loadDraft() {
  const saved: Saved | undefined = await store("readonly", (table) =>
    table.get("current"),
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
    slots.push(crop(await decode(source), zoom, x, y, background, adjustments));
  }
  // Older drafts have only the names of the corner stickers.
  const stickers = (saved.options.stickers as (Placed | Sticker)[]).map(
    (sticker, i) => (typeof sticker === "string" ? place(sticker, i) : sticker),
  );
  return {
    project: {
      slots,
      count: saved.count,
      options: { ...saved.options, stickers },
    },
    active: saved.active,
    editing: saved.editing,
  };
}
export const hasDraft = () =>
  store("readonly", (table) => table.count("current"));
export const deleteDraft = () =>
  store("readwrite", (table) => table.delete("current"));
