import { ReactNode } from "react";
import classNames from "../utils/classNames";
import { Switch, SwitchProps } from "react-aria-components";

interface Props extends Omit<SwitchProps, "children"> {
  children: ReactNode;
}

export function Toggle({ isSelected, isDisabled, onChange, ...props }: Props) {
  return (
    <Switch
      isSelected={isSelected}
      isDisabled={isDisabled}
      onChange={onChange}
      {...props}
    >
      {({
        isSelected: selected,
        isDisabled: disabled,
        isHovered,
        isFocusVisible,
      }) => (
        <>
          <span
            aria-hidden="true"
            className={classNames(
              "relative h-5.5 w-9 shrink-0 rounded border shadow-[inset_0_-1px_0_rgb(15_23_42_/_0.08)] motion-safe:transition-colors motion-safe:duration-150",
              selected
                ? "border-blue-600 bg-blue-600 dark:border-blue-400/40 dark:bg-blue-500/20"
                : "border-slate-300/70 bg-slate-50 dark:border-slate-400/25 dark:bg-slate-400/10",
              !disabled && "cursor-pointer",
              isHovered &&
                !disabled &&
                (selected
                  ? "border-blue-700 bg-blue-700 dark:border-blue-300/60 dark:bg-blue-500/30"
                  : "border-blue-400/40 bg-blue-50 dark:border-slate-400/40 dark:bg-slate-400/20"),
              disabled && "cursor-not-allowed opacity-40",
              isFocusVisible && "focus-visible",
            )}
          >
            <span
              className={classNames(
                "absolute left-0.5 top-1/2 flex h-4 w-4 -translate-y-1/2 items-center justify-center rounded-sm shadow-sm motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out",
                selected
                  ? "translate-x-3.5 bg-white text-blue-700 dark:bg-blue-200 dark:text-blue-900"
                  : "translate-x-0 bg-slate-500 dark:bg-slate-400",
              )}
            >
              <svg
                viewBox="0 0 12 12"
                fill="none"
                className={classNames("h-2.5 w-2.5", !selected && "invisible")}
              >
                <path
                  d="m2.5 6 2.25 2.25 4.75-4.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </span>
          {props.children}
        </>
      )}
    </Switch>
  );
}
