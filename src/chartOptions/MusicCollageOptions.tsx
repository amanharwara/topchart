import { useRef } from "react";
import { nanoid } from "nanoid";
import { blobToDataURL } from "../addCoverArt/blobToDataURL";
import Button from "../components/Button";
import ColorPickerButton from "../components/ColorPickerButton";
import { ImageUploadDropZone } from "../components/ImageUploadDropZone";
import Input from "../components/Input";
import InputWithIcon from "../components/InputWithIcon";
import { RadioButtonGroup } from "../components/RadioButtonGroup";
import { Select } from "../components/Select";
import { toastQueue } from "../components/Toast";
import { Toggle } from "../components/Toggle";
import LinkIcon from "../icons/LinkIcon";
import {
  type MusicCollage,
  type MusicCollageFontStyle,
  type MusicCollageSpacing,
  getMusicCollageBackgroundImageSource,
  isMusicCollageChart,
  useSelectedChart,
  useSelectedMusicCollageProperty,
  setMusicCollageBackgroundImageId,
  setSelectedMusicCollageProperty,
  ImageFit,
} from "../stores/charts";
import { storeImageToDB } from "../stores/imageDB";
import classNames from "../utils/classNames";
import { SliderOption } from "./SliderOption";
import CollageLayoutOptions from "./CollageLayoutOptions";
import { getCollageMinimumSize } from "../musicCollage/layouts";

function RowsOption() {
  const rows = useSelectedMusicCollageProperty("rows");
  const minimum = getCollageMinimumSize(
    useSelectedMusicCollageProperty("layout"),
  );

  return (
    <SliderOption
      label="Rows"
      value={Math.max(rows, minimum)}
      onChange={(value) => {
        setSelectedMusicCollageProperty("rows", value);
      }}
      min={minimum}
      max={10}
    />
  );
}

function ColumnsOption() {
  const columns = useSelectedMusicCollageProperty("columns");
  const minimum = getCollageMinimumSize(
    useSelectedMusicCollageProperty("layout"),
  );

  return (
    <SliderOption
      label="Columns"
      value={Math.max(columns, minimum)}
      onChange={(value) => {
        setSelectedMusicCollageProperty("columns", value);
      }}
      min={minimum}
      max={10}
    />
  );
}

function GapOption() {
  const gap = useSelectedMusicCollageProperty("gap");

  return (
    <div className="flex flex-col gap-2.5">
      <div className="text-lg font-semibold">Gap Between Items</div>
      <RadioButtonGroup
        aria-label="Gap between items"
        items={[
          {
            label: "None",
            value: "none",
          },
          {
            label: "Small",
            value: "small",
          },
          {
            label: "Medium",
            value: "medium",
          },
          {
            label: "Large",
            value: "large",
          },
        ]}
        value={gap}
        onChange={(value) => {
          setSelectedMusicCollageProperty("gap", value as MusicCollageSpacing);
        }}
      />
    </div>
  );
}

function PaddingOption() {
  const padding = useSelectedMusicCollageProperty("padding");

  return (
    <div className="flex flex-col gap-2.5">
      <div className="text-lg font-semibold">Padding</div>
      <RadioButtonGroup
        aria-label="Padding"
        items={[
          {
            label: "None",
            value: "none",
          },
          {
            label: "Small",
            value: "small",
          },
          {
            label: "Medium",
            value: "medium",
          },
          {
            label: "Large",
            value: "large",
          },
        ]}
        value={padding}
        onChange={(value) => {
          setSelectedMusicCollageProperty(
            "padding",
            value as MusicCollageSpacing,
          );
        }}
      />
    </div>
  );
}

