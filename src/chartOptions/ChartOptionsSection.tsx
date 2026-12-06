import { useSelectedChartType } from "../stores/charts";
import TierListOptions from "./TierListOptions";
import MusicCollageOptions from "./MusicCollageOptions";

const OptionsForCurrentType = () => {
  const chartType = useSelectedChartType();

  switch (chartType) {
    case "musicCollage":
      return <MusicCollageOptions />;
    case "tier-list":
      return <TierListOptions />;
    default:
      return null;
  }
};

const ChartOptionsSection = ({ inert }: { inert?: boolean }) => {
  return (
    <section
      inert={inert}
      className="h-full flex flex-col flex-shrink-0 gap-6 overflow-y-auto border-r border-slate-200 dark:border-0 dark:md:bg-gray-800 dark:bg-slate-700 bg-white py-4 px-5 dark:text-white"
    >
      <OptionsForCurrentType />
    </section>
  );
};

export default ChartOptionsSection;
