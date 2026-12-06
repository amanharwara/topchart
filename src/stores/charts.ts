import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useShallow } from "zustand/react/shallow";
import { nanoid } from "nanoid";
import { produce } from "immer";
import { arraySwap } from "@dnd-kit/sortable";
import { z } from "zod";
import { CustomCollageLayoutParser } from "../musicCollage/layouts";
import { applyDefaultCollageLayout } from "./collageLayoutPreferences";

const MusicCollageSpacingParser = z.union([
  z.literal("none"),
  z.literal("small"),
  z.literal("medium"),
  z.literal("large"),
]);
export type MusicCollageSpacing = z.infer<typeof MusicCollageSpacingParser>;

const MusicCollageItemParser = z.object({
  id: z.string(),
  image: z.string().nullable(),
  title: z.string(),
});
export type MusicCollageItem = z.infer<typeof MusicCollageItemParser>;

const MusicCollageBackgroundTypeParser = z.enum([
  "color",
  "image",
  "transparent",
]);
const MusicCollageBackgroundImageSourceParser = z.enum(["url", "upload"]);

const MusicCollageFontStyleParser = z.union([
  z.literal("sans"),
  z.literal("serif"),
  z.literal("mono"),
  z.literal("custom"),
]);
export type MusicCollageFontStyle = z.infer<typeof MusicCollageFontStyleParser>;

const ImageFitParser = z.union([
  z.literal("fill"), // stretch
  z.literal("contain"), // fit
  z.literal("cover"), // natural
]);
export type ImageFit = z.infer<typeof ImageFitParser>;

const MusicCollageDimensionParser = z.number().min(1).max(10);

const MusicCollageParser = z.object({
  rows: MusicCollageDimensionParser,
  columns: MusicCollageDimensionParser,
  layout: z.string().default("grid"),
  customLayouts: z.array(CustomCollageLayoutParser).max(50).default([]),
  gap: MusicCollageSpacingParser,
  padding: MusicCollageSpacingParser,
  items: z.array(MusicCollageItemParser),
  showChartTitle: z.boolean().default(false),
  backgroundType: MusicCollageBackgroundTypeParser,
  backgroundColor: z.string(),
  backgroundImage: z.string(),
  backgroundImageId: z.string().optional(),
  backgroundImageSource: MusicCollageBackgroundImageSourceParser.optional(),
  fontStyle: MusicCollageFontStyleParser,
  fontFamily: z.string(),
  foregroundColor: z.string(),
  showTitles: z.boolean(),
  positionTitlesBelowCover: z.boolean(),
  allowEditingTitles: z.boolean(),
  groupTitles: z.boolean().default(true),
  imageFit: ImageFitParser.default("cover"),
});
export type MusicCollage = z.infer<typeof MusicCollageParser>;

export function getMusicCollageBackgroundImageSource(collage: MusicCollage) {
  return (
    collage.backgroundImageSource ??
    (collage.backgroundImageId ? "upload" : "url")
  );
}

const TierRowParser = z.object({
  id: z.string(),
  label: z.string(),
  color: z.union([
    z.string().regex(/^#[0-9a-f]{6}$/i),
    z
      .string()
      .regex(/^hsl\(\d+(?:\.\d+)?,\s*\d+(?:\.\d+)?%,\s*\d+(?:\.\d+)?%\)$/),
  ]),
  items: z.array(MusicCollageItemParser),
});
export type TierRow = z.infer<typeof TierRowParser>;

const defaultTiers = (): TierRow[] =>
  (
    [
      ["S", "#ff7f7f"],
      ["A", "#ffbf7f"],
      ["B", "#ffdf7f"],
      ["C", "#ffff7f"],
      ["D", "#bfff7f"],
    ] as const
  ).map(([label, color]) => ({
    id: nanoid(),
    label,
    color,
    items: [],
  }));

const TierListParser = z.object({
  tiers: z.array(TierRowParser).min(1).default(defaultTiers),
  wrapRows: z.boolean().default(true),
});

export type ChartType =
  "musicCollage" | "lastfm-top-5" | "lastfm-collage" | "tier-list";

function isRetiredChartType(type: unknown) {
  return type === "spotify-artists" || type === "spotify-tracks";
}

export const EnabledChartTypes: Partial<{ [key in ChartType]: string }> = {
  musicCollage: "Music Collage",
  "tier-list": "Tier list",
};

export const CommonChartOptionsParser = z.object({
  id: z.string(),
  title: z.string(),
});
const ChartOptionsParser = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("musicCollage"),
    options: MusicCollageParser,
  }),
  z.object({
    type: z.literal("lastfm-top-5"),
    options: z.object({}),
  }),
  z.object({
    type: z.literal("lastfm-collage"),
    options: z.object({}),
  }),
  z.object({
    type: z.literal("tier-list"),
    options: TierListParser,
  }),
]);
export type Chart = z.infer<typeof CommonChartOptionsParser> &
  z.infer<typeof ChartOptionsParser>;
