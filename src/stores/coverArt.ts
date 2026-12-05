import { create } from "zustand";

export type CoverArtTab = "Search" | "Link" | "Upload";

const useCoverArtStore = create<{ currentTab: CoverArtTab }>(() => ({
  currentTab: "Search",
}));

export const useCoverArtTab = () =>
  useCoverArtStore((state) => state.currentTab);

export const setCoverArtTab = (currentTab: CoverArtTab) =>
  useCoverArtStore.setState({ currentTab });
