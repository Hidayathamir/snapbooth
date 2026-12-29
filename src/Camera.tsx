import { useEffect, useRef, useState } from "react";
import { Camera as Lens, SwitchCamera, X } from "lucide-react";
import { frame, type Shot } from "./session";
import { remaining } from "./countdown";
import { recorder, setClip } from "./clip";

type Props = {
  duration: number;
  rear: boolean;
  /** Also record a short clip before each photo. */
  filming: boolean;
  film: (value: boolean) => void;
  fallback: () => void;
  flip: () => void;
  onShot: (shot: Shot) => void;
  onClose: () => void;
  onError: () => void;
  lock: (value: boolean) => void;
  retake: boolean;
  emptyCount: number;
};
export default function Camera({
  duration,
  rear,
  filming,
  film,
  fallback,
  flip,
  onShot,
  onClose,
  onError,
  lock,
  retake,
  emptyCount,
}: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [flash, setFlash] = useState(false);
  const [lit, setLit] = useState(false);
  const timer = useRef(0);
  const clip = useRef<ReturnType<typeof recorder>>(null);
  const save = useRef(onShot);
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
    open();
    return () => {
      closed = true;
      stop();
      clearInterval(timer.current);
      clip.current?.stop();
    };
  }, [onError, rear, fallback]);
  function cancel() {
    setLit(false);
    clearInterval(timer.current);
    clip.current?.stop();
    clip.current = null;
    lock(false);
    setSeconds(0);
  }
  function capture(total = 1) {
    let start = performance.now();
    lock(true);
    setSeconds(duration);
    if (filming) clip.current = recorder(video.current!, !rear);
    timer.current = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const left = remaining(elapsed, duration);
      if (flash) setLit(left > 0 && elapsed >= duration * 1000 - 550);
      setSeconds(left);
      if (!left) {
        try {
          const shot = frame(video.current!, !rear);
          setClip(shot.source, clip.current?.take());
          save.current(shot);
          if (--total === 0) cancel();
          else {
            start = performance.now();
            setSeconds(duration);
          }
        } catch {
          cancel();
          onError();
        }
      }
    }, 50);
  }
  return (
    <>
      <video
        muted
        playsInline
        ref={video}
        className={`absolute inset-0 size-full object-cover ${rear ? "" : "-scale-x-100"}`}
      />
      <button
        className="secondary absolute right-4 top-4 text-sm"
        disabled={!ready || seconds > 0}
        onClick={flip}
      >
        <SwitchCamera />
        {rear ? "Use front" : "Use back"}
      </button>
      {!ready && <span>Waiting for camera…</span>}
      {!rear && !seconds && (
        <button
          aria-label="Screen flash"
          aria-pressed={flash}
          className="secondary absolute left-4 top-4 text-sm"
          disabled={!ready}
          onClick={() => setFlash(!flash)}
        >
          Flash: {flash ? "On" : "Off"}
        </button>
      )}
      {seconds ? (
        filming && <span className="clip-control recording">● Clip</span>
      ) : (
        <button
          aria-label="Video clip"
          aria-pressed={filming}
          className="secondary clip-control text-sm"
          disabled={!ready}
          onClick={() => film(!filming)}
        >
          Video clip: {filming ? "On" : "Off"}
        </button>
      )}
      {lit && <div aria-hidden="true" className="screen-flash" />}
      {seconds > 0 && (
        <strong
          className="relative text-7xl drop-shadow-lg"
          aria-live="assertive"
        >
          {seconds}
        </strong>
      )}
      <div className="camera-controls absolute bottom-5 flex gap-2">
        <button
          className="primary"
          disabled={!ready}
          onClick={seconds ? cancel : () => capture()}
        >
          <Lens />
          {seconds ? "Cancel" : retake ? "Retake" : "Take photo"}
        </button>
        {!seconds && !retake && emptyCount > 1 && (
          <button
            className="secondary"
            disabled={!ready}
            onClick={() => capture(emptyCount)}
          >
            Take all ({emptyCount})
          </button>
        )}
        <button
          className="secondary"
          aria-label="Close camera"
          onClick={() => {
            cancel();
            onClose();
          }}
        >
          <X />
        </button>
      </div>
    </>
  );
}
