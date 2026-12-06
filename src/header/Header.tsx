import BugsIcon from "../icons/BugsIcon";
import DownloadIcon from "../icons/DownloadIcon";
import HamburgerMenuIcon from "../icons/HamburgerMenuIcon";
import SettingsIcon from "../icons/SettingsIcon";
import SponsorIcon from "../icons/SponsorIcon";
import Button from "../components/Button";
import IconButton from "../components/IconButton";
import { getSelectedChart, useSetIsDownloading } from "../stores/charts";
import { flushSync } from "react-dom";
import { toastQueue } from "../components/Toast";
import { toPng } from "html-to-image";
import { getChartFontCSS } from "./chartFontCSS";
import { useSetSettingsModalOpen } from "../stores/settings";
import { Tooltip } from "../components/Tooltip";
import GithubIcon from "../icons/GithubIcon";
import KofiIcon from "../icons/KofiIcon";
import { ImportExportMenu } from "./ImportExportMenu";
import { MenuTrigger } from "react-aria-components";
import { Menu, MenuItem } from "../components/Menu";
import CommandPalette from "../commands/CommandPalette";
import CurrentChartSelect from "./CurrentChartSelect";
import { useCommandGroups } from "../commands/useCommandGroups";

function reportIssue() {
  window.open("https://github.com/amanharwara/topchart/issues", "_blank");
}

function SponsorMenu() {
  return (
    <MenuTrigger>
      <Tooltip content="Donate or sponsor">
        <IconButton
          icon={SponsorIcon}
          label="Donate or sponsor"
          className="hidden md:flex"
        />
      </Tooltip>
      <Menu>
        <MenuItem
          onAction={() => {
            window.open("https://github.com/sponsors/amanharwara", "_blank");
          }}
        >
          <GithubIcon className="w-5 h-5" />
          Sponsor on GitHub
        </MenuItem>
        <MenuItem
          onAction={() => {
            window.open("https://ko-fi.com/amanharwara", "_blank");
          }}
        >
          <KofiIcon className="w-5 h-5" />
          Donate on Ko-Fi
        </MenuItem>
      </Menu>
    </MenuTrigger>
  );
}

const MobileHamburgerMenu = () => {
  const setSettingsModalOpen = useSetSettingsModalOpen();

  return (
    <MenuTrigger>
      <Tooltip content="App settings">
        <IconButton
          icon={HamburgerMenuIcon}
          label="App settings"
          className="md:hidden"
        />
      </Tooltip>
      <Menu>
        <MenuItem
          onAction={() => {
            window.open("https://ko-fi.com/amanharwara", "_blank");
          }}
        >
          <SponsorIcon className="w-5 h-5" />
          Donate or Sponsor
        </MenuItem>
        <MenuItem onAction={reportIssue}>
          <BugsIcon className="w-5 h-5" />
          Report an issue
        </MenuItem>
        <MenuItem
          onAction={() => {
            setSettingsModalOpen(true);
          }}
        >
          <SettingsIcon className="w-5 h-5" />
          App settings
        </MenuItem>
      </Menu>
    </MenuTrigger>
  );
};

const Header = () => {
  const commandGroups = useCommandGroups();
  const setIsDownloading = useSetIsDownloading();
  const setSettingsModalOpen = useSetSettingsModalOpen();

  const downloadChart = async () => {
    const selectedChart = getSelectedChart();
    if (!selectedChart) throw new Error("No chart selected");

    const chartElement = document.querySelector<HTMLElement>(
      "[data-chart-preview]",
    );
    if (!chartElement) return;

    flushSync(() => setIsDownloading(true));
    try {
      const link = document.createElement("a");
      link.href = await toPng(chartElement, {
        fontEmbedCSS: await getChartFontCSS(chartElement),
        pixelRatio: 2 * window.devicePixelRatio,
      });
      link.download = `${selectedChart.title}.png`;
      link.click();
    } catch (error) {
      console.error(error);
      toastQueue.add({ type: "error", title: "Could not download chart" });
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1fr)] bg-white border-b border-slate-200 dark:border-0 dark:bg-slate-800 py-2 px-4">
      <div className="text-base font-semibold leading-none dark:text-white">
        Topchart
      </div>
      <div className="order-last flex w-full min-w-0 justify-center lg:order-none">
        <CurrentChartSelect />
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <CommandPalette groups={commandGroups} />
        <Button variant="primary" icon={DownloadIcon} onClick={downloadChart}>
          Download
        </Button>
        <ImportExportMenu />
        <MobileHamburgerMenu />
        <SponsorMenu />
        <Tooltip content="Report an issue">
          <IconButton
            icon={BugsIcon}
            label="Report an issue"
            className="hidden md:flex"
            onClick={reportIssue}
          />
        </Tooltip>
        <Tooltip content="App settings">
          <IconButton
            icon={SettingsIcon}
            label="App settings"
            className={"hidden md:flex"}
            onClick={() => setSettingsModalOpen(true)}
          />
        </Tooltip>
      </div>
    </header>
  );
};

export default Header;
