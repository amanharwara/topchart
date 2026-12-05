import type { ComponentPropsWithoutRef, ComponentType, ReactNode } from "react";

export interface CommandEditorProps {
  onApply: (message: string) => void;
  onCancel: () => void;
}

export interface CommandChoice {
  id: string;
  label: string;
  nextCommandId?: string;
}

interface CommandInfo {
  id: string;
  label: string;
  description?: string;
  keywords?: string[];
  icon?: ComponentType<ComponentPropsWithoutRef<"svg">>;
  badge?: string;
  isDisabled?: boolean;
}

export type Command = CommandInfo &
  (
    | {
        kind?: "action";
        onAction: () => void;
        getFocusTarget?: () => HTMLElement | null;
      }
    | {
        kind: "choice";
        value: string;
        choices: CommandChoice[];
        onChange: (value: string) => void;
      }
    | { kind: "editor"; renderEditor: (props: CommandEditorProps) => ReactNode }
  );

export interface CommandGroup {
  id: string;
  label: string;
  commands: Command[];
}