export type ChartWithoutId = Omit<Chart, "id">;

const MaxNumberOfRows = 10;
const MaxNumberOfColumns = 10;

const getMusicCollageDefaultOptions = (): MusicCollage =>
  applyDefaultCollageLayout({
    rows: 3,
    columns: 3,
    layout: "grid",
    customLayouts: [],
    gap: "small",
    padding: "small",
    items: new Array(MaxNumberOfRows * MaxNumberOfColumns)
      .fill(null)
      .map(() => ({
        id: nanoid(),
        title: "",
        image: null,
      })),
    showChartTitle: false,
    backgroundType: "color",
    backgroundColor: "#000000",
    backgroundImage: "",
    fontStyle: "sans",
    fontFamily: "Inter",
    foregroundColor: "#FFFFFF",
    showTitles: false,
    positionTitlesBelowCover: false,
    allowEditingTitles: false,
    groupTitles: true,
    imageFit: "cover",
  });

export const DiscriminatedChartOptionsParser = z.preprocess((chart) => {
  if (
    typeof chart === "object" &&
    chart !== null &&
    "type" in chart &&
    isRetiredChartType(chart.type)
  ) {
    return { type: "musicCollage", options: getMusicCollageDefaultOptions() };
  }
  return chart;
}, ChartOptionsParser);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const DefaultOptionsForChartType: Partial<{ [key in ChartType]: () => any }> = {
  musicCollage: getMusicCollageDefaultOptions,
  "tier-list": () => TierListParser.parse({}),
};

const getNewChartWithDefaults = ({
  id,
  title,
  type,
}: {
  id?: string;
  title?: string;
  type?: ChartType;
}): Chart => {
  const typeToUse = type ?? "musicCollage";
  const defaultOptions = typeToUse
    ? DefaultOptionsForChartType[typeToUse]
    : undefined;

  return {
    id: id ?? nanoid(),
    title: title ?? "Untitled",
    type: typeToUse,
    options: defaultOptions
      ? defaultOptions()
      : getMusicCollageDefaultOptions(),
  };
};

export const isMusicCollageChart = (
  chart: Chart | undefined,
): chart is Chart & {
  type: "musicCollage";
  options: MusicCollage;
} => {
  if (!chart) return false;
  return chart.type === "musicCollage";
};

interface ChartStore {
  selectedChartId: Chart["id"];
  setSelectedChartId: (id: string) => void;

  charts: Chart[];
  setSelectedChartTitle: (title: string) => void;
  setSelectedChartType: (type: ChartType) => void;

  setMusicCollageItem: (
    index: number,
    item: Partial<Omit<MusicCollageItem, "id">>,
  ) => void;
  moveMusicCollageItem: (oldIndex: number, newIndex: number) => void;

  musicCollageEditingTitleFor: number;
  setMusicCollageEditingTitleFor: (itemIndex: number) => void;

  musicCollageAddingCoverTo: number;
  setMusicCollageAddingCoverTo: (itemIndex: number) => void;

