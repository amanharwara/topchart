import type { Announcements } from "@dnd-kit/core";

export const chartAnnouncements: Announcements = {
  onDragStart: ({ active }) =>
    `Picked up ${active.data.current?.title || "cover"}.`,
  onDragOver: ({ active, over }) =>
    over
      ? `${active.data.current?.title || "Cover"} was moved over ${over.data.current?.position}.`
      : "Choose a chart position.",
  onDragEnd: ({ active, over }) =>
    over
      ? `Dropped ${active.data.current?.title || "cover"} at ${over.data.current?.position}.`
      : "No drop position selected.",
  onDragCancel: () => "Move canceled.",
};
