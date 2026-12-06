import { Radio, RadioGroup, RadioGroupProps } from "react-aria-components";
import classNames from "../utils/classNames";

type Props = {
  items: { label: string; value: string }[];
  value: string;
  onChange: (value: string) => void;
} & Omit<RadioGroupProps, "value" | "onChange">;

export function RadioButtonGroup({ value, items, onChange, ...props }: Props) {
  return (
    <RadioGroup
      value={value}
      onChange={onChange}
      className="flex gap-1 rounded border border-slate-300/70 bg-slate-100/70 p-1 dark:border-slate-500/40 dark:bg-slate-900/20"
      {...props}
    >
      {items.map(({ label, value: itemValue }) => (
        <Radio
          value={itemValue}
          key={itemValue}
          className={classNames(
            "ui-button flex-auto cursor-pointer px-1.5 py-1.5 text-center text-xs",
            itemValue === value && "ui-button-primary",
          )}
        >
          {label}
        </Radio>
      ))}
    </RadioGroup>
  );
}