  isDownloading: boolean;
  setIsDownloading: (isDownloading: boolean) => void;
}
const useChartStore = create<ChartStore>()(
  persist(
    (set) => ({
      selectedChartId: "initial",
      setSelectedChartId: (id: string) => {
        set({
          selectedChartId: id,
        });
      },

      charts: [getNewChartWithDefaults({ id: "initial" })],

      setSelectedChartTitle: (title: string) => {
        set(
          produce((state: ChartStore) => {
            const selectedChart = state.charts.find(
              (chart) => chart.id === state.selectedChartId,
            );
            if (selectedChart) selectedChart.title = title;
          }),
        );
      },

      setSelectedChartType: (type: ChartType) => {
        set(
          produce((state: ChartStore) => {
            const selectedChart = state.charts.find(
              (chart) => chart.id === state.selectedChartId,
            );
            if (!selectedChart) return;
            if (
              !confirm(
                "Changing the chart type will reset all options. Are you sure?",
              )
            )
              return;
            selectedChart.type = type;
            const defaultsOptionsFunction = DefaultOptionsForChartType[type];
            if (defaultsOptionsFunction) {
              selectedChart.options = defaultsOptionsFunction();
            } else {
              selectedChart.options = {};
            }
          }),
        );
      },

      setMusicCollageItem: (
        index: number,
        item: Partial<Omit<MusicCollageItem, "id">>,
      ) => {
        set(
          produce((state: ChartStore) => {
            const selectedChart = state.charts.find(
              (chart) => chart.id === state.selectedChartId,
            );
            if (!isMusicCollageChart(selectedChart)) {
              return;
            }
            const existingItem = selectedChart.options.items[index]!;
            selectedChart.options.items[index] = {
              ...existingItem,
              ...item,
            };
          }),
        );
      },

      moveMusicCollageItem: (oldIndex: number, newIndex: number) => {
        set(
          produce((state: ChartStore) => {
            const selectedChart = state.charts.find(
              (chart) => chart.id === state.selectedChartId,
            );

            if (!isMusicCollageChart(selectedChart)) {
              return;
            }

            const items = selectedChart.options.items;

            if (
              oldIndex < 0 ||
              newIndex < 0 ||
              newIndex >= items.length ||
              oldIndex >= items.length
            ) {
              throw new Error("Index(s) are out of bounds.");
            }

            const itemToInsert = items.splice(oldIndex, 1)[0];

            if (!itemToInsert) {
              throw new Error("Could not get item to insert");
            }

            items.splice(newIndex, 0, itemToInsert);
          }),
        );
      },

      musicCollageEditingTitleFor: -1,
      setMusicCollageEditingTitleFor(itemIndex) {
        set({
          musicCollageEditingTitleFor: itemIndex,
        });
      },

      musicCollageAddingCoverTo: -1,
      setMusicCollageAddingCoverTo(itemIndex) {
        set({
          musicCollageAddingCoverTo: itemIndex,
        });
      },

      isDownloading: Boolean(false),
      setIsDownloading(isDownloading: boolean) {
        set({
          isDownloading,
        });
      },
    }),
    {
      name: "charts",
      version: 2,
      migrate: (persisted) => {
        const state = persisted as ChartStore;
        state.charts = state.charts.map((chart) => {
          if (isRetiredChartType(chart.type)) {
            return getNewChartWithDefaults({
              id: chart.id,
              title: chart.title,
            });
          }
          // Older imports could contain a tier-list placeholder with empty options.
          if (chart.type === "tier-list" && !chart.options.tiers) {
            chart.options.tiers = defaultTiers();
          }
          return chart;
        });
        return state;
      },
      partialize: (state) =>
        Object.fromEntries(
          Object.entries(state).filter(
            ([key]) =>
              ![
                "musicCollageEditingTitleFor",
                "musicCollageAddingCoverTo",
                "isDownloading",
              ].includes(key),
          ),
        ),
    },
  ),
);

