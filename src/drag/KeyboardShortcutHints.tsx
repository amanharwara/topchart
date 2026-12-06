import { useDndContext } from "@dnd-kit/core";
import type { ReactNode } from "react";

function Key({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex min-w-5 items-center justify-center rounded border border-slate-300 bg-white px-1 py-0.5 font-sans text-[10px] leading-none text-slate-600 shadow-sm dark:border-slate-500 dark:bg-slate-700 dark:text-slate-200">
      {children}
    </kbd>
  );
}

export default function KeyboardShortcutHints({
  canNavigateCells,
  preferredMoveMode,
}: {
  canNavigateCells: boolean;
  preferredMoveMode: boolean;
}) {
  const { active } = useDndContext();

  return (
    <aside
      aria-label="Canvas keyboard shortcuts"
      className="hidden shrink-0 justify-center pt-4 opacity-50 md:flex"
    >
      <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-xl border border-slate-300/70 bg-slate-100 px-3 py-2 text-[11px] text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300">
        <li className="flex items-center gap-1.5 whitespace-nowrap">
          <Key>Tab</Key>
          Focus cover
        </li>
        <li className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="flex items-center gap-1">
            <Key>Space</Key>
            <span>/</span>
            <Key>Enter</Key>
          </span>
          Pick up / drop
        </li>
        <li className="flex items-center gap-1.5 whitespace-nowrap">
          <span aria-label="Arrow keys">
            <Key>← ↑ ↓ →</Key>
          </span>
          {canNavigateCells
            ? `Navigate / ${preferredMoveMode ? "move" : "swap"}`
            : preferredMoveMode
              ? "Move"
              : "Choose swap target"}
        </li>
        <li className="flex items-center gap-1.5 whitespace-nowrap">
          <Key>Shift</Key>
          {preferredMoveMode
            ? "Hold to swap instead of move"
            : "Hold to move instead of swap"}
        </li>
        {active && (
          <li className="flex items-center gap-1.5 whitespace-nowrap">
            <Key>Esc</Key>
            Cancel
          </li>
        )}
      </ul>
    </aside>
  );
}
