import { nanoid } from "nanoid";
import { create } from "zustand";
import {
  getCollageLayout,
  type CustomCollageLayout,
} from "../musicCollage/layouts";
import type { MusicCollage } from "./charts";

export const useCollageLayoutCreator = create<{
  draft: { chartId: string; layout: CustomCollageLayout } | null;
}>(() => ({ draft: null }));

export function openCollageLayoutCreator(
  chartId: string,
  options: MusicCollage,
  layout?: CustomCollageLayout,
) {
  if (!layout && (options.customLayouts?.length ?? 0) >= 50) return;
  useCollageLayoutCreator.setState({
    draft: {
      chartId,
      layout: layout ?? {
        ...getCollageLayout(options),
        id: `custom-${nanoid()}`,
        name: "",
      },
    },
  });
}

export const closeCollageLayoutCreator = () =>
  useCollageLayoutCreator.setState({ draft: null });
