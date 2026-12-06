import { useState } from "react";
import Button from "../components/Button";
import CollageLayoutSelect from "./CollageLayoutSelect";
import { openCollageLayoutCreator } from "../stores/collageLayoutCreator";
import { ToggleButton } from "react-aria-components";
import StarIcon from "../icons/StarIcon";
import { useCollageLayoutPreferences } from "../stores/collageLayoutPreferences";
import {
  isMusicCollageChart,
  updateMusicCollageOptions,
  useSelectedChart,
} from "../stores/charts";
import {
  applyCollageLayout,
  collagePresets,
  getCollageLayout,
  getCollagePresetId,
} from "../musicCollage/layouts";

export default function CollageLayoutOptions() {
  const chart = useSelectedChart();
  const [announcement, setAnnouncement] = useState("");
  const {
    favouriteIds,
    defaultLayout,
    toggleFavourite,
    setDefaultLayout,
    forgetLayout,
  } = useCollageLayoutPreferences();
  if (!isMusicCollageChart(chart)) return null;
  const { options } = chart;
  const customs = options.customLayouts ?? [];
  const custom = customs.find((layout) => layout.id === options.layout);
  const active =
    custom?.id ??
    collagePresets.find(
      (preset) => preset.value === getCollagePresetId(options.layout),
    )?.value ??
    "grid";
  const layout = getCollageLayout(options);
  const layouts = [
    ...collagePresets.map((preset) => ({ ...preset, isCustom: false })),
    ...customs.map((saved) => ({
      value: saved.id,
      label: saved.name,
      description: `${saved.rows} × ${saved.columns} grid · ${saved.slots.length} cover slots`,
      isCustom: true,
    })),
  ];
  const label = layouts.find((choice) => choice.value === active)!.label;
  const isFavourite = favouriteIds.includes(active);
  const isDefault = defaultLayout.id === active;
  const isCreateDisabled = customs.length >= 50;
  const openCreator = () => openCollageLayoutCreator(chart.id, options);
  return (
    <div className="flex flex-col gap-2.5">
      <div className="text-lg font-semibold">Layout</div>
      <div className="flex items-stretch gap-2">
        <CollageLayoutSelect
          options={options}
          choices={layouts}
          value={active}
          onChange={(id) =>
            updateMusicCollageOptions(chart.id, (options) =>
              applyCollageLayout(options, id),
            )
          }
          onCreateLayout={openCreator}
          isCreateDisabled={isCreateDisabled}
        />
      </div>
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        {custom
          ? `${custom.rows} × ${custom.columns} grid`
          : collagePresets.find((preset) => preset.value === active)
              ?.description}
        {` · ${layout.slots.length} cover slots`}
      </p>
      <div className="flex flex-wrap gap-2">
        <ToggleButton
          aria-label={`Favourite ${label}`}
          isSelected={isFavourite}
          onChange={() => {
            toggleFavourite(active);
            setAnnouncement(
              `${label} ${isFavourite ? "removed from" : "added to"} favourites.`,
            );
          }}
          className="ui-button flex min-h-8 items-center gap-1.5 px-2.5 py-1.5 data-[selected]:border-amber-400/50 data-[selected]:bg-amber-50 data-[selected]:text-amber-800 dark:data-[selected]:border-amber-500/40 dark:data-[selected]:bg-amber-500/10 dark:data-[selected]:text-amber-200"
        >
          <StarIcon
            className={`h-4 w-4 ${isFavourite ? "fill-current text-amber-500 dark:text-amber-400" : ""}`}
          />
          <span className="text-xs">Favourite</span>
        </ToggleButton>
        <Button
          aria-label={`Set ${label} as default layout`}
          isDisabled={isDefault}
          onClick={() => {
            setDefaultLayout(active, custom);
            setAnnouncement(
              `${label} is now the default layout for new collage charts.`,
            );
          }}
        >
          {isDefault ? "Default layout" : "Set as default"}
        </Button>
        <Button isDisabled={isCreateDisabled} onClick={openCreator}>
          Create layout
        </Button>
        {custom && (
          <>
            <Button
              onClick={() =>
                openCollageLayoutCreator(chart.id, options, custom)
              }
            >
              Edit layout
            </Button>
            <Button
              onClick={() => {
                forgetLayout(custom.id);
                updateMusicCollageOptions(chart.id, (options) => {
                  options.customLayouts = (options.customLayouts ?? []).filter(
                    (layout) => layout.id !== custom.id,
                  );
                  options.layout = "grid";
                });
              }}
            >
              Delete layout
            </Button>
          </>
        )}
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        The default layout is used for new collage charts.
      </p>
    </div>
  );
}
