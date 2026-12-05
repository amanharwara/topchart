import { ComponentPropsWithoutRef, ComponentType } from "react";

type Props = {
  icon: ComponentType<ComponentPropsWithoutRef<"svg">>;
} & ComponentPropsWithoutRef<"input">;

const InputWithIcon = ({ icon: Icon, ...props }: Props) => (
  <div className="flex flex-grow rounded border border-slate-400 bg-white dark:border-slate-600 dark:bg-transparent">
    <div className="flex items-center border-r border-slate-200 text-slate-500 dark:border-slate-600 dark:text-slate-300 px-2.5 py-2">
      {<Icon className="h-4 w-4" />}
    </div>
    <input
      className="min-w-0 flex-grow bg-transparent px-2.5 py-2 text-sm placeholder:text-slate-500 dark:placeholder:text-slate-400"
      {...props}
    />
  </div>
);

export default InputWithIcon;