function AlbumTitleOptions() {
  const showTitles = useSelectedMusicCollageProperty("showTitles");
  const positionTitlesBelowCover = useSelectedMusicCollageProperty(
    "positionTitlesBelowCover",
  );
  const allowEditingTitles =
    useSelectedMusicCollageProperty("allowEditingTitles");
  const groupTitles = useSelectedMusicCollageProperty("groupTitles", true);

  return (
    <>
      <div className="flex flex-col gap-2.5">
        <div className="text-lg font-semibold">Album Titles</div>
        <Toggle
          className="flex select-none items-center gap-3"
          isSelected={showTitles}
          onChange={(checked) => {
            setSelectedMusicCollageProperty("showTitles", checked);
          }}
        >
          Show album titles
        </Toggle>
        <Toggle
          className={classNames(
            "flex items-center gap-3",
            !showTitles && "cursor-not-allowed text-gray-500",
          )}
          isDisabled={!showTitles}
          isSelected={positionTitlesBelowCover}
          onChange={(checked) => {
            setSelectedMusicCollageProperty(
              "positionTitlesBelowCover",
              checked,
            );
          }}
        >
          Position album titles below cover
        </Toggle>
        <Toggle
          className={classNames(
            "flex items-center gap-3",
            !showTitles && "cursor-not-allowed text-gray-500",
          )}
          isDisabled={!showTitles}
          isSelected={allowEditingTitles}
          onChange={(checked) => {
            setSelectedMusicCollageProperty("allowEditingTitles", checked);
          }}
        >
          Allow editing titles
        </Toggle>
        <Toggle
          className={classNames(
            "flex items-center gap-3",
            (!showTitles || positionTitlesBelowCover) &&
              "cursor-not-allowed text-gray-500",
          )}
          isDisabled={!showTitles || positionTitlesBelowCover}
          isSelected={groupTitles}
          onChange={(checked) => {
            setSelectedMusicCollageProperty("groupTitles", checked);
          }}
        >
          Group titles
        </Toggle>
      </div>
    </>
  );
}

