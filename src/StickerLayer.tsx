import { useRef, type RefObject } from "react";
import { spot, stickerSize, type Placed } from "./composition";

/** Handles over the preview. Drag them, or use the arrow keys. */
export default function StickerLayer({
  canvas,
  stickers,
  active,
  disabled,
  select,
  change,
}: {
  canvas: RefObject<HTMLCanvasElement | null>;
  stickers: Placed[];
  active: number;
  disabled: boolean;
  select: (index: number) => void;
  change: (index: number, patch: Partial<Placed>) => void;
}) {
  // Where the finger and the sticker were when the drag started. The browser can
  // send many moves before a redraw, so each move is measured from here.
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    from: { x: number; y: number };
  } | null>(null);
  const [width, height] = [
    canvas.current?.width ?? 1200,
    canvas.current?.height ?? 3480,
  ];
  function move(
    index: number,
    dx: number,
    dy: number,
    // The drawn position, because it can be limited by the edge.
    at = spot(stickers[index], width, height),
  ) {
    const next = spot(
      { x: (at.x + dx) / width, y: (at.y + dy) / height },
      width,
      height,
    );
    change(index, { x: next.x / width, y: next.y / height });
  }
  return stickers.map((sticker, i) => {
    const { x, y } = spot(sticker, width, height);
    return (
      <button
        key={i}
        className="sticker"
        aria-label={`Move ${sticker.name} ${i + 1}`}
        aria-pressed={i === active}
        disabled={disabled}
        style={{
          left: `${(x / width) * 100}%`,
          top: `${(y / height) * 100}%`,
          width: `${((stickerSize * sticker.scale) / width) * 100}%`,
          transform: `translate(-50%, -50%) rotate(${sticker.angle}deg)`,
        }}
        onFocus={() => select(i)}
        onClick={() => select(i)}
        onPointerDown={(e) => {
          if (!e.isPrimary) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            from: { x, y },
          };
          select(i);
        }}
        onPointerMove={(e) => {
          const start = drag.current;
          const shown = canvas.current?.clientWidth;
          if (!start || start.id !== e.pointerId || !shown) return;
          const scale = width / shown;
          move(
            i,
            (e.clientX - start.x) * scale,
            (e.clientY - start.y) * scale,
            start.from,
          );
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onKeyDown={(e) => {
          const dx =
            Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
          const dy =
            Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
          if (!dx && !dy) return;
          e.preventDefault();
          move(i, dx * 30, dy * 30);
        }}
      />
    );
  });
}