export const getSelectedChart = () => {
  const selectedChartId = useChartStore.getState().selectedChartId;
  const selectedChart = useChartStore
    .getState()
    .charts.find((chart) => chart.id === selectedChartId);
  if (!selectedChart) {
    throw new Error("Could not find selected chart");
  }
  return selectedChart;
};

export const addNewDefaultChart = (title?: string, type?: ChartType) => {
  const newChart = getNewChartWithDefaults({
    title: title || `Untitled ${useChartStore.getState().charts.length + 1}`,
    type: type,
  });
  useChartStore.setState((state) => ({
    charts: [...state.charts, newChart],
  }));
  return newChart.id;
};

export const addNewChart = (chart: ChartWithoutId, id = nanoid()) => {
  const newChart = {
    ...chart,
  } as Chart;
  // when importing charts from files, we have an images field on the chart
  // which contains all the images for it. we don't want to store those in the
  // state since we import them separately into indexedDB.
  if ("images" in newChart) {
    delete newChart.images;
  }
  newChart.id = id;
  useChartStore.setState((state) => ({
    charts: [...state.charts, newChart],
  }));
  return id;
};

export const deleteChart = (id: string) => {
  const charts = useChartStore.getState().charts;
  const chartIndex = charts.findIndex((chart) => chart.id === id);
  const nextChart = charts[chartIndex - 1];
  useChartStore.setState((state) => ({
    charts: state.charts.filter((chart) => chart.id !== id),
  }));
  if (nextChart) {
    useChartStore.getState().setSelectedChartId(nextChart.id);
  } else {
    const id = addNewDefaultChart();
    useChartStore.getState().setSelectedChartId(id);
  }
};

export const useChartsList = () => useChartStore((s) => s.charts);

export const useSelectedChart = () =>
  useChartStore((s) => s.charts.find((c) => c.id === s.selectedChartId));

export const useSelectedChartType = () =>
  useChartStore((s) => {
    const selectedChart = s.charts.find((c) => c.id === s.selectedChartId);
    if (!selectedChart) {
      throw new Error("Could not find selected chart");
    }
    return selectedChart.type;
  });

export const setSelectedChartId = (id: string) =>
  useChartStore.getState().setSelectedChartId(id);

export const useSetSelectedChartTitle = () =>
  useChartStore((s) => s.setSelectedChartTitle);

export const useSetSelectedChartType = () =>
  useChartStore((s) => s.setSelectedChartType);

export const useSelectedMusicCollageEditingTitleFor = (): [
  number,
  (itemIndex: number) => void,
] =>
  useChartStore(
    useShallow((s) => [
      s.musicCollageEditingTitleFor,
      s.setMusicCollageEditingTitleFor,
    ]),
  );

export const useSelectedMusicCollageAddingCoverTo = (): [
  number,
  (itemIndex: number) => void,
] =>
  useChartStore(
    useShallow((s) => [
      s.musicCollageAddingCoverTo,
      s.setMusicCollageAddingCoverTo,
    ]),
  );

export const useSetMusicCollageItem = () =>
  useChartStore((s) => s.setMusicCollageItem);

export const useMoveMusicCollageItem = () =>
  useChartStore((s) => s.moveMusicCollageItem);

export function swapMusicCollageItems(oldIndex: number, newIndex: number) {
  updateMusicCollageOptions(getSelectedChart().id, (options) => {
    if (!options.items[oldIndex] || !options.items[newIndex]) return;
    options.items = arraySwap(options.items, oldIndex, newIndex);
  });
}

export const getMusicCollageItem = (index: number) => {
  const state = useChartStore.getState();

  const selectedChart = state.charts.find(
    (chart) => chart.id === state.selectedChartId,
  );

  if (!isMusicCollageChart(selectedChart)) {
    throw new Error("Selected chart is not a music collage");
  }

  return selectedChart.options.items[index];
};

export const useIsDownloading = () => useChartStore((s) => s.isDownloading);

export const useSetIsDownloading = () =>
  useChartStore((s) => s.setIsDownloading);

export function useSelectedMusicCollageProperty<
  Prop extends keyof MusicCollage,
