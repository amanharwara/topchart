import { useDndContext } from "@dnd-kit/core";
import { Focusable } from "react-aria-components";
import { useEffect, useRef, useState } from "react";
import { Tooltip } from "../components/Tooltip";
import classNames from "../utils/classNames";

export default function DragModeToggle({
  moveMode,
  onChange,
}: {
  moveMode: boolean;
  onChange: (move: boolean) => void;
}) {
  const { active } = useDndContext();
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);
  const touchOrigin = useRef<{ x: number; y: number } | null>(null);

  const clearHold = () => {
    if (holdTimer.current !== null) clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };

  useEffect(
    () => () => {
      if (holdTimer.current !== null) clearTimeout(holdTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!tooltipOpen) return;
    const dismiss = (event: PointerEvent) => {
      if (!buttonRef.current?.contains(event.target as Node))
        setTooltipOpen(false);
    };
    document.addEventListener("pointerdown", dismiss, true);
    return () => document.removeEventListener("pointerdown", dismiss, true);
  }, [tooltipOpen]);

  return (
    <Tooltip
      content="Drag mode"
      placement="top"
      isOpen={tooltipOpen}
      onOpenChange={setTooltipOpen}
    >
      <Focusable isDisabled={!!active}>
        <button
          ref={buttonRef}
          type="button"
          role="switch"
          aria-label="Move mode"
          aria-checked={moveMode}
          aria-description="On moves covers. Off swaps covers."
          disabled={!!active}
          onPointerDown={(event) => {
            clearHold();
            longPressed.current = false;
            touchOrigin.current = null;
            if (event.pointerType !== "touch" || !event.isPrimary) return;
            touchOrigin.current = { x: event.clientX, y: event.clientY };
            holdTimer.current = setTimeout(() => {
              holdTimer.current = null;
              longPressed.current = true;
              setTooltipOpen(true);
            }, 500);
          }}
          onPointerMove={(event) => {
            const origin = touchOrigin.current;
            if (
              origin &&
              Math.hypot(event.clientX - origin.x, event.clientY - origin.y) >
                10
            )
              clearHold();
          }}
          onPointerUp={clearHold}
          onPointerLeave={clearHold}
          onPointerCancel={() => {
            clearHold();
            touchOrigin.current = null;
            longPressed.current = false;
            setTooltipOpen(false);
          }}
          onContextMenu={(event) => event.preventDefault()}
          onClick={(event) => {
            if (longPressed.current) {
              longPressed.current = false;
              event.preventDefault();
              return;
            }
            setTooltipOpen(false);
            onChange(!moveMode);
          }}
          className={classNames(
            "ui-button absolute bottom-3 right-3 z-20 flex h-11 select-none items-center gap-2 px-3.5 text-sm [-webkit-touch-callout:none]",
            moveMode && "ui-button-primary",
          )}
        >
          <svg
            aria-hidden="true"
            className="h-4 w-4"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path
              d={
                moveMode
                  ? "M10 2v16M2 10h16M7 5l3-3 3 3M7 15l3 3 3-3M5 7l-3 3 3 3M15 7l3 3-3 3"
                  : "M3 6h14m-4-4 4 4-4 4M17 14H3m4-4-4 4 4 4"
              }
            />
          </svg>
          {moveMode ? "Move" : "Swap"}
        </button>
      </Focusable>
    </Tooltip>
  );
}
