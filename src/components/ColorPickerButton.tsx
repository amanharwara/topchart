import {
  Button,
  ColorPicker,
  ColorSlider,
  ColorSwatch,
  ColorThumb,
  Dialog,
  DialogTrigger,
  Label,
  parseColor,
  Popover,
  SliderOutput,
  SliderTrack,
} from "react-aria-components";
import ColorPickerIcon from "../icons/ColorPickerIcon";
import classNames from "../utils/classNames";
import IconButton from "./IconButton";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  showSwatch?: boolean;
};

const channels = ["hue", "saturation", "lightness"] as const;

function parsePickerColor(value: string) {
  try {
    return parseColor(value.trim()).withChannelValue("alpha", 1);
  } catch {
    // Let the browser resolve named colors and newer CSS color syntax.
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d");
    if (!context) return parseColor("#000000");

    context.fillStyle = value;
    try {
      return parseColor(context.fillStyle).withChannelValue("alpha", 1);
    } catch {
      // Some color spaces are kept in their original form until drawn in sRGB.
      context.fillRect(0, 0, 1, 1);
      const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
      return parseColor(`rgb(${red}, ${green}, ${blue})`);
    }
  }
}

const ColorPickerButton = ({
  label,
  value,
  onChange,
  className,
  showSwatch,
}: Props) => {
  return (
    <DialogTrigger>
      {showSwatch ? (
        <Button
          aria-label={label}
          className={classNames(
            "h-11 w-11 shrink-0 cursor-pointer rounded border border-slate-400 bg-white dark:border-slate-600 dark:bg-transparent p-1 md:h-9 md:w-9",
            className,
          )}
        >
          <span
            className="block h-full w-full rounded-sm"
            style={{ backgroundColor: value }}
          />
        </Button>
      ) : (
        <IconButton
          className={classNames(
            "min-h-11 min-w-11 justify-center md:min-h-0 md:min-w-0",
            className,
          )}
          icon={ColorPickerIcon}
          label={label}
        />
      )}
      <Popover
        placement="bottom end"
        className="z-50 w-[calc(100vw-2rem)] max-w-md overflow-auto rounded border border-slate-200 bg-white dark:border-slate-600 shadow-lg md:w-64 dark:bg-gray-800 dark:text-white"
      >
        <Dialog
          aria-label={label}
          className="flex flex-col gap-3 p-5 md:gap-2.5 md:p-4"
        >
          {() => (
            <ColorPicker
              defaultValue={parsePickerColor(value)}
              onChange={(color) => onChange(color.toString("hsl"))}
            >
              <ColorSwatch className="h-12 rounded border border-slate-500 md:h-9" />
              {channels.map((channel) => (
                <ColorSlider key={channel} colorSpace="hsl" channel={channel}>
                  <div className="flex justify-between gap-2 md:mb-1 md:text-sm">
                    <Label className="font-semibold" />
                    <SliderOutput className="tabular-nums" />
                  </div>
                  <SliderTrack
                    className="relative flex h-11 items-center md:h-4"
                    style={({ defaultStyle }) => ({
                      background: undefined,
                      "--slider-gradient": defaultStyle.background,
                    })}
                  >
                    <div className="pointer-events-none h-4 w-full rounded-full border border-slate-500 bg-[image:var(--slider-gradient)]" />
                    <ColorThumb className="top-1/2 h-7 w-7 rounded-full border-2 border-white shadow-[0_0_0_1px_#334155] data-[focus-visible]:ring-2 data-[focus-visible]:ring-blue-500 data-[focus-visible]:ring-offset-1 md:h-5 md:w-5" />
                  </SliderTrack>
                </ColorSlider>
              ))}
            </ColorPicker>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
};

export default ColorPickerButton;
