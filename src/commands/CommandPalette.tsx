import { useEffect, useState } from "react";
import type { ComponentPropsWithoutRef, ComponentType, ReactNode } from "react";
import {
  Autocomplete,
  Button as AriaButton,
  Collection,
  Dialog,
  Header,
  Input,
  Menu,
  MenuItem,
  MenuSection,
  Modal,
  ModalOverlay,
  SearchField,
  Text,
  useFilter,
} from "react-aria-components";
import CloseIcon from "../icons/CloseIcon";
import SearchIcon from "../icons/SearchIcon";

export interface Command {
  id: string;
  label: string;
  description?: string;
  keywords?: string[];
  icon?: ComponentType<ComponentPropsWithoutRef<"svg">>;
  badge?: string;
  isDisabled?: boolean;
  onAction: () => void;
}

export interface CommandGroup {
  id: string;
  label: string;
  commands: Command[];
}

function ShortcutKey({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-slate-300 bg-white px-1.5 font-sans text-[10px] leading-none text-slate-600 shadow-sm dark:border-slate-500 dark:bg-slate-700 dark:text-slate-200">
      {children}
    </kbd>
  );
}

export default function CommandPalette({ groups }: { groups: CommandGroup[] }) {
  const [isOpen, setOpen] = useState(false);
  const { contains } = useFilter({ sensitivity: "base" });

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Handle Escape before SearchField consumes it to clear the query.
      if (isOpen && event.key === "Escape" && !event.isComposing) {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        return;
      }

      if (
        event.key.toLowerCase() !== "k" ||
        !(event.metaKey || event.ctrlKey) ||
        event.altKey ||
        event.shiftKey ||
        event.repeat ||
        event.isComposing
      ) {
        return;
      }

      // Keep another dialog's editing session in place.
      if (
        !isOpen &&
        document.querySelector('[role="dialog"], [role="alertdialog"]')
      ) {
        return;
      }

      event.preventDefault();
      setOpen((open) => !open);
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [isOpen]);

  return (
    <ModalOverlay
      isOpen={isOpen}
      onOpenChange={setOpen}
      isDismissable
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-gray-600/75 px-4 pt-[min(15vh,6rem)] pb-4 dark:bg-gray-900/75"
    >
      <Modal className="w-full max-w-lg overflow-hidden rounded-lg border border-slate-300 bg-slate-100 text-slate-900 shadow-2xl dark:border-slate-600 dark:bg-slate-800 dark:text-white">
        <Dialog
          aria-label="Command palette"
          className="flex max-h-[75svh] min-h-0 flex-col outline-none"
        >
          <Autocomplete filter={(text, query) => contains(text, query.trim())}>
            <SearchField
              aria-label="Search commands"
              className="group focus-within-ring mx-4 my-3 flex shrink-0 items-center gap-2 rounded border border-slate-400 px-3 focus-within:border-blue-500 dark:border-slate-500"
            >
              <SearchIcon className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
              <Input
                autoFocus
                placeholder="Type a command…"
                className="min-w-0 flex-1 bg-transparent py-3 text-sm placeholder:text-slate-500 focus-visible:!ring-0 focus-visible:!ring-offset-0 dark:placeholder:text-slate-400"
              />
              <AriaButton
                aria-label="Clear search"
                className="rounded p-1 hover:bg-slate-200 group-data-[empty]:invisible dark:hover:bg-slate-700"
              >
                <CloseIcon className="h-3.5 w-3.5" />
              </AriaButton>
            </SearchField>
            <Menu
              aria-label="Commands"
              items={groups}
              className="min-h-0 overflow-y-auto border-t border-slate-300 p-2 dark:border-slate-600"
              renderEmptyState={() => (
                <div className="px-4 py-8 text-center text-sm text-slate-600 dark:text-slate-400">
                  No commands found. Try another search.
                </div>
              )}
            >
              {(group) => (
                <MenuSection id={group.id}>
                  <Header className="px-3 pt-2 pb-1 text-xs font-semibold text-slate-600 dark:text-slate-400">
                    {group.label}
                  </Header>
                  <Collection items={group.commands}>
                    {(command) => (
                      <MenuItem
                        id={command.id}
                        isDisabled={command.isDisabled}
                        textValue={[
                          group.label,
                          command.label,
                          command.description,
                          ...(command.keywords ?? []),
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        onAction={() => {
                          setOpen(false);
                          command.onAction();
                        }}
                        className="flex cursor-pointer items-center gap-3 rounded px-3 py-3 outline-none hover:bg-slate-200 data-[focused]:bg-blue-100 data-[focus-visible]:ring-2 data-[focus-visible]:ring-inset data-[focus-visible]:ring-blue-500 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:hover:bg-slate-700 dark:data-[focused]:bg-slate-700"
                      >
                        {command.icon && (
                          <command.icon className="h-5 w-5 shrink-0 text-slate-500 dark:text-slate-400" />
                        )}
                        <div className="min-w-0 flex-1">
                          <Text
                            slot="label"
                            className="block truncate text-sm font-medium"
                          >
                            {command.label}
                            {command.badge && (
                              <span className="sr-only">, {command.badge}</span>
                            )}
                          </Text>
                          {command.description && (
                            <Text
                              slot="description"
                              className="block text-xs text-slate-600 dark:text-slate-400"
                            >
                              {command.description}
                            </Text>
                          )}
                        </div>
                        {command.badge && (
                          <span
                            aria-hidden="true"
                            className="shrink-0 rounded bg-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-600 dark:bg-slate-600 dark:text-slate-200"
                          >
                            {command.badge}
                          </span>
                        )}
                      </MenuItem>
                    )}
                  </Collection>
                </MenuSection>
              )}
            </Menu>
          </Autocomplete>
          <aside
            aria-label="Command palette keyboard shortcuts"
            className="shrink-0 border-t border-slate-300 px-4 py-3 dark:border-slate-600"
          >
            <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
              <li className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="flex items-center gap-1">
                  <ShortcutKey>↑</ShortcutKey>
                  <ShortcutKey>↓</ShortcutKey>
                </span>
                Navigate
              </li>
              <li className="flex items-center gap-1.5 whitespace-nowrap">
                <ShortcutKey>Enter</ShortcutKey>
                Run
              </li>
              <li className="flex items-center gap-1.5 whitespace-nowrap">
                <ShortcutKey>Esc</ShortcutKey>
                Close
              </li>
            </ul>
          </aside>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
