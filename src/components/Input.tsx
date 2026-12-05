import { ComponentPropsWithoutRef, ForwardedRef, forwardRef } from "react";
import classNames from "../utils/classNames";

const Input = forwardRef(function Input(
  { className, disabled, ...props }: ComponentPropsWithoutRef<"input">,
  ref: ForwardedRef<HTMLInputElement>
) {
  return (
    <input
      {...props}
      disabled={disabled}
      className={classNames(
        "flex-grow rounded border border-slate-400 bg-white dark:border-slate-600 dark:bg-transparent px-2.5 py-2 text-sm",
        disabled
          ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-500 placeholder:text-slate-500 dark:border-gray-500 dark:text-gray-400 dark:placeholder:text-gray-400"
          : "text-slate-800 dark:text-white dark:placeholder:text-slate-400 placeholder:text-slate-500",
        className
      )}
      ref={ref}
    />
  );
});

export default Input;
