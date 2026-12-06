import type { Announcements } from "@dnd-kit/core";

export const chartAnnouncements = (moveMode: boolean): Announcements => ({
  onDragStart: ({ active }) =>
    `Picked up ${active.data.current?.title || "cover"}. ${
      active.data.current?.kind === "cover-result"
        ? "Choose a chart position to add this cover."
        : moveMode
          ? "Drop to move."
          : "Drop on another cover to swap."
    }`,
  onDragOver: ({ active, over }) =>
    over
      ? `${active.data.current?.title || "Cover"} was moved over ${over.data.current?.position}.`
      : "Choose a chart position.",
  onDragEnd: ({ active, over }) =>
    over
      ? `Dropped ${active.data.current?.title || "cover"} at ${over.data.current?.position}.`
      : "No drop position selected.",
  onDragCancel: () => "Drag canceled.",
});
