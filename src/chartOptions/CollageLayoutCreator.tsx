import { useState } from "react";
import Button from "../components/Button";
import Input from "../components/Input";
import { Modal } from "../components/Modal";
import { Select } from "../components/Select";
import {
  applyCollageLayout,
  containsCell,
  CustomCollageLayoutParser,
  mergeSlots,
  presetSlots,
  sortSlots,
  type CollageSlot,
  type CustomCollageLayout,
} from "../musicCollage/layouts";
import { updateMusicCollageOptions, useSelectedChart } from "../stores/charts";
import {
  closeCollageLayoutCreator,
  useCollageLayoutCreator,
} from "../stores/collageLayoutCreator";
import { useCollageLayoutPreferences } from "../stores/collageLayoutPreferences";

const colors = ["#bfdbfe", "#c7d2fe", "#a7f3d0", "#fde68a", "#fecdd3"];
type Cell = { row: number; column: number };

function LayoutCreator({
  initial,
  onSave,
  onClose,
}: {
  initial: CustomCollageLayout;
  onSave: (layout: CustomCollageLayout) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial.name);
  const [rows, setRows] = useState(initial.rows);
  const [columns, setColumns] = useState(initial.columns);
  const [slots, setSlots] = useState(initial.slots);
  const [history, setHistory] = useState<CollageSlot[][]>([]);
  const [anchor, setAnchor] = useState<Cell | null>(null);
  const [end, setEnd] = useState<Cell | null>(null);
  const [error, setError] = useState("");
  const selection = anchor
    ? {
        row: Math.min(anchor.row, end?.row ?? anchor.row),
        column: Math.min(anchor.column, end?.column ?? anchor.column),
        rowSpan: Math.abs(anchor.row - (end?.row ?? anchor.row)) + 1,
        columnSpan:
          Math.abs(anchor.column - (end?.column ?? anchor.column)) + 1,
      }
    : null;

  const changeSlots = (next: CollageSlot[]) => {
    setHistory([...history, slots]);
    setSlots(next);
    setAnchor(null);
    setEnd(null);
  };
  const resize = (nextRows: number, nextColumns: number) => {
    setRows(nextRows);
    setColumns(nextColumns);
    setSlots(presetSlots("grid", nextRows, nextColumns));
    setHistory([]);
    setAnchor(null);
    setEnd(null);
  };

  return (
    <Modal
      title="Layout creator"
      aria-label="Layout creator"
      isOpen
      setOpen={onClose}
      className="w-[calc(100vw-2rem)] !min-w-0 sm:w-[36rem]"
    >
      <form
        className="flex min-h-0 flex-1 flex-col overflow-hidden"
        onSubmit={(event) => {
          event.preventDefault();
          const result = CustomCollageLayoutParser.safeParse({
            ...initial,
            name,
            rows,
            columns,
            slots,
          });
          if (!result.success) {
            setError("Enter a layout name (up to 80 characters).");
            return;
          }
          onSave(result.data);
        }}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Layout name
            <Input
              value={name}
              maxLength={80}
              autoFocus
              required
              onChange={(event) => {
                setName(event.target.value);
                setError("");
              }}
              placeholder="My layout"
            />
          </label>
          <div className="flex gap-3">
            {(["Rows", "Columns"] as const).map((label) => (
              <div key={label} className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-sm font-semibold">{label}</span>
                <Select
                  aria-label={label}
                  value={String(label === "Rows" ? rows : columns)}
                  setValue={(selected) => {
                    const value = Number(selected);
                    resize(
                      label === "Rows" ? value : rows,
                      label === "Columns" ? value : columns,
                    );
                  }}
                  options={Array.from({ length: 10 }, (_, i) => ({
                    value: String(i + 1),
                    label: String(i + 1),
                  }))}
                />
              </div>
            ))}
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Select two opposite corners, then merge to make a larger cover slot.
            Select a cell and split to restore its slot to small cells. Arrow
            keys move between cells. Changing rows or columns resets this draft
            to a grid.
          </p>
          <div
            role="group"
            aria-label="Layout grid"
            className="grid self-center border border-slate-400"
            style={{
              width: `min(100%, ${(columns / rows) * 360}px)`,
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              aspectRatio: `${columns} / ${rows}`,
            }}
            onKeyDown={(event) => {
              if (!(event.target instanceof HTMLButtonElement)) return;
              const index = Number(event.target.dataset.layoutCell);
              const row = Math.floor(index / columns);
              const column = index % columns;
              let next = index;
              switch (event.key) {
                case "ArrowLeft":
                  if (column > 0) next--;
                  break;
                case "ArrowRight":
                  if (column < columns - 1) next++;
                  break;
                case "ArrowUp":
                  if (row > 0) next -= columns;
                  break;
                case "ArrowDown":
                  if (row < rows - 1) next += columns;
                  break;
                default:
                  return;
              }
              event.preventDefault();
              event.currentTarget
                .querySelector<HTMLButtonElement>(
                  `[data-layout-cell="${next}"]`,
                )
                ?.focus();
            }}
          >
            {Array.from({ length: rows * columns }, (_, index) => {
              const row = Math.floor(index / columns);
              const column = index % columns;
              const slotIndex = slots.findIndex((slot) =>
                containsCell(slot, row, column),
              );
              const slot = slots[slotIndex]!;
              const selected =
                !!selection && containsCell(selection, row, column);
              return (
                <button
                  key={index}
                  type="button"
                  data-layout-cell={index}
                  aria-label={`Row ${row + 1}, column ${column + 1}, slot ${slotIndex + 1}`}
                  aria-pressed={selected}
                  className="min-h-6 min-w-0 text-sm font-semibold text-slate-800 hover:brightness-95 focus-visible:relative focus-visible:z-10"
                  style={{
                    background: selected
                      ? "#60a5fa"
                      : colors[slotIndex % colors.length],
                    borderColor: "#475569",
                    borderTopWidth: row === slot.row ? 2 : 0,
                    borderLeftWidth: column === slot.column ? 2 : 0,
                    borderBottomWidth:
                      row === slot.row + slot.rowSpan - 1 ? 2 : 0,
                    borderRightWidth:
                      column === slot.column + slot.columnSpan - 1 ? 2 : 0,
                  }}
                  onClick={() => {
                    if (!anchor || end) {
                      setAnchor({ row, column });
                      setEnd(null);
                    } else setEnd({ row, column });
                  }}
                >
                  {row === slot.row && column === slot.column
                    ? slotIndex + 1
                    : ""}
                </button>
              );
            })}
          </div>
          <p role="status" className="text-sm">
            {slots.length} cover {slots.length === 1 ? "slot" : "slots"}
            {selection &&
              ` · Selected ${selection.rowSpan} × ${selection.columnSpan} cells`}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              isDisabled={
                !selection || selection.rowSpan * selection.columnSpan < 2
              }
              onClick={() => {
                if (selection) changeSlots(mergeSlots(slots, selection));
              }}
            >
              Merge selection
            </Button>
            <Button
              isDisabled={!selection}
              onClick={() => {
                if (!selection) return;
                const next = slots.flatMap((slot) => {
                  const overlaps =
                    slot.row < selection.row + selection.rowSpan &&
                    slot.row + slot.rowSpan > selection.row &&
                    slot.column < selection.column + selection.columnSpan &&
                    slot.column + slot.columnSpan > selection.column;
                  return overlaps
                    ? presetSlots("grid", slot.rowSpan, slot.columnSpan).map(
                        (cell) => ({
                          ...cell,
                          row: cell.row + slot.row,
                          column: cell.column + slot.column,
                        }),
                      )
                    : [slot];
                });
                changeSlots(sortSlots(next));
              }}
            >
              Split selection
            </Button>
            <Button
              isDisabled={!history.length}
              onClick={() => {
                setSlots(history[history.length - 1]!);
                setHistory(history.slice(0, -1));
                setAnchor(null);
                setEnd(null);
              }}
            >
              Undo
            </Button>
            <Button
              onClick={() => changeSlots(presetSlots("grid", rows, columns))}
            >
              Reset grid
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-300">
              {error}
            </p>
          )}
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Covers fill the numbered slots in order. Covers beyond this layout’s
            capacity stay saved in your chart.
          </p>
        </div>
        <div className="flex shrink-0 justify-end gap-2 border-t border-slate-200 px-4 py-3 dark:border-slate-600">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit">Save layout</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function CollageLayoutCreator() {
  const draft = useCollageLayoutCreator((state) => state.draft);
  const chart = useSelectedChart();
  const updateCustomLayout = useCollageLayoutPreferences(
    (state) => state.updateCustomLayout,
  );
  if (!draft || draft.chartId !== chart?.id) return null;

  return (
    <LayoutCreator
      key={draft.layout.id}
      initial={draft.layout}
      onClose={closeCollageLayoutCreator}
      onSave={(layout) => {
        updateCustomLayout(layout);
        updateMusicCollageOptions(draft.chartId, (options) => {
          options.customLayouts = [
            ...(options.customLayouts ?? []).filter(
              (saved) => saved.id !== layout.id,
            ),
            layout,
          ];
          applyCollageLayout(options, layout.id);
        });
        closeCollageLayoutCreator();
      }}
    />
  );
}
