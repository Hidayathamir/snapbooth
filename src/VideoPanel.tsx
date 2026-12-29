import { useRef, useState } from "react";
import { Clapperboard, Share2 } from "lucide-react";
import { getClip } from "./clip";
import { saveFile, shareFile } from "./files";
import type { Options } from "./composition";
import type { Shot } from "./session";

export default function VideoPanel({
  shots,
  options,
  saving,
  lock,
}: {
  shots: Shot[];
  options: Options;
  saving: boolean;
  lock: (saving: boolean) => void;
}) {
  const [message, tell] = useState("");
  const [failed, report] = useState("");
  const made = useRef<{ shots: Shot[]; options: Options; blob: Blob }>(null);
  if (!shots.some((shot) => getClip(shot.source)))
    return (
      <p className="text-sm mt-3">
        For a moving strip, turn on Video clip at the camera before you take the
        photos.
      </p>
    );
  async function make() {
    const old = made.current;
    const same =
      old?.options === options &&
      old.shots.length === shots.length &&
      old.shots.every((shot, i) => shot === shots[i]);
    if (same) return old.blob;
    const { video } = await import("./video");
    const blob = await video(shots, options, (part) =>
      tell(`Making the video… ${Math.round(part * 100)}%`),
    );
    made.current = { shots, options, blob };
    return blob;
  }
  async function run(share: boolean) {
    lock(true);
    report("");
    tell("Making the video…");
    let ready = false;
    try {
      const blob = await make();
      ready = true;
      const type = blob.type === "video/mp4" ? "mp4" : "webm";
      const name = `snapbooth-${Date.now()}.${type}`;
      if (!share) tell((await saveFile(blob, name)) || "Video saved.");
      else if (await shareFile(blob, name)) tell("");
      else {
        tell("");
        report("File sharing is unavailable. Use Download video instead.");
      }
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      tell("");
      if (!ready)
        report(
          "Could not make the video on this device. PNG and GIF still work.",
        );
      // Browsers permit sharing only for a few seconds after a tap.
      else if (share && name === "NotAllowedError")
        tell("The video is ready. Tap Share video again.");
      else if (name !== "AbortError")
        report("Could not save or share the video. Try again.");
    } finally {
      lock(false);
    }
  }
  return (
    <section className="mt-4" aria-label="Video strip">
      <h2>Video</h2>
      <div className="flex gap-3 flex-wrap">
        <button
          className="primary"
          disabled={saving}
          onClick={() => run(false)}
        >
          <Clapperboard /> Download video
        </button>
        <button
          className="secondary"
          disabled={saving}
          onClick={() => run(true)}
        >
          <Share2 /> Share video
        </button>
      </div>
      <p className="text-sm mt-2">
        Your clips play together in the strip. The video has no sound.
      </p>
      {message && <p role="status">{message}</p>}
      {failed && <p role="alert">{failed}</p>}
    </section>
  );
}
