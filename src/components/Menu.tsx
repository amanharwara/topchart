import {
  MenuItemProps,
  MenuProps,
  Popover,
  Menu as RacMenu,
  MenuItem as RacMenuItem,
} from "react-aria-components";
import { PopoverArrow } from "./PopoverArrow";
import classNames from "../utils/classNames";

export function Menu({
  className,
  ...props
}: Omit<MenuProps<object>, "className"> & {
  className?: string;
}) {
  return (
    <Popover
      offset={8}
      className={classNames(
        "group z-50 min-w-[20ch] rounded-lg border border-slate-200/90 bg-white p-1 text-slate-700 shadow-xl shadow-slate-900/10 ring-1 ring-slate-900/5",
        "dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:shadow-black/40 dark:ring-white/5",
        "transition-[opacity,transform] duration-150 ease-out motion-reduce:transition-none",
        "data-[entering]:opacity-0 data-[exiting]:opacity-0",
        "data-[placement=bottom]:data-[entering]:-translate-y-1 data-[placement=bottom]:data-[exiting]:-translate-y-1",
        "data-[placement=top]:data-[entering]:translate-y-1 data-[placement=top]:data-[exiting]:translate-y-1",
        "data-[placement=left]:data-[entering]:translate-x-1 data-[placement=left]:data-[exiting]:translate-x-1",
        "data-[placement=right]:data-[entering]:-translate-x-1 data-[placement=right]:data-[exiting]:-translate-x-1",
      )}
    >
      <PopoverArrow />
      <RacMenu
        className={classNames(
          "flex flex-col gap-0.5 outline-none focus-visible:ring-0 focus-visible:ring-offset-0",
          className,
        )}
        {...props}
      >
        {props.children}
      </RacMenu>
    </Popover>
  );
}

export function MenuItem({
  className,
  ...props
}: Omit<MenuItemProps<object>, "className"> & {
  className?: string;
}) {
  return (
    <RacMenuItem
      className={classNames(
        "flex cursor-pointer select-none items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-slate-700 outline-none transition-colors",
        "hover:bg-blue-50 hover:text-blue-700 data-[focused]:bg-blue-50 data-[focused]:text-blue-700 data-[pressed]:bg-blue-100",
        "dark:text-slate-100 dark:hover:bg-slate-700/80 dark:hover:text-white dark:data-[focused]:bg-slate-700/80 dark:data-[focused]:text-white dark:data-[pressed]:bg-slate-700",
        "data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
        "[&_svg]:shrink-0 [&_svg]:opacity-75 hover:[&_svg]:opacity-100 data-[focused]:[&_svg]:opacity-100",
        className,
      )}
      {...props}
    >
      {props.children}
    </RacMenuItem>
  );
}
