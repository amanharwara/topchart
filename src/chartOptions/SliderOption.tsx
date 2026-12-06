import {
  Label,
  Slider,
  SliderOutput,
  SliderThumb,
  SliderTrack,
} from "react-aria-components";

export function SliderOption({
  label,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
}) {
  return (
    <Slider
      className="flex flex-col gap-2.5"
      minValue={min}
      maxValue={max}
      value={value}
      onChange={onChange}
    >
      <div className="flex justify-between items-center">
        <Label className="text-lg font-semibold">{label}</Label>
        <SliderOutput className="min-w-8 rounded border border-slate-300/70 bg-slate-50 px-2 py-0.5 text-center text-sm tabular-nums text-slate-700 dark:border-slate-400/25 dark:bg-slate-400/10 dark:text-slate-100" />
      </div>
      <SliderTrack className="ui-slider-track relative flex h-11 items-center md:h-7">
        {({ state }) => (
          <>
            <div className="ui-slider-rail pointer-events-none absolute h-2 w-full" />
            <div
              className="pointer-events-none absolute h-2 rounded-sm border border-blue-700 bg-gradient-to-b from-blue-600 to-blue-700 dark:border-blue-400/30 dark:from-blue-500/25 dark:to-blue-500/15"
              style={{
                width: state.getThumbPercent(0) * 100 + "%",
              }}
            />
            <SliderThumb className="ui-slider-thumb top-1/2 flex h-7 w-6 items-center justify-center md:h-6 md:w-5">
              <span
                aria-hidden="true"
                className="pointer-events-none h-2.5 w-1.5 border-x border-current opacity-50"
              />
            </SliderThumb>
          </>
        )}
      </SliderTrack>
    </Slider>
  );
}
