import ImageIcon from "../icons/ImageIcon";
import SettingsIcon from "../icons/SettingsIcon";
import { useDarkMode, useSetDarkMode } from "../stores/settings";
import {
  EnabledChartTypes,
  isMusicCollageChart,
  setSelectedChartId,
  setSelectedMusicCollageProperty,
  type MusicCollage,
  useChartsList,
  useSelectedChart,
} from "../stores/charts";
import type { Command, CommandGroup } from "./CommandPalette";

type CollageToggleProperty =
  | "showChartTitle"
  | "showTitles"
  | "positionTitlesBelowCover"
  | "allowEditingTitles"
  | "groupTitles";

function getCollageCommands(options: MusicCollage): Command[] {
  const toggle = (
    property: CollageToggleProperty,
    label: string,
    description: string,
    disabledReason?: string,
  ): Command => {
    const enabled = options[property] ?? property === "groupTitles";
    return {
      id: `collage:toggle-${property}`,
      label,
      description: disabledReason ?? description,
      keywords: ["collage", "settings", "show", "hide"],
      icon: SettingsIcon,
      badge: enabled ? "On" : "Off",
      isDisabled: Boolean(disabledReason),
      onAction: () => setSelectedMusicCollageProperty(property, !enabled),
    };
  };

  const titlesRequired = options.showTitles
    ? undefined
    : "Show album titles to use this setting.";

  return [
    toggle(
      "showChartTitle",
      "Toggle chart title",
      "Show or hide the chart title.",
    ),
    toggle("showTitles", "Toggle album titles", "Show or hide album titles."),
    toggle(
      "positionTitlesBelowCover",
      "Toggle album titles below cover",
      "Position album titles below their covers.",
      titlesRequired,
    ),
    toggle(
      "allowEditingTitles",
      "Toggle album title editing",
      "Allow editing album titles on the collage.",
      titlesRequired,
    ),
    toggle(
      "groupTitles",
      "Toggle grouped album titles",
      "Group album titles beside the collage.",
      titlesRequired ??
        (options.positionTitlesBelowCover
          ? "Move album titles away from below covers to use this setting."
          : undefined),
    ),
  ];
}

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
    ...(isMusicCollageChart(selectedChart)
      ? [
          {
            id: "collage-options",
            label: "Collage options",
            commands: getCollageCommands(selectedChart.options),
          },
        ]
      : []),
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
