import { DragOverlay, useDndContext } from "@dnd-kit/core";
import type { Modifier } from "@dnd-kit/core";
import { getEventCoordinates } from "@dnd-kit/utilities";
import { useContext, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import classNames from "../utils/classNames";
import { DragMoveContext } from "./dragMode";

export type CoverPreview = {
  src?: string;
  backgroundColor?: string;
  objectFit?: CSSProperties["objectFit"];
  showTitle?: boolean;
};

// Keep the swap thumbnail beside the pointer so the highlighted cover stays visible.
const offsetSwapPreview: Modifier = ({
  activatorEvent,
  activeNodeRect,
  over,
  transform,
}) => {
  if (!activeNodeRect) return transform;
  const pointer = activatorEvent && getEventCoordinates(activatorEvent);
  return {
    ...transform,
    x:
      transform.x +
      (pointer
        ? pointer.x - activeNodeRect.left
        : (over?.rect.width ?? activeNodeRect.width)) +
      12,
    y: transform.y + (pointer ? pointer.y - activeNodeRect.top + 12 : 0),
  };
};

export default function ChartDragOverlay() {
  const { active, activatorEvent } = useDndContext();
  const moveMode = useContext(DragMoveContext);
  const isSwapDrag =
    !!active && !moveMode && active.data.current?.kind !== "cover-result";
  const cover: CoverPreview | undefined = active?.data.current?.preview;
  const title = active?.data.current?.title;
  const isPointerDraggingTierCover =
    !!active?.data.current?.tierId &&
    !(activatorEvent instanceof KeyboardEvent);

  return createPortal(
    <DragOverlay
      dropAnimation={null}
      className="pointer-events-none"
      style={isSwapDrag ? { width: 72, height: 72 } : undefined}
      modifiers={isSwapDrag ? [offsetSwapPreview] : undefined}
    >
      {cover && (
        <div
          aria-hidden="true"
          data-drag-preview
          style={{ backgroundColor: cover.backgroundColor }}
          className={classNames(
            cover.showTitle
              ? "flex h-full items-center gap-3 overflow-hidden rounded bg-slate-800 p-2 text-white shadow-lg"
              : "grid h-full w-full place-items-center overflow-hidden bg-slate-700 text-xs text-white shadow-lg",
            isSwapDrag
              ? "rounded opacity-80 ring-2 ring-white/80"
              : isPointerDraggingTierCover && "scale-90",
          )}
        >
          {cover.src && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={cover.src}
              alt=""
              draggable={false}
              className={
                cover.showTitle
                  ? "h-full aspect-square object-cover"
                  : "h-full w-full object-cover"
              }
              style={{ objectFit: cover.objectFit }}
            />
          )}
          {(cover.showTitle || !cover.src) && (
            <span className="line-clamp-2">{title}</span>
          )}
        </div>
      )}
    </DragOverlay>,
    document.body,
  );
}
