import { useState } from "react";
import {
  Autocomplete,
  Button,
  Collection,
  Header,
  Input,
  ListBox,
  ListBoxItem,
  ListBoxSection,
  Popover,
  SearchField,
  Select,
  SelectValue,
  Text,
  useFilter,
} from "react-aria-components";
import AddIcon from "../icons/AddIcon";
import CaretDownIcon from "../icons/CaretDownIcon";
import CloseIcon from "../icons/CloseIcon";
import SearchIcon from "../icons/SearchIcon";
import StarIcon from "../icons/StarIcon";
import { getCollageLayout, type CollageSlot } from "../musicCollage/layouts";
import type { MusicCollage } from "../stores/charts";
import { useCollageLayoutPreferences } from "../stores/collageLayoutPreferences";
import { useMediaQuery } from "../utils/useMediaQuery";

const CREATE_LAYOUT_KEY = "__create_layout__";

type LayoutChoice = {
  value: string;
  label: string;
  description: string;
  isCustom: boolean;
};

function LayoutPreview({
  layout,
  className,
}: {
  layout: { rows: number; columns: number; slots: CollageSlot[] };
  className: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${layout.columns * 10} ${layout.rows * 10}`}
      className={className}
    >
      {layout.slots.map((slot, index) => (
        <rect
          key={index}
          x={slot.column * 10 + 0.6}
          y={slot.row * 10 + 0.6}
          width={slot.columnSpan * 10 - 1.2}
          height={slot.rowSpan * 10 - 1.2}
          rx="0.7"
          fill="currentColor"
        />
      ))}
    </svg>
  );
}

export default function CollageLayoutSelect({
  options,
  choices,
  value,
  onChange,
  onCreateLayout,
  isCreateDisabled = false,
}: {
  options: MusicCollage;
  choices: LayoutChoice[];
  value: string;
  onChange: (id: string) => void;
  onCreateLayout: () => void;
  isCreateDisabled?: boolean;
}) {
  const [query, setQuery] = useState("");
  const isMobile = useMediaQuery("(pointer: coarse), (width < 768px)");
  const { contains } = useFilter({ sensitivity: "base" });
  const { favouriteIds, defaultLayout } = useCollageLayoutPreferences();
  const favourites = choices.filter((choice) =>
    favouriteIds.includes(choice.value),
  );
  const others = choices.filter(
    (choice) => !favouriteIds.includes(choice.value),
  );
  const renderChoice = (choice: LayoutChoice) => {
    const favourite = favouriteIds.includes(choice.value);
    const isDefault = defaultLayout.id === choice.value;
    return (
      <ListBoxItem
        id={choice.value}
        textValue={choice.label}
        aria-label={`${choice.label}${choice.isCustom ? " (custom)" : ""}`}
        className="flex min-w-0 max-w-full cursor-pointer flex-col items-center gap-1 rounded border border-slate-300 p-2 text-center text-xs font-semibold text-slate-500 outline-none data-[selected]:border-blue-500 data-[selected]:bg-blue-50 data-[selected]:text-blue-700 data-[focused]:ring-2 data-[focused]:ring-inset data-[focused]:ring-blue-500 dark:border-slate-600 dark:text-slate-300 dark:data-[selected]:bg-blue-950 dark:data-[selected]:text-blue-200"
      >
        <LayoutPreview
          layout={getCollageLayout({ ...options, layout: choice.value })}
          className="h-16 w-full"
        />
        <span className="w-full min-w-0 break-words [overflow-wrap:anywhere]">
          {choice.label}
        </span>
        <span
          className="flex flex-wrap items-center justify-center gap-1 font-normal"
          aria-hidden="true"
        >
          {favourite && (
            <StarIcon className="h-3 w-3 fill-current text-amber-500" />
          )}
          {choice.isCustom && <span>Custom</span>}
          {isDefault && (
            <span className="rounded bg-slate-100 px-1 dark:bg-slate-700">
              Default
            </span>
          )}
        </span>
        <Text slot="description" className="sr-only">
          {[
            favourite ? "Favourite layout." : "",
            isDefault ? "Default for new collage charts." : "",
          ]
            .filter(Boolean)
            .join(" ")}
        </Text>
      </ListBoxItem>
    );
  };
  const createItem = (
    <ListBoxItem
      id={CREATE_LAYOUT_KEY}
      textValue="Create layout"
      aria-label="Create layout"
      isDisabled={isCreateDisabled}
      className="flex min-w-0 max-w-full cursor-pointer flex-col items-center justify-center gap-1 rounded border border-dashed border-slate-300 p-2 text-center text-xs font-semibold text-slate-500 outline-none hover:border-blue-400 hover:bg-blue-50/50 hover:text-blue-700 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 data-[focused]:ring-2 data-[focused]:ring-inset data-[focused]:ring-blue-500 dark:border-slate-600 dark:text-slate-300 dark:hover:border-blue-400 dark:hover:bg-blue-950/50 dark:hover:text-blue-200"
    >
      <div className="flex h-16 w-full items-center justify-center">
        <AddIcon className="h-7 w-7" />
      </div>
      <span className="w-full min-w-0 break-words [overflow-wrap:anywhere]">
        Create layout
      </span>
    </ListBoxItem>
  );
  return (
    <Select
      aria-label="Collage layout"
      selectedKey={value}
      onSelectionChange={(key) => {
        if (key === null) return;
        if (String(key) === CREATE_LAYOUT_KEY) {
          onCreateLayout();
          return;
        }
        onChange(String(key));
      }}
      onOpenChange={() => setQuery("")}
      className="group/layout-select min-w-0 flex-1"
    >
      <Button className="flex w-full min-w-0 items-center gap-2 rounded border border-slate-400 bg-white px-2.5 py-2 text-left text-sm dark:border-slate-600 dark:bg-gray-800 dark:text-white">
        <LayoutPreview
          layout={getCollageLayout(options)}
          className="h-8 w-8 shrink-0 text-slate-500 dark:text-slate-300"
        />
        <SelectValue className="min-w-0 flex-1 truncate">
          {({ selectedText }) => selectedText}
        </SelectValue>
        <CaretDownIcon className="h-4 w-4 shrink-0 group-data-[open]/layout-select:rotate-180" />
      </Button>
      <Popover
        offset={4}
        maxHeight={448}
        className="flex w-[max(var(--trigger-width),20rem)] max-w-[min(24rem,calc(100vw-2rem))] flex-col gap-2 overflow-hidden rounded border border-slate-200 bg-white p-2 text-slate-800 shadow-lg dark:border-slate-600 dark:bg-gray-800 dark:text-white"
      >
        <Autocomplete
          inputValue={query}
          onInputChange={setQuery}
          filter={(text, input) => contains(text, input.trim())}
        >
          <SearchField
            aria-label="Filter layouts by name"
            className="focus-within-ring flex shrink-0 items-center gap-2 rounded border border-slate-400 px-2 dark:border-slate-500 [&_:focus-visible]:ring-0 [&_:focus-visible]:ring-offset-0"
          >
            <SearchIcon className="h-4 w-4 shrink-0" />
            <Input
              autoFocus={!isMobile}
              placeholder="Filter by name…"
              className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none"
            />
            {query && (
              <Button
                aria-label="Clear layout filter"
                className="shrink-0 rounded p-1"
              >
                <CloseIcon className="h-3 w-3" />
              </Button>
            )}
          </SearchField>
          <ListBox
            layout="grid"
            autoFocus={isMobile ? false : undefined}
            className="grid min-h-0 flex-1 grid-cols-2 gap-2 overflow-y-auto p-0.5 outline-none"
            renderEmptyState={() => (
              <p
                role="status"
                className="col-span-2 px-2 py-6 text-center text-sm text-slate-500 dark:text-slate-300"
              >
                No layouts match your search.
              </p>
            )}
          >
            {favourites.length > 0 && (
              <ListBoxSection
                id="favourites"
                className="col-span-2 grid grid-cols-2 gap-2"
              >
                <Header className="col-span-2 px-1 text-xs font-semibold">
                  Favourites
                </Header>
                <Collection
                  items={favourites}
                  dependencies={[options, defaultLayout.id, favouriteIds]}
                >
                  {renderChoice}
                </Collection>
              </ListBoxSection>
            )}
            {others.length > 0 ? (
              <ListBoxSection
                id="other-layouts"
                className="col-span-2 grid grid-cols-2 gap-2"
              >
                <Header className="col-span-2 px-1 text-xs font-semibold">
                  {favourites.length ? "Other layouts" : "Layouts"}
                </Header>
                <Collection
                  items={others}
                  dependencies={[options, defaultLayout.id, favouriteIds]}
                >
                  {renderChoice}
                </Collection>
                {createItem}
              </ListBoxSection>
            ) : (
              createItem
            )}
          </ListBox>
        </Autocomplete>
      </Popover>
    </Select>
  );
}
