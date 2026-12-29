import { useEffect, useRef, useState } from "react";
import { Camera as Lens, X } from "lucide-react";
import { frame } from "./session";
import { remaining } from "./countdown";

type Props = {
  onShot: (shot: HTMLCanvasElement) => void;
  onClose: () => void;
  onError: () => void;
  lock: (value: boolean) => void;
  retake: boolean;
};
export default function Camera({
  onShot,
  onClose,
  onError,
  lock,
  retake,
}: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const timer = useRef(0);
  useEffect(() => {
    let closed = false;
    let stream: MediaStream | undefined;
    function stop() {
      stream?.getTracks().forEach((track) => track.stop());
    }
    async function open() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1440 } },
          audio: false,
        });
        if (closed) return stop();
        stream.getVideoTracks()[0].onended = onError;
        video.current!.srcObject = stream;
        await video.current!.play();
        if (!closed) setReady(true);
      } catch {
        if (!closed) onError();
      }
    }
    open();
    return () => {
      closed = true;
      stop();
      clearInterval(timer.current);
    };
  }, [onError]);
  function cancel() {
    clearInterval(timer.current);
    lock(false);
    setSeconds(0);
  }
  function capture() {
    const start = performance.now();
    lock(true);
    setSeconds(3);
    timer.current = window.setInterval(() => {
      const left = remaining(performance.now() - start);
      setSeconds(left);
      if (!left) {
        cancel();
        try {
          onShot(frame(video.current!, true));
        } catch {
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
        className="absolute inset-0 size-full object-cover -scale-x-100"
      />
      {!ready && <span>Waiting for camera…</span>}
      {seconds > 0 && (
        <strong
          className="relative text-7xl drop-shadow-lg"
          aria-live="assertive"
        >
          {seconds}
        </strong>
      )}
      <div className="absolute bottom-5 flex gap-2">
        <button
          className="primary"
          disabled={!ready}
          onClick={seconds ? cancel : capture}
        >
          <Lens />
          {seconds ? "Cancel" : retake ? "Retake" : "Take photo"}
        </button>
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
