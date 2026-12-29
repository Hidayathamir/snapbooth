import { useEffect, useRef, useState, type ReactNode } from "react";
import { Maximize, Minimize } from "lucide-react";
import { isApp } from "./files";

export default function Viewfinder({
  camera,
  available,
  children,
}: {
  camera: boolean;
  available: boolean;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [expanded, expand] = useState(false);
  const previous = useRef(camera);
  function exit() {
    expand(false);
    if (document.fullscreenElement === panel.current && panel.current)
      void document.exitFullscreen().catch(() => {});
  }
  useEffect(() => {
    if (previous.current && !camera) exit();
    previous.current = camera;
  }, [camera]);
  useEffect(() => {
    if (!expanded) return;
    function change() {
      if (document.fullscreenElement !== panel.current) expand(false);
    }
    function key(event: KeyboardEvent) {
      if (event.key === "Escape") exit();
      if (event.key !== "Tab") return;
      const items = panel.current?.querySelectorAll<HTMLElement>(
        "button:enabled,select:enabled",
      );
      if (!items?.length) return;
      const first = items[0],
        last = items[items.length - 1];
      if (
        event.shiftKey
          ? document.activeElement === first
          : document.activeElement === last
      ) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    }
    function back(event: Event) {
      event.preventDefault();
      exit();
    }
    button.current?.focus();
    document.addEventListener("appback", back);
    document.addEventListener("fullscreenchange", change);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("appback", back);
      document.removeEventListener("fullscreenchange", change);
      document.removeEventListener("keydown", key);
    };
  }, [expanded]);
  function toggle() {
    if (expanded) return exit();
    expand(true);
    // Capacitor closes native full screen at once. The app fills its window instead.
    if (isApp) return;
    if (document.fullscreenEnabled && panel.current?.requestFullscreen)
      void panel.current.requestFullscreen().catch(() => {
        /* Keep the window-sized view. */
      });
  }
  const label = expanded ? "Exit full screen" : "Full screen";
  return (
    <div
      ref={panel}
      className={expanded ? "viewfinder expanded" : "viewfinder"}
      role={expanded ? "dialog" : undefined}
      aria-modal={expanded || undefined}
      aria-label={expanded ? "Photo booth" : undefined}
    >
      {(available || expanded) && (
        <button
          ref={button}
          className="expand-control"
          onClick={toggle}
          title={label}
          aria-label={label}
        >
          {expanded ? <Minimize /> : <Maximize />}
        </button>
      )}
      {children}
    </div>
  );
}
