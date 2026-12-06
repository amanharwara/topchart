import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  applyCollageLayout,
  collagePresets,
  getCollagePresetId,
  type CustomCollageLayout,
} from "../musicCollage/layouts";
import type { MusicCollage } from "./charts";

export const collageLayoutPreferencesKey = "collage-layout-preferences";

type DefaultLayout = {
  id: string;
  customLayout?: CustomCollageLayout;
};

const copyLayout = (layout: CustomCollageLayout): CustomCollageLayout => ({
  ...layout,
  slots: layout.slots.map((slot) => ({ ...slot })),
});

export interface LayoutPreferences {
  favouriteIds: string[];
  defaultLayout: DefaultLayout;
  toggleFavourite: (id: string) => void;
  setDefaultLayout: (id: string, layout?: CustomCollageLayout) => void;
  updateCustomLayout: (layout: CustomCollageLayout) => void;
  forgetLayout: (id: string) => void;
}

export const useCollageLayoutPreferences = create<LayoutPreferences>()(
  persist(
    (set) => ({
      favouriteIds: [],
      defaultLayout: { id: "grid" },
      toggleFavourite: (id) =>
        set((state) => ({
          favouriteIds: state.favouriteIds.includes(id)
            ? state.favouriteIds.filter((saved) => saved !== id)
            : [...state.favouriteIds, id],
        })),
      setDefaultLayout: (id, customLayout) =>
        set({
          defaultLayout: customLayout
            ? { id: customLayout.id, customLayout: copyLayout(customLayout) }
            : { id: getCollagePresetId(id) },
        }),
      updateCustomLayout: (layout) =>
        set((state) =>
          state.defaultLayout.id === layout.id
            ? {
                defaultLayout: {
                  id: layout.id,
                  customLayout: copyLayout(layout),
                },
              }
            : {},
        ),
      forgetLayout: (id) =>
        set((state) => ({
          favouriteIds: state.favouriteIds.filter((saved) => saved !== id),
          defaultLayout:
            state.defaultLayout.id === id
              ? { id: "grid" }
              : state.defaultLayout,
        })),
    }),
    {
      name: collageLayoutPreferencesKey,
      partialize: ({ favouriteIds, defaultLayout }) => ({
        favouriteIds,
        defaultLayout,
      }),
    },
  ),
);

export function applyDefaultCollageLayout(options: MusicCollage): MusicCollage {
  const { defaultLayout } = useCollageLayoutPreferences.getState();
  if (defaultLayout.customLayout) {
    const layout = copyLayout(defaultLayout.customLayout);
    options.customLayouts = [layout];
    applyCollageLayout(options, layout.id);
  } else {
    const id = getCollagePresetId(defaultLayout.id);
    applyCollageLayout(
      options,
      collagePresets.some((preset) => preset.value === id) ? id : "grid",
    );
  }
  return options;
}