function BackgroundOption() {
  const chart = useSelectedChart();
  const uploadRequest = useRef(0);

  if (!isMusicCollageChart(chart)) return null;

  const {
    backgroundColor,
    backgroundImage,
    backgroundImageId,
    backgroundType,
  } = chart.options;
  const imageSource = getMusicCollageBackgroundImageSource(chart.options);

  const uploadBackgroundImage = async (file: File) => {
    const request = ++uploadRequest.current;

    try {
      const content = await blobToDataURL(file);
      const image = new Image();
      image.src = content;
      await image.decode();
      if (request !== uploadRequest.current) return;

      const id = `background-${nanoid()}`;
      await storeImageToDB({ id, content });
      if (request === uploadRequest.current) {
        setMusicCollageBackgroundImageId(chart.id, id);
      }
    } catch {
      if (request === uploadRequest.current) {
        toastQueue.add({
          type: "error",
          title: "Could not use this image",
          description: "Choose an image your browser supports and try again.",
        });
      }
    }
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div className="text-lg font-semibold">Background</div>
      <RadioButtonGroup
        aria-label="Background"
        orientation="horizontal"
        items={[
          { label: "Color", value: "color" },
          { label: "Image", value: "image" },
          { label: "Transparent", value: "transparent" },
        ]}
        value={backgroundType}
        onChange={(value) => {
          setSelectedMusicCollageProperty(
            "backgroundType",
            value as MusicCollage["backgroundType"],
          );
        }}
      />
      {backgroundType === "color" && (
        <div className="flex flex-grow gap-1.5">
          <Input
            aria-label="Background color"
            className="min-w-0"
            placeholder="Enter color..."
            value={backgroundColor}
            onChange={(event) => {
              setSelectedMusicCollageProperty(
                "backgroundColor",
                event.currentTarget.value,
              );
            }}
          />
          <ColorPickerButton
            label="Pick background color"
            value={backgroundColor}
            onChange={(value) => {
              setSelectedMusicCollageProperty("backgroundColor", value);
            }}
            className="px-2.5"
          />
        </div>
      )}
      {backgroundType === "image" && (
        <>
          <RadioButtonGroup
            aria-label="Background image source"
            orientation="horizontal"
            items={[
              { label: "URL", value: "url" },
              { label: "Upload", value: "upload" },
            ]}
            value={imageSource}
            onChange={(value) => {
              setSelectedMusicCollageProperty(
                "backgroundImageSource",
                value as MusicCollage["backgroundImageSource"],
              );
            }}
          />
          {imageSource === "url" ? (
            <InputWithIcon
              icon={LinkIcon}
              aria-label="Background image URL"
              placeholder="Enter image URL..."
              value={backgroundImage}
              onChange={(event) => {
                setSelectedMusicCollageProperty(
                  "backgroundImage",
                  event.currentTarget.value,
                );
              }}
            />
          ) : (
            <div className="flex flex-col gap-2">
              <ImageUploadDropZone
                onSelect={(files) => {
                  const file =
                    Array.from(files).find((file) =>
                      file.type.startsWith("image/"),
                    ) ?? files[0];
                  if (file) void uploadBackgroundImage(file);
                }}
              />
              {backgroundImageId && (
                <Button
                  className="self-start"
                  onClick={() => {
                    uploadRequest.current++;
                    setMusicCollageBackgroundImageId(chart.id, undefined);
                  }}
                >
                  Remove device image
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function FontOption() {
  const fontStyle = useSelectedMusicCollageProperty("fontStyle");
  const fontFamily = useSelectedMusicCollageProperty("fontFamily");

  return (
    <div className="flex flex-col gap-2.5">
      <div className="text-lg font-semibold">Font style</div>
      <Select
        aria-label="Font style"
        value={fontStyle}
        setValue={(value) =>
          setSelectedMusicCollageProperty(
            "fontStyle",
            value as MusicCollageFontStyle,
          )
        }
        options={[
          {
            label: "Sans-serif",
            value: "sans",
          },
          {
            label: "Serif",
            value: "serif",
          },
          {
            label: "Monospace",
            value: "mono",
          },
          {
            label: "Custom",
            value: "custom",
          },
        ]}
      />
      {fontStyle === "custom" && (
        <Input
          aria-label="Custom font"
          placeholder="Select font"
          value={fontFamily}
          onChange={(event) => {
            setSelectedMusicCollageProperty(
              "fontFamily",
              event.currentTarget.value,
            );
          }}
        />
      )}
    </div>
  );
}

function ForegroundColorOption() {
  const foregroundColor = useSelectedMusicCollageProperty("foregroundColor");

  return (
    <div className="flex flex-col gap-2.5">
      <div className="text-lg font-semibold">Text color</div>
      <div className="flex flex-grow gap-1.5">
        <Input
          aria-label="Text color"
          className="min-w-0"
          placeholder="Enter color..."
          value={foregroundColor}
          onChange={(event) => {
            setSelectedMusicCollageProperty(
              "foregroundColor",
              event.currentTarget.value,
            );
          }}
        />
        <ColorPickerButton
          label="Pick text color"
          value={foregroundColor}
          onChange={(value) => {
            setSelectedMusicCollageProperty("foregroundColor", value);
          }}
          className="px-2.5"
        />
      </div>
    </div>
  );
}

function ChartTitleOption() {
  const showChartTitle = useSelectedMusicCollageProperty("showChartTitle");

  return (
    <div className="flex flex-col gap-2.5">
      <div className="text-lg font-semibold">Chart title</div>
      <Toggle
        className="flex select-none items-center gap-3"
        isSelected={showChartTitle}
        onChange={(checked) => {
          setSelectedMusicCollageProperty("showChartTitle", checked);
        }}
      >
        Show chart title
      </Toggle>
    </div>
  );
}

function ImageRenderingOptions() {
  const imageFit = useSelectedMusicCollageProperty("imageFit", "cover");

  return (
    <div className="flex flex-col gap-2.5">
      <div className="text-lg font-semibold">Image fit</div>
      <Select
        aria-label="Image fit"
        value={imageFit}
        setValue={(value) =>
          setSelectedMusicCollageProperty("imageFit", value as ImageFit)
        }
        options={[
          {
            label: "Fit inside",
            value: "contain",
          },
          {
            label: "Natural",
            value: "cover",
          },
          {
            label: "Stretch to fill",
            value: "fill",
          },
        ]}
      />
    </div>
  );
}

function MusicCollageOptions() {
  const chart = useSelectedChart();
  const isCustom =
    isMusicCollageChart(chart) &&
    chart.options.customLayouts?.some(
      (layout) => layout.id === chart.options.layout,
    );
  return (
    <>
      <CollageLayoutOptions key={chart?.id} />
      {!isCustom && (
        <>
          <RowsOption />
          <ColumnsOption />
        </>
      )}
      <GapOption />
      <PaddingOption />
      <ChartTitleOption />
      <AlbumTitleOptions />
      <ImageRenderingOptions />
      <BackgroundOption />
      <FontOption />
      <ForegroundColorOption />
    </>
  );
}

export default MusicCollageOptions;
