import { useEffect, useRef, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

const names = ["Shoot", "Check", "Decorate", "Save"];

/** The same place on every step for: go back, where am I, and undo. */
export default function TopBar({
  title,
  step,
  back,
  disabled,
  children,
}: {
  title: string;
  step: number;
  back: () => void;
  disabled: boolean;
  children?: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  // Tell screen readers about the new step, and start at its top.
  useEffect(() => {
    scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [title]);
  return (
    <header className="top-bar">
      <button
        className="icon"
        aria-label="Back"
        title="Back"
        disabled={disabled}
        onClick={back}
      >
        <ChevronLeft />
      </button>
      <div className="where">
        <h1 ref={heading} tabIndex={-1}>
          {title}
        </h1>
        {/* A small strip that fills one frame for each step. */}
        <ol aria-label={`Step ${step + 1} of ${names.length}`}>
          {names.map((name, i) => (
            <li
              key={name}
              data-done={i <= step}
              aria-current={i === step ? "step" : undefined}
              aria-label={name}
            />
          ))}
        </ol>
      </div>
      <div className="top-tools">{children}</div>
    </header>
  );
}
