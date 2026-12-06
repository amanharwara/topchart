import type { Active, Over } from "@dnd-kit/core";

export function tierDropPreview(
  active: Active | null,
  over: Over | null,
  moveMode: boolean,
) {
  const source = active?.data.current;
  const destination = over?.data.current;
  if (!source?.itemId || !source.tierId || !destination?.tierId) return null;
  if (source.itemId === destination.itemId) return null;
  if (!moveMode) return null;

  return {
    itemId: source.itemId as string,
    tierId: destination.tierId as string,
    overItemId: destination.itemId as string | undefined,
    title: source.title as string,
    image: source.preview?.src as string | undefined,
  };
}
