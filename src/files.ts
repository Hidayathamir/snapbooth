import { Capacitor, registerPlugin } from "@capacitor/core";

type NativeFile = { name: string; type: string; data: string };
const Files = registerPlugin<{
  save(file: NativeFile): Promise<{ folder: string }>;
  share(file: NativeFile): Promise<void>;
}>("Files");

export const isApp = Capacitor.isNativePlatform();

function encode(blob: Blob, name: string) {
  return new Promise<NativeFile>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const data = String(reader.result).split(",")[1];
      resolve({ name, type: blob.type, data });
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Saves the file. The app returns a message, because it has no download bar. */
export async function saveFile(blob: Blob, name: string) {
  if (isApp) {
    const { folder } = await Files.save(await encode(blob, name));
    return folder && `Saved to ${folder}.`;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  link.click();
  return "";
}

/** Opens the share menu. Returns false if this browser cannot share files. */
export async function shareFile(blob: Blob, name: string) {
  if (isApp) {
    await Files.share(await encode(blob, name));
    return true;
  }
  const data = { files: [new File([blob], name, { type: blob.type })] };
  if (!navigator.share || !navigator.canShare?.(data)) return false;
  await navigator.share(data);
  return true;
}
