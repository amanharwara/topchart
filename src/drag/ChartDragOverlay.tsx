import { DragOverlay, useDndContext } from "@dnd-kit/core";
import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import classNames from "../utils/classNames";

export type CoverPreview = {
  src?: string;
  backgroundColor?: string;
  objectFit?: CSSProperties["objectFit"];
  showTitle?: boolean;
};

export default function ChartDragOverlay() {
  const { active, activatorEvent } = useDndContext();
  const cover: CoverPreview | undefined = active?.data.current?.preview;
  const title = active?.data.current?.title;
  const isPointerDraggingTierCover =
    !!active?.data.current?.tierId &&
    !(activatorEvent instanceof KeyboardEvent);

  return createPortal(
    <DragOverlay dropAnimation={null} className="pointer-events-none">
      {cover && (
        <div
          aria-hidden="true"
          data-drag-preview
          style={{ backgroundColor: cover.backgroundColor }}
          className={classNames(
            cover.showTitle
              ? "flex h-full items-center gap-3 overflow-hidden rounded bg-slate-800 p-2 text-white shadow-lg"
              : "grid h-full w-full place-items-center overflow-hidden bg-slate-700 text-xs text-white shadow-lg",
            isPointerDraggingTierCover && "scale-90",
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
