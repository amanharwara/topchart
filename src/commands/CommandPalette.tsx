import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  Autocomplete,
  Button as AriaButton,
  Collection,
  Dialog,
  Heading,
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
import type { Command, CommandGroup } from "./types";
export type { Command, CommandGroup } from "./types";

function ShortcutKey({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-slate-300 bg-white px-1.5 font-sans text-[10px] leading-none text-slate-600 shadow-sm dark:border-slate-500 dark:bg-slate-700 dark:text-slate-200">
      {children}
    </kbd>
  );
}

export default function CommandPalette({ groups }: { groups: CommandGroup[] }) {
  const [isOpen, setOpen] = useState(false);
  const [path, setPath] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [choiceQuery, setChoiceQuery] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const dialogRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const focusTargetRef = useRef<(() => HTMLElement | null) | undefined>(
    undefined,
  );
  const allCommands = groups.flatMap((group) => group.commands);
  const activeCommand = allCommands.find(
    (command) => command.id === path.at(-1),
  );
  const parentCommand = allCommands.find(
    (command) => command.id === path.at(-2),
  );
  const stepTitle = activeCommand?.label.replace(/…$/, "");
  const allChoices =
    activeCommand?.kind === "choice" ? activeCommand.choices : [];
  const { contains } = useFilter({ sensitivity: "base" });

  const changeOpen = useCallback((open: boolean) => {
    if (open) focusTargetRef.current = undefined;
    setOpen(open);
    if (!open) {
      setPath([]);
      setQuery("");
      setChoiceQuery("");
      setAnnouncement("");
    }
  }, []);
  const goBack = useCallback(() => {
    setPath((steps) => steps.slice(0, -1));
    setChoiceQuery("");
  }, []);
  const finish = (message: string) => {
    setPath([]);
    setChoiceQuery("");
    setAnnouncement(message);
  };
  const run = (command: Command) => {
    if (command.kind === "choice" || command.kind === "editor") {
      setPath([command.id]);
      setChoiceQuery("");
      setAnnouncement("");
    } else {
      focusTargetRef.current = command.getFocusTarget;
      changeOpen(false);
      command.onAction();
    }
  };

  useEffect(() => {
    if (isOpen && !activeCommand) searchRef.current?.select();
  }, [isOpen, activeCommand]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isOpen && event.key === "Escape" && !event.isComposing) {
        // Nested popovers handle their own Escape before returning to the editor.
        const target = event.target;
        const nestedDialog =
          target instanceof Element ? target.closest('[role="dialog"]') : null;
        if (nestedDialog && nestedDialog !== dialogRef.current) return;
        event.preventDefault();
        event.stopPropagation();
        if (activeCommand) goBack();
        else changeOpen(false);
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
      changeOpen(!isOpen);
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [isOpen, activeCommand, changeOpen, goBack]);

  return (
    <ModalOverlay
      isOpen={isOpen}
      onOpenChange={changeOpen}
      restoreFocus={({ defaultTarget }) =>
        focusTargetRef.current?.() ?? defaultTarget
      }
      isDismissable
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/35 px-4 pt-[min(15vh,6rem)] pb-4 dark:bg-gray-900/75"
    >
      <Modal className="w-full max-w-lg overflow-hidden rounded-lg border border-slate-200 bg-white text-slate-800 shadow-2xl dark:border-slate-600 dark:bg-slate-800 dark:text-white">
        <Dialog
          ref={dialogRef}
          aria-label={stepTitle ?? "Command palette"}
          className="flex max-h-[75svh] min-h-0 flex-col outline-none"
        >
          <div role="status" aria-live="polite" className="sr-only">
            {announcement}
          </div>
          {activeCommand && (
            <div className="flex shrink-0 items-center gap-3 border-b border-slate-300 px-4 py-3 dark:border-slate-600">
              <AriaButton
                onPress={goBack}
                aria-label={
                  parentCommand
                    ? `Back to ${parentCommand.label.replace(/…$/, "")}`
                    : "Back to commands"
                }
                className="rounded border border-slate-400 px-2 py-1 text-sm hover:bg-slate-200 dark:border-slate-500 dark:hover:bg-slate-700"
              >
                ← Back
              </AriaButton>
              <Heading slot="title" className="text-sm font-semibold">
                {stepTitle}
              </Heading>
            </div>
          )}
          {activeCommand?.kind === "editor" ? (
            <div key={activeCommand.id} className="min-h-0 overflow-y-auto p-4">
              {activeCommand.renderEditor({
                onApply: finish,
                onCancel: goBack,
              })}
            </div>
          ) : activeCommand?.kind === "choice" ? (
            <Autocomplete
              key={activeCommand.id}
              inputValue={choiceQuery}
              onInputChange={setChoiceQuery}
              filter={(text, value) => {
                const exact = (label: string) =>
                  label.localeCompare(value.trim(), undefined, {
                    sensitivity: "base",
                  }) === 0;
                return allChoices.some((choice) => exact(choice.label))
                  ? exact(text)
                  : contains(text, value.trim());
              }}
            >
              <SearchField
                aria-label={`Search ${stepTitle} choices`}
                className="group focus-within-ring mx-4 my-3 flex shrink-0 items-center gap-2 rounded border border-slate-400 px-3 dark:border-slate-500"
              >
                <SearchIcon className="h-4 w-4 shrink-0" />
                <Input
                  autoFocus
                  placeholder="Filter choices…"
                  className="min-w-0 flex-1 bg-transparent py-3 text-sm focus-visible:!ring-0 focus-visible:!ring-offset-0"
                />
                <AriaButton
                  aria-label="Clear search"
                  className="rounded p-1 group-data-[empty]:invisible"
                >
                  <CloseIcon className="h-3.5 w-3.5" />
                </AriaButton>
              </SearchField>
              <Menu
                aria-label={`${stepTitle} choices`}
                shouldCloseOnSelect={false}
                className="min-h-0 overflow-y-auto border-t border-slate-300 p-2 dark:border-slate-600"
                renderEmptyState={() => (
                  <div className="px-4 py-8 text-center text-sm">
                    No choices found. Try another search.
                  </div>
                )}
              >
                <MenuSection
                  aria-label={stepTitle}
                  selectionMode="single"
                  selectedKeys={[activeCommand.value]}
                >
                  <Collection items={allChoices}>
                    {(choice) => (
                      <MenuItem
                        id={choice.id}
                        textValue={choice.label}
                        onAction={() => {
                          if (choice.nextCommandId) {
                            const nextId = choice.nextCommandId;
                            setPath((steps) => [...steps, nextId]);
                            setChoiceQuery("");
                          } else {
                            activeCommand.onChange(choice.id);
                            finish(`${stepTitle}: ${choice.label}.`);
                          }
                        }}
                        className="flex cursor-pointer items-center justify-between gap-3 rounded px-3 py-3 text-sm outline-none hover:bg-slate-200 data-[focused]:bg-blue-100 data-[focus-visible]:ring-2 data-[focus-visible]:ring-inset data-[focus-visible]:ring-blue-500 dark:hover:bg-slate-700 dark:data-[focused]:bg-slate-700"
                      >
                        <Text slot="label">{choice.label}</Text>
                        {choice.id === activeCommand.value && (
                          <span
                            aria-hidden="true"
                            className="text-xs text-slate-600 dark:text-slate-400"
                          >
                            Current
                          </span>
                        )}
                      </MenuItem>
                    )}
                  </Collection>
                </MenuSection>
              </Menu>
            </Autocomplete>
          ) : (
            <Autocomplete
              key="commands"
              inputValue={query}
              onInputChange={setQuery}
              filter={(text, query) => contains(text, query.trim())}
            >
              <SearchField
                aria-label="Search commands"
                className="group focus-within-ring mx-4 my-3 flex shrink-0 items-center gap-2 rounded border border-slate-400 px-3 focus-within:border-blue-500 dark:border-slate-500"
              >
                <SearchIcon className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                <Input
                  ref={searchRef}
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
                shouldCloseOnSelect={false}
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
                          onAction={() => run(command)}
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
                                <span className="sr-only">
                                  , {command.badge}
                                </span>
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
                              className="max-w-[40%] shrink-0 truncate rounded bg-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-600 dark:bg-slate-600 dark:text-slate-200"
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
          )}
          <aside
            aria-label="Command palette keyboard shortcuts"
            className="shrink-0 border-t border-slate-300 px-4 py-3 dark:border-slate-600"
          >
            <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
              {activeCommand?.kind === "editor" ? (
                <li className="flex items-center gap-1.5 whitespace-nowrap">
                  <ShortcutKey>Tab</ShortcutKey>Move focus
                </li>
              ) : (
                <li className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="flex items-center gap-1">
                    <ShortcutKey>↑</ShortcutKey>
                    <ShortcutKey>↓</ShortcutKey>
                  </span>
                  Navigate
                </li>
              )}
              <li className="flex items-center gap-1.5 whitespace-nowrap">
                <ShortcutKey>Enter</ShortcutKey>
                {activeCommand?.kind === "editor"
                  ? "Apply"
                  : activeCommand
                    ? "Choose"
                    : "Run"}
              </li>
              <li className="flex items-center gap-1.5 whitespace-nowrap">
                <ShortcutKey>Esc</ShortcutKey>
                {activeCommand ? "Back" : "Close"}
              </li>
            </ul>
          </aside>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
