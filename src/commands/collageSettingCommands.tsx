import SettingsIcon from "../icons/SettingsIcon";
import { type MusicCollage, updateMusicCollageOptions } from "../stores/charts";
import {
  BackgroundImageEditor,
  ColorEditor,
  FontEditor,
  NumberEditor,
} from "./CollageEditors";
import type { Command, CommandChoice } from "./types";

type ChoiceProperty =
  "gap" | "padding" | "imageFit" | "backgroundType" | "fontStyle";

export function getCollageSettingCommands(
  chartId: string,
  options: MusicCollage,
): Command[] {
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
    ...(["rows", "columns"] as const).map((property): Command => {
      const label = property === "rows" ? "Rows" : "Columns";
      return {
        ...info(
          property,
          `Set ${label.toLowerCase()}…`,
          String(options[property]),
        ),
        kind: "editor",
        renderEditor: (props) => (
          <NumberEditor
            {...props}
            label={label}
            value={options[property]}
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
