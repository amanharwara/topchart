import { createContext, useCallback, useEffect, useRef, useState } from "react";
import type { DragStartEvent } from "@dnd-kit/core";
import { arraySwap } from "@dnd-kit/sortable";
import type { NewIndexGetter, SortingStrategy } from "@dnd-kit/sortable";
import type { ChartType } from "../stores/charts";

export const DragMoveContext = createContext(false);

export const stationarySortingStrategy: SortingStrategy = () => null;

export const swappedIndex: NewIndexGetter = ({
  id,
  items,
  activeIndex,
  overIndex,
}) => arraySwap(items, activeIndex, overIndex).indexOf(id);

export function useDragMode(chartType: ChartType = "musicCollage") {
  const [selectedModes, setSelectedModes] = useState<
    Partial<Record<ChartType, boolean>>
  >({});
  const preferredMoveMode =
    selectedModes[chartType] ?? chartType === "tier-list";
  const setMoveMode = useCallback(
    (move: boolean) => {
      setSelectedModes((modes) => ({ ...modes, [chartType]: move }));
    },
    [chartType],
  );
  const [shiftHeld, setShiftHeld] = useState(false);
  const shiftHeldRef = useRef(false);
  const update = useCallback((shift: boolean) => {
    shiftHeldRef.current = shift;
    setShiftHeld(shift);
  }, []);
  const getMoveMode = useCallback(
    () => preferredMoveMode !== shiftHeldRef.current,
    [preferredMoveMode],
  );
  const reset = useCallback(() => update(false), [update]);
  const start = ({ activatorEvent }: DragStartEvent) => {
    update("shiftKey" in activatorEvent && !!activatorEvent.shiftKey);
  };

  useEffect(() => {
    const onModifier = (event: KeyboardEvent | MouseEvent | TouchEvent) =>
      update(event.shiftKey);
    // Capture runs before sensors consume keyboard drops or mouse releases.
    window.addEventListener("keydown", onModifier, true);
    window.addEventListener("keyup", onModifier, true);
    window.addEventListener("mouseup", onModifier, true);
    window.addEventListener("touchend", onModifier, true);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("keydown", onModifier, true);
      window.removeEventListener("keyup", onModifier, true);
      window.removeEventListener("mouseup", onModifier, true);
      window.removeEventListener("touchend", onModifier, true);
      window.removeEventListener("blur", reset);
    };
  }, [reset, update]);

  return {
    moveMode: preferredMoveMode !== shiftHeld,
    preferredMoveMode,
    setMoveMode,
    getMoveMode,
    start,
    reset,
  };
}
