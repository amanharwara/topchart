import { useDraggable } from "@dnd-kit/core";
import type { CoverPreview } from "../drag/ChartDragOverlay";
import { useId } from "react";

export const useResultDrag = ({
  isDraggable,
  title,
  image,
  preview = { src: image.content },
}: {
  isDraggable: boolean;
  image: {
    id: string | undefined;
    content?: string;
  };
  title?: string;
  preview?: CoverPreview;
}) => {
  const id = useId();
  const { attributes, listeners, isDragging, setNodeRef } = useDraggable({
    id: `cover-art-result-${id}`,
    disabled: !isDraggable,
    data: {
      kind: "cover-result",
      title,
      image,
      preview,
    },
  });

  return isDraggable
    ? {
        ref: setNodeRef,
        style: { opacity: isDragging ? 0.4 : undefined },
        ...attributes,
        "aria-label": title,
        ...listeners,
      }
    : {};
};
