import { ReactNode } from "react";
import {
  OverlayArrow,
  Tooltip as RacTooltip,
  TooltipProps as RacTooltipProps,
  TooltipTrigger,
} from "react-aria-components";
import classNames from "../utils/classNames";

export interface TooltipProps {
  content: ReactNode;
  children: ReactNode;
  placement?: RacTooltipProps["placement"];
  delay?: number;
  closeDelay?: number;
  offset?: number;
  className?: string;
  isOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
}

export function Tooltip({
  content,
  children,
  placement,
  delay = 500,
  closeDelay,
  offset = 6,
  className,
  isOpen,
  onOpenChange,
}: TooltipProps) {
  return (
    <TooltipTrigger
      delay={delay}
      closeDelay={closeDelay}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
    >
      {children}
      <RacTooltip
        placement={placement}
        offset={offset}
        className={classNames(
          "group z-50 max-w-xs select-none rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-medium leading-4 text-slate-50 shadow-lg shadow-slate-900/15 dark:border-slate-700/90 dark:bg-slate-950 dark:text-slate-100 dark:shadow-black/40",
          "transition-[opacity,transform] duration-150 ease-out motion-reduce:transition-none",
          "data-[entering]:opacity-0 data-[exiting]:opacity-0",
          "data-[placement=top]:data-[entering]:translate-y-1 data-[placement=top]:data-[exiting]:translate-y-1",
          "data-[placement=bottom]:data-[entering]:-translate-y-1 data-[placement=bottom]:data-[exiting]:-translate-y-1",
          "data-[placement=left]:data-[entering]:translate-x-1 data-[placement=left]:data-[exiting]:translate-x-1",
          "data-[placement=right]:data-[entering]:-translate-x-1 data-[placement=right]:data-[exiting]:-translate-x-1",
          className,
        )}
      >
        <OverlayArrow>
          <svg
            width={8}
            height={8}
            viewBox="0 0 8 8"
            className="block fill-slate-900 stroke-slate-800 dark:fill-slate-950 dark:stroke-slate-700/90 group-data-[placement=bottom]:rotate-180 group-data-[placement=left]:-rotate-90 group-data-[placement=right]:rotate-90"
          >
            <path d="M0 0 L4 4 L8 0" />
          </svg>
        </OverlayArrow>
        {content}
      </RacTooltip>
    </TooltipTrigger>
  );
}