>(prop: Prop, defaultValue?: unknown): MusicCollage[Prop] {
  return useChartStore((s) => {
    const selectedChart = s.charts.find((c) => c.id === s.selectedChartId);
    if (!isMusicCollageChart(selectedChart)) {
      throw new Error("Selected chart is not a music collage");
    }
    const value = selectedChart.options[prop];
    return value ?? (defaultValue as MusicCollage[Prop]);
  });
}

export function setSelectedMusicCollageProperty<
  Prop extends keyof MusicCollage,
>(prop: Prop, value: MusicCollage[Prop]) {
  useChartStore.setState(
    produce((state: ChartStore) => {
      const selectedChart = state.charts.find(
        (c) => c.id === state.selectedChartId,
      );
      if (!isMusicCollageChart(selectedChart)) {
        throw new Error("Selected chart is not a music collage");
      }
      selectedChart.options[prop] = value;
    }),
  );
}

export function setMusicCollageBackgroundImageId(
  chartId: string,
  imageId: string | undefined,
) {
  useChartStore.setState(
    produce((state: ChartStore) => {
      const chart = state.charts.find((chart) => chart.id === chartId);
      if (!isMusicCollageChart(chart)) return;
      chart.options.backgroundImageSource ??= "upload";
      chart.options.backgroundImageId = imageId;
    }),
  );
}

export function updateMusicCollageOptions(
  chartId: string,
  update: (options: MusicCollage) => void,
) {
  useChartStore.setState(
    produce((state: ChartStore) => {
      const chart = state.charts.find((chart) => chart.id === chartId);
      if (isMusicCollageChart(chart)) update(chart.options);
    }),
  );
}

export function updateTierListOptions(
  chartId: string,
  update: (options: z.infer<typeof TierListParser>) => void,
) {
  useChartStore.setState(
    produce((state: ChartStore) => {
      const chart = state.charts.find((chart) => chart.id === chartId);
      if (chart?.type === "tier-list") update(chart.options);
    }),
  );
}

export function updateTiers(
  chartId: string,
  update: (tiers: TierRow[]) => void,
) {
  updateTierListOptions(chartId, (options) => update(options.tiers));
}

export function addTierCover(
  chartId: string,
  tierId: string,
  cover: Pick<MusicCollageItem, "title" | "image">,
  beforeItemId?: string,
) {
  updateTiers(chartId, (tiers) => {
    const tier = tiers.find((tier) => tier.id === tierId);
    if (!tier) return;
    const index = tier.items.findIndex((item) => item.id === beforeItemId);
    tier.items.splice(index < 0 ? tier.items.length : index, 0, {
      id: nanoid(),
      ...cover,
    });
  });
}

export function moveTierCover(
  chartId: string,
  itemId: string,
  tierId: string,
  overItemId?: string,
) {
  updateTiers(chartId, (tiers) => {
    const source = tiers.find((tier) =>
      tier.items.some((item) => item.id === itemId),
    );
    const target = tiers.find((tier) => tier.id === tierId);
    if (!source || !target || itemId === overItemId) return;
    const index = target.items.findIndex((item) => item.id === overItemId);
    const sourceIndex = source.items.findIndex((item) => item.id === itemId);
    const [item] = source.items.splice(sourceIndex, 1);
    target.items.splice(index < 0 ? target.items.length : index, 0, item!);
  });
}

export function swapTierCovers(
  chartId: string,
  itemId: string,
  overItemId: string,
) {
  updateTiers(chartId, (tiers) => {
    const source = tiers.find((tier) =>
      tier.items.some((item) => item.id === itemId),
    );
    const target = tiers.find((tier) =>
      tier.items.some((item) => item.id === overItemId),
    );
    if (!source || !target || itemId === overItemId) return;
    const from = source.items.findIndex((item) => item.id === itemId);
    const to = target.items.findIndex((item) => item.id === overItemId);
    const sourceItem = source.items[from]!;
    source.items[from] = target.items[to]!;
    target.items[to] = sourceItem;
  });
}
