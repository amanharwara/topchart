import type { Chart } from "../stores/charts";

export type KeyboardDestination = {
  id: string;
  preferredColumn: number;
};

export const tierEndId = (tierId: string) => `tier-row-${tierId}`;

function getDropRows(chart: Chart, sourceId: string): string[][] {
  if (chart.type === "tier-list") {
    return chart.options.tiers.map((tier) => {
      const ids = tier.items.map((item) => item.id);
      // The last cover already represents the final position in its own tier.
      if (!ids.includes(sourceId)) ids.push(tierEndId(tier.id));
      return ids;
    });
  }
  if (chart.type === "musicCollage") {
    const { rows, columns, items } = chart.options;
    return Array.from({ length: rows }, (_, row) =>
      items.slice(row * columns, (row + 1) * columns).map((item) => item.id)
    );
  }
  return [];
}

export function nextKeyboardDestination(
  chart: Chart,
  sourceId: string,
  current: KeyboardDestination | null,
  key: string
): KeyboardDestination | null {
  const rows = getDropRows(chart, sourceId);
  const currentId = current?.id ?? sourceId;
  const row = rows.findIndex((ids) => ids.includes(currentId));
  if (row === -1) {
    // A cover from the sidebar enters at the first chart position.
    const first = rows[0]?.[0];
    return first ? { id: first, preferredColumn: 0 } : null;
  }

  const column = rows[row]!.indexOf(currentId);
  const horizontal = key === "ArrowLeft" || key === "ArrowRight";
  const step = key === "ArrowUp" || key === "ArrowLeft" ? -1 : 1;
  const destinationRow = rows[horizontal ? row : row + step];
  const preferredColumn = horizontal
    ? column + step
    : (current?.preferredColumn ?? column);
  const id = horizontal
    ? destinationRow?.[preferredColumn]
    : destinationRow?.[Math.min(preferredColumn, destinationRow.length - 1)];
  return id ? { id, preferredColumn } : current;
}
