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
      className="flex divide-x divide-slate-300 rounded border border-slate-300 bg-white dark:divide-slate-600 dark:border-slate-600 dark:bg-transparent"
      {...props}
    >
      {items.map(({ label, value: itemValue }) => (
        <Radio
          value={itemValue}
          key={itemValue}
          className={classNames(
            "focus-within-ring flex-grow select-none py-1.5 text-center cursor-pointer transition-colors hover:bg-blue-50 dark:hover:bg-slate-700",
            itemValue === value && "bg-blue-600 text-white hover:bg-blue-700 dark:bg-slate-600 dark:hover:bg-slate-600"
          )}
        >
          {label}
        </Radio>
      ))}
    </RadioGroup>
  );
}
