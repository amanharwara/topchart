import ImageIcon from "../icons/ImageIcon";
import SettingsIcon from "../icons/SettingsIcon";
import { useDarkMode, useSetDarkMode } from "../stores/settings";
import {
  EnabledChartTypes,
  setSelectedChartId,
  useChartsList,
  useSelectedChart,
} from "../stores/charts";
import type { CommandGroup } from "./CommandPalette";

// Register application commands here; the palette only renders and runs them.
export function useCommandGroups(): CommandGroup[] {
  const charts = useChartsList();
  const selectedChart = useSelectedChart();
  const darkMode = useDarkMode();
  const setDarkMode = useSetDarkMode();

  return [
    {
      id: "switch-chart",
      label: "Switch chart",
      commands: charts.map((chart) => ({
        id: `switch-chart:${chart.id}`,
        label: `Switch to ${chart.title || "Untitled"}`,
        description: EnabledChartTypes[chart.type] ?? chart.type,
        keywords: ["charts", "open", "go to"],
        icon: ImageIcon,
        badge: chart.id === selectedChart?.id ? "Current" : undefined,
        onAction: () => setSelectedChartId(chart.id),
      })),
    },
    {
      id: "appearance",
      label: "Appearance",
      commands: [
        {
          id: "toggle-dark-mode",
          label: "Toggle dark mode",
          description: darkMode ? "Use the light theme" : "Use the dark theme",
          keywords: ["theme", "appearance", "light", "dark", "mode"],
          icon: SettingsIcon,
          badge: darkMode ? "On" : "Off",
          onAction: () => setDarkMode(!darkMode),
        },
      ],
    },
  ];
}
