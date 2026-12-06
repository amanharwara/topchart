import { z } from "zod";
import type { MusicCollage } from "../stores/charts";

export type CollageSlot = {
  row: number;
  column: number;
  rowSpan: number;
  columnSpan: number;
};

export const collagePresets = [
  { value: "grid", label: "Grid", description: "Equal-sized covers" },
  {
    value: "featured",
    label: "Featured",
    description: "One large cover leads the chart",
  },
  {
    value: "mosaic",
    label: "Mosaic",
    description: "Alternating large and small squares · minimum 4 × 4",
  },
  {
    value: "centerpiece",
    label: "Centerpiece",
    description:
      "A large central square framed by small covers · minimum 4 × 4",
  },
] as const;

// Keep charts saved with the retired Wide preset on its replacement.
export const getCollagePresetId = (id?: string) =>
  id === "wide" ? "centerpiece" : (id ?? "grid");

export const getCollageMinimumSize = (id?: string) =>
  ["mosaic", "centerpiece"].includes(getCollagePresetId(id)) ? 4 : 1;

export const sortSlots = (slots: CollageSlot[]) =>
  [...slots].sort((a, b) => a.row - b.row || a.column - b.column);

export function containsCell(slot: CollageSlot, row: number, column: number) {
  return (
    row >= slot.row &&
    row < slot.row + slot.rowSpan &&
    column >= slot.column &&
    column < slot.column + slot.columnSpan
  );
}

export function validSlots(
  rows: number,
  columns: number,
  slots: CollageSlot[],
) {
  const occupied = new Set<number>();
  for (const slot of slots) {
    if (
      slot.row + slot.rowSpan > rows ||
      slot.column + slot.columnSpan > columns
    )
      return false;
    for (let row = slot.row; row < slot.row + slot.rowSpan; row++) {
      for (
        let column = slot.column;
        column < slot.column + slot.columnSpan;
        column++
      ) {
        const cell = row * columns + column;
        if (occupied.has(cell)) return false;
        occupied.add(cell);
      }
    }
  }
  return occupied.size === rows * columns;
}

const dimension = z.number().int().min(1).max(10);
export const CustomCollageLayoutParser = z
  .object({
    id: z.string().min(1).max(100),
    name: z.string().trim().min(1).max(80),
    rows: dimension,
    columns: dimension,
    slots: z
      .array(
        z.object({
          row: z.number().int().min(0).max(9),
          column: z.number().int().min(0).max(9),
          rowSpan: dimension,
          columnSpan: dimension,
        }),
      )
      .min(1)
      .max(100),
  })
  .refine((layout) => validSlots(layout.rows, layout.columns, layout.slots), {
    message: "Layout slots must fill the grid without overlapping.",
  });
export type CustomCollageLayout = z.infer<typeof CustomCollageLayoutParser>;

export function presetSlots(layout: string, rows: number, columns: number) {
  layout = getCollagePresetId(layout);
  const slots: CollageSlot[] = [];
  if (layout === "centerpiece" && rows >= 4 && columns >= 4) {
    // Leave a border of small square covers around the central artwork.
    const span = Math.min(rows, columns) - 2;
    slots.push({
      row: Math.floor((rows - span) / 2),
      column: Math.floor((columns - span) / 2),
      rowSpan: span,
      columnSpan: span,
    });
  }
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      if (slots.some((slot) => containsCell(slot, row, column))) continue;
      let rowSpan = 1;
      let columnSpan = 1;
      if (
        (layout === "featured" && row === 0 && column === 0) ||
        (layout === "mosaic" &&
          row % 2 === 0 &&
          column % 2 === 0 &&
          (Math.floor(row / 2) + Math.floor(column / 2)) % 2 === 0)
      ) {
        if (
          row + 1 < rows &&
          column + 1 < columns &&
          !slots.some(
            (slot) =>
              containsCell(slot, row, column + 1) ||
              containsCell(slot, row + 1, column) ||
              containsCell(slot, row + 1, column + 1),
          )
        ) {
          rowSpan = 2;
          columnSpan = 2;
        }
      }
      slots.push({ row, column, rowSpan, columnSpan });
    }
  }
  return sortSlots(slots);
}

export function getCollageLayout(options: MusicCollage) {
  const custom = options.customLayouts?.find(
    (layout) => layout.id === options.layout,
  );
  if (custom) return { ...custom, slots: sortSlots(custom.slots) };
  const minimum = getCollageMinimumSize(options.layout);
  const rows = Math.max(minimum, options.rows);
  const columns = Math.max(minimum, options.columns);
  return {
    rows,
    columns,
    slots: presetSlots(options.layout ?? "grid", rows, columns),
  };
}

export function applyCollageLayout(options: MusicCollage, id: string) {
  const custom = options.customLayouts?.find((layout) => layout.id === id);
  options.layout = custom ? id : getCollagePresetId(id);
  if (custom) {
    options.rows = custom.rows;
    options.columns = custom.columns;
  } else {
    const minimum = getCollageMinimumSize(id);
    options.rows = Math.max(minimum, options.rows);
    options.columns = Math.max(minimum, options.columns);
  }
}

export function mergeSlots(slots: CollageSlot[], selection: CollageSlot) {
  const next: CollageSlot[] = [];
  for (const slot of slots) {
    const overlaps =
      slot.row < selection.row + selection.rowSpan &&
      slot.row + slot.rowSpan > selection.row &&
      slot.column < selection.column + selection.columnSpan &&
      slot.column + slot.columnSpan > selection.column;
    if (!overlaps) {
      next.push(slot);
      continue;
    }
    // Split intersecting slots so reshaping a region never leaves a hole.
    for (let row = slot.row; row < slot.row + slot.rowSpan; row++) {
      for (
        let column = slot.column;
        column < slot.column + slot.columnSpan;
        column++
      ) {
        if (!containsCell(selection, row, column))
          next.push({ row, column, rowSpan: 1, columnSpan: 1 });
      }
    }
  }
  return sortSlots([...next, selection]);
}

export function adjacentSlot(slots: CollageSlot[], index: number, key: string) {
  const source = slots[index];
  if (!source) return index;
  const horizontal = key === "ArrowLeft" || key === "ArrowRight";
  const backwards = key === "ArrowLeft" || key === "ArrowUp";
  const start = horizontal ? source.column : source.row;
  const end = start + (horizontal ? source.columnSpan : source.rowSpan);
  const crossStart = horizontal ? source.row : source.column;
  const crossEnd =
    crossStart + (horizontal ? source.rowSpan : source.columnSpan);
  let best = index;
  let distance = Infinity;
  slots.forEach((slot, candidate) => {
    const candidateStart = horizontal ? slot.column : slot.row;
    const candidateEnd =
      candidateStart + (horizontal ? slot.columnSpan : slot.rowSpan);
    const candidateCrossStart = horizontal ? slot.row : slot.column;
    const candidateCrossEnd =
      candidateCrossStart + (horizontal ? slot.rowSpan : slot.columnSpan);
    if (
      candidate === index ||
      (backwards ? candidateEnd > start : candidateStart < end)
    )
      return;
    const primary = backwards ? start - candidateEnd : candidateStart - end;
    const overlap =
      Math.min(crossEnd, candidateCrossEnd) -
      Math.max(crossStart, candidateCrossStart);
    const score =
      (overlap > 0 ? 0 : 1000) +
      primary * 100 +
      Math.abs(crossStart - candidateCrossStart);
    if (score < distance) {
      distance = score;
      best = candidate;
    }
  });
  return best;
}

export const collageSpacing = { none: 0, small: 8, medium: 16, large: 24 };
