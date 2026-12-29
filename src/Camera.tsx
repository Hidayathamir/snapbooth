import { useEffect, useRef, useState } from "react";
import {
  Clapperboard,
  Images,
  Maximize,
  Square,
  SwitchCamera,
  Timer,
  X,
  Zap,
} from "lucide-react";
import Photo from "./Photo";
import { frame, type Shot } from "./session";
import { remaining } from "./countdown";
import { recorder, setClip } from "./clip";
import { isApp } from "./files";

export type Settings = {
  duration: number;
  rear: boolean;
  flash: boolean;
  /** Also record a short clip before each photo. */
  clip: boolean;
  /** One tap takes all the missing photos. */
  all: boolean;
};
const times = [3, 5, 10];

export default function Camera({
  settings,
  set,
  shots,
  active,
  onShot,
  onClose,
  onError,
  fallback,
  lock,
}: {
  settings: Settings;
  set: (patch: Partial<Settings>) => void;
  shots: (Shot | null)[];
  active: number;
  onShot: (shot: Shot) => void;
  onClose: () => void;
  onError: () => void;
  fallback: () => void;
  lock: (value: boolean) => void;
}) {
  const { duration, rear, flash, clip: filming, all } = settings;
  const screen = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const shutter = useRef<HTMLButtonElement>(null);
  const [ready, setReady] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [lit, setLit] = useState(false);
  const timer = useRef(0);
  const clip = useRef<ReturnType<typeof recorder>>(null);
  const save = useRef(onShot);
  const retake = !!shots[active];
  const missing = shots.filter((shot) => !shot).length;
  const total = all && !retake ? missing : 1;
  useEffect(() => {
    save.current = onShot;
  }, [onShot]);
  useEffect(() => {
    let closed = false;
    let stream: MediaStream | undefined;
    function stop() {
      stream?.getTracks().forEach((track) => track.stop());
    }
    async function open() {
      setReady(false);
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: rear ? { exact: "environment" } : "user",
            width: { ideal: 1440 },
          },
          audio: false,
        });
        if (closed) return stop();
        stream.getVideoTracks()[0].onended = onError;
        video.current!.srcObject = stream;
        await video.current!.play();
        if (!closed) setReady(true);
      } catch {
        if (!closed) {
          if (rear) fallback();
          else onError();
        }
      }
    }
    void open();
    return () => {
      closed = true;
      stop();
      clearInterval(timer.current);
      clip.current?.stop();
    };
  }, [onError, rear, fallback]);
  useEffect(() => {
    if (ready) shutter.current?.focus();
  }, [ready]);
  // Leaving the camera also leaves full screen.
  useEffect(
    () => () => {
      if (document.fullscreenElement)
        void document.exitFullscreen().catch(() => {});
    },
    [],
  );
  function cancel() {
    setLit(false);
    clearInterval(timer.current);
    clip.current?.stop();
    clip.current = null;
    lock(false);
    setSeconds(0);
  }
  function close() {
    cancel();
    onClose();
  }
  useEffect(() => {
    function key(event: KeyboardEvent) {
      // In full screen, the browser uses Escape first.
      if (event.key === "Escape" && !document.fullscreenElement) close();
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  });
  function capture() {
    let left = total;
    let start = performance.now();
    lock(true);
    setSeconds(duration);
    if (filming) clip.current = recorder(video.current!, !rear);
    timer.current = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const rest = remaining(elapsed, duration);
      if (flash && !rear) setLit(rest > 0 && elapsed >= duration * 1000 - 550);
      setSeconds(rest);
      if (rest) return;
      try {
        const shot = frame(video.current!, !rear);
        setClip(shot.source, clip.current?.take());
        if (--left === 0) cancel();
        else {
          start = performance.now();
          setSeconds(duration);
        }
        save.current(shot);
      } catch {
        cancel();
        onError();
      }
    }, 50);
  }
  const action = retake
    ? "Retake photo"
    : total > 1
      ? `Take ${total} photos`
      : "Take photo";
  return (
    <section
      className="shoot"
      ref={screen}
      role="dialog"
      aria-modal="true"
      aria-label="Camera"
      data-counting={seconds > 0}
    >
      <div className="shoot-top">
        <button
          className="icon"
          aria-label="Close camera"
          title="Close camera"
          onClick={close}
        >
          <X />
        </button>
        <ol className="progress" aria-label="Photos in this strip">
          {shots.map((shot, i) => (
            <li
              key={i}
              aria-current={i === active || undefined}
              aria-label={`Photo ${i + 1}${shot ? ", taken" : ""}`}
            >
              {shot ? <Photo shot={shot.image} /> : i + 1}
            </li>
          ))}
        </ol>
        <button
          className="icon"
          aria-label={rear ? "Use front camera" : "Use back camera"}
          title={rear ? "Use front camera" : "Use back camera"}
          disabled={!ready || seconds > 0}
          onClick={() => set({ rear: !rear })}
        >
          <SwitchCamera />
        </button>
      </div>
      <div className="lens">
        <video
          muted
          playsInline
          ref={video}
          className={rear ? "" : "-scale-x-100"}
        />
        {!ready && <p role="status">Starting the camera…</p>}
        {seconds > 0 && (
          <>
            <strong className="count" aria-live="assertive" key={seconds}>
              {seconds}
            </strong>
            {filming && <span className="recording">● Clip</span>}
          </>
        )}
      </div>
      {lit && <div aria-hidden="true" className="screen-flash" />}
      <div className="shoot-options" aria-label="Camera options" role="group">
        <button
          aria-label={`Timer: ${duration} seconds`}
          disabled={seconds > 0}
          onClick={() =>
            set({ duration: times[(times.indexOf(duration) + 1) % 3] })
          }
        >
          <Timer />
          Timer <b>{duration} s</b>
        </button>
        <button
          aria-label="Take all photos with one tap"
          aria-pressed={all}
          disabled={seconds > 0}
          onClick={() => set({ all: !all })}
        >
          <Images />
          Take <b>{all ? "All" : "One"}</b>
        </button>
        <button
          aria-label="Video clip"
          aria-pressed={filming}
          disabled={seconds > 0}
          onClick={() => set({ clip: !filming })}
        >
          <Clapperboard />
          Clip <b>{filming ? "On" : "Off"}</b>
        </button>
        {!rear && (
          <button
            aria-label="Screen flash"
            aria-pressed={flash}
            disabled={seconds > 0}
            onClick={() => set({ flash: !flash })}
          >
            <Zap />
            Flash <b>{flash ? "On" : "Off"}</b>
          </button>
        )}
        {!isApp && document.fullscreenEnabled && (
          <button
            aria-label="Full screen"
            disabled={seconds > 0}
            onClick={() =>
              void (
                document.fullscreenElement
                  ? document.exitFullscreen()
                  : screen.current!.requestFullscreen()
              ).catch(() => {})
            }
          >
            <Maximize />
            Full <b>Screen</b>
          </button>
        )}
      </div>
      <div className="shutter-area">
        <button
          ref={shutter}
          className="shutter"
          aria-label={seconds ? "Stop" : action}
          disabled={!ready}
          onClick={seconds ? cancel : capture}
        >
          {seconds > 0 && <Square fill="currentColor" />}
        </button>
        <p aria-hidden="true">{seconds ? "Tap to stop" : action}</p>
      </div>
    </section>
  );
}
