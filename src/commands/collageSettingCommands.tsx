import { openCollageLayoutCreator } from "../stores/collageLayoutCreator";
import SettingsIcon from "../icons/SettingsIcon";
import StarIcon from "../icons/StarIcon";
import type { LayoutPreferences } from "../stores/collageLayoutPreferences";
import { type MusicCollage, updateMusicCollageOptions } from "../stores/charts";
import {
  BackgroundImageEditor,
  ColorEditor,
  FontEditor,
  NumberEditor,
} from "./CollageEditors";
import type { Command, CommandChoice } from "./types";
import {
  applyCollageLayout,
  collagePresets,
  getCollageLayout,
  getCollageMinimumSize,
  getCollagePresetId,
} from "../musicCollage/layouts";

type ChoiceProperty =
  "gap" | "padding" | "imageFit" | "backgroundType" | "fontStyle";

export function getCollageSettingCommands(
  chartId: string,
  options: MusicCollage,
  preferences: LayoutPreferences,
): Command[] {
  const customLayout = options.customLayouts?.find(
    (layout) => layout.id === options.layout,
  );
  const preset = collagePresets.find(
    (preset) => preset.value === getCollagePresetId(options.layout),
  );
  const layoutId = customLayout?.id ?? preset?.value ?? "grid";
  const layoutName = customLayout?.name ?? preset?.label ?? "Grid";
  const isFavourite = preferences.favouriteIds.includes(layoutId);
  const isDefault = preferences.defaultLayout.id === layoutId;
  const layout = getCollageLayout(options);
  const id = (property: string) => `collage:${chartId}:set-${property}`;
  const info = (property: string, label: string, badge: string) => ({
    id: id(property),
    label,
    badge,
    icon: SettingsIcon,
    keywords: ["collage", "settings"],
  });
  const update = <Property extends keyof MusicCollage>(
    property: Property,
    value: MusicCollage[Property],
  ) =>
    updateMusicCollageOptions(chartId, (collage) => {
      collage[property] = value;
    });
  const choice = <Property extends ChoiceProperty>(
    property: Property,
    label: string,
    choices: (CommandChoice & { id: MusicCollage[Property] & string })[],
    fallback: MusicCollage[Property],
  ): Command => {
    const value = options[property] ?? fallback;
    return {
      ...info(
        property,
        label,
        choices.find((option) => option.id === value)?.label ?? String(value),
      ),
      kind: "choice",
      value: String(value),
      choices,
      onChange: (value) => {
        const selected = choices.find((option) => option.id === value);
        if (selected) update(property, selected.id);
      },
    };
  };
  const spacing = [
    { id: "none", label: "None" },
    { id: "small", label: "Small" },
    { id: "medium", label: "Medium" },
    { id: "large", label: "Large" },
  ] as const;

  return [
    {
      ...info("layout", "Set collage layout…", layoutName),
      kind: "choice",
      value: layoutId,
      choices: [
        ...collagePresets.map((preset) => ({
          id: preset.value,
          label: preset.label,
        })),
        ...(options.customLayouts ?? []).map((layout) => ({
          id: layout.id,
          label: layout.name,
        })),
      ],
      onChange: (id) =>
        updateMusicCollageOptions(chartId, (collage) =>
          applyCollageLayout(collage, id),
        ),
    },
    {
      id: `collage:${chartId}:toggle-favourite-layout`,
      label: "Toggle favourite layout",
      description: `${isFavourite ? "Remove" : "Add"} ${layoutName} ${isFavourite ? "from" : "to"} your favourites.`,
      keywords: ["collage", "layout", "favourite", "favorite", "star"],
      icon: StarIcon,
      badge: isFavourite ? "On" : "Off",
      onAction: () => preferences.toggleFavourite(layoutId),
    },
    {
      id: `collage:${chartId}:set-default-layout`,
      label: "Set current layout as default",
      description: `Use ${layoutName} for new collage charts.`,
      keywords: ["collage", "layout", "default", "set as default"],
      icon: SettingsIcon,
      badge: isDefault ? "Default" : layoutName,
      isDisabled: isDefault,
      onAction: () => preferences.setDefaultLayout(layoutId, customLayout),
    },
    {
      id: `collage:${chartId}:create-layout`,
      label: "Create layout…",
      description: "Create a custom collage layout.",
      keywords: ["collage", "layout", "custom", "new"],
      icon: SettingsIcon,
      isDisabled: (options.customLayouts?.length ?? 0) >= 50,
      onAction: () => openCollageLayoutCreator(chartId, options),
    },
    ...(["rows", "columns"] as const)
      .filter(
        () =>
          !options.customLayouts?.some(
            (layout) => layout.id === options.layout,
          ),
      )
      .map((property): Command => {
        const label = property === "rows" ? "Rows" : "Columns";
        return {
          ...info(
            property,
            `Set ${label.toLowerCase()}…`,
            String(layout[property]),
          ),
          kind: "editor",
          renderEditor: (props) => (
            <NumberEditor
              {...props}
              label={label}
              value={layout[property]}
              minimum={getCollageMinimumSize(options.layout)}
              onSave={(value) => update(property, value)}
            />
          ),
        };
      }),
    choice("gap", "Set gap…", [...spacing], "small"),
    choice("padding", "Set padding…", [...spacing], "small"),
    choice(
      "imageFit",
      "Set image fit…",
      [
        { id: "contain", label: "Fit inside" },
        { id: "cover", label: "Natural" },
        { id: "fill", label: "Stretch to fill" },
      ],
      "cover",
    ),
    choice(
      "backgroundType",
      "Set background type…",
      [
        { id: "color", label: "Color" },
        { id: "image", label: "Image", nextCommandId: id("backgroundImage") },
        { id: "transparent", label: "Transparent" },
      ],
      "color",
    ),
    choice(
      "fontStyle",
      "Set font style…",
      [
        { id: "sans", label: "Sans-serif" },
        { id: "serif", label: "Serif" },
        { id: "mono", label: "Monospace" },
        { id: "custom", label: "Custom", nextCommandId: id("fontFamily") },
      ],
      "sans",
    ),
    {
      ...info("foregroundColor", "Set text color…", options.foregroundColor),
      kind: "editor",
      renderEditor: (props) => (
        <ColorEditor
          {...props}
          label="Text color"
          value={options.foregroundColor}
          onSave={(value) => update("foregroundColor", value)}
        />
      ),
    },
    {
      ...info(
        "backgroundColor",
        "Set background color…",
        options.backgroundColor,
      ),
      kind: "editor",
      renderEditor: (props) => (
        <ColorEditor
          {...props}
          label="Background color"
          value={options.backgroundColor}
          onSave={(value) =>
            updateMusicCollageOptions(chartId, (collage) => {
              collage.backgroundColor = value;
              collage.backgroundType = "color";
            })
          }
        />
      ),
    },
    {
      ...info("fontFamily", "Set custom font…", options.fontFamily),
      kind: "editor",
      renderEditor: (props) => (
        <FontEditor
          {...props}
          value={options.fontFamily}
          onSave={(value) =>
            updateMusicCollageOptions(chartId, (collage) => {
              collage.fontFamily = value;
              collage.fontStyle = "custom";
            })
          }
        />
      ),
    },
    {
      ...info(
        "backgroundImage",
        "Set background image…",
        options.backgroundImageSource === "upload" ||
          (!options.backgroundImageSource && options.backgroundImageId)
          ? "Device image"
          : "URL",
      ),
      kind: "editor",
      renderEditor: (props) => (
        <BackgroundImageEditor {...props} chartId={chartId} options={options} />
      ),
    },
  ];
}
