import { OverlayArrow } from "react-aria-components";

export function PopoverArrow() {
  return (
    <OverlayArrow>
      <svg
        width={10}
        height={10}
        viewBox="0 0 10 10"
        className="block fill-white stroke-slate-200/90 dark:fill-slate-800 dark:stroke-slate-700 group-data-[placement=bottom]:rotate-180 group-data-[placement=left]:-rotate-90 group-data-[placement=right]:rotate-90"
      >
        <path d="M0 0 L5 5 L10 0" />
      </svg>
    </OverlayArrow>
  );
}
