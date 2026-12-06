import classNames from "../utils/classNames";
import { ReactNode, useState } from "react";
import { CoverArtSearchTab } from "./CoverArtSearchTab";
import { CoverArtLinkTab } from "./CoverArtLinkTab";
import { CoverArtUploadTab } from "./CoverArtUploadTab";
import {
  type CoverArtTab,
  setCoverArtTab,
  useCoverArtTab,
} from "../stores/coverArt";

const TabButton = (props: {
  children: ReactNode;
  selected: boolean;
  onClick: () => void;
}) => (
  <button
    className={classNames(
      "relative h-9 flex-1 border-b border-l border-l-slate-200 px-2 text-xs transition-colors first:border-l-0 focus-visible:z-10 focus-visible:-outline-offset-2 dark:border-l-slate-600/60",
      props.selected
        ? "border-b-white bg-white text-slate-800 dark:border-b-gray-800 dark:bg-gray-800 dark:text-slate-100"
        : "border-b-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-800 dark:border-b-slate-600/60 dark:bg-slate-700/50 dark:text-slate-300 dark:hover:bg-slate-700/80 dark:hover:text-slate-100",
    )}
    aria-pressed={props.selected}
    onClick={props.onClick}
  >
    {props.children}
  </button>
);

export type CoverPickerProps = {
  onPick?: (cover: { title: string; image: string }) => void;
};

const AddCoverArt = ({ onPick }: CoverPickerProps) => {
  const sidebarTab = useCoverArtTab();
  // Cover picker dialogs keep their own selection, independent of the sidebar.
  const [pickerTab, setPickerTab] = useState<CoverArtTab>("Search");
  const currentTab = onPick ? pickerTab : sidebarTab;
  const setCurrentTab = onPick ? setPickerTab : setCoverArtTab;

  return (
    <div className="flex h-full min-h-0 flex-col bg-white dark:bg-gray-800 dark:text-white">
      <div className="flex shrink-0 border-t border-slate-200 dark:border-slate-600/60">
        <TabButton
          onClick={() => setCurrentTab("Search")}
          selected={currentTab === "Search"}
        >
          Search
        </TabButton>
        <TabButton
          onClick={() => setCurrentTab("Link")}
          selected={currentTab === "Link"}
        >
          Link
        </TabButton>
        <TabButton
          onClick={() => setCurrentTab("Upload")}
          selected={currentTab === "Upload"}
        >
          Upload
        </TabButton>
      </div>
      <div className="contents" data-cover-art-panel={onPick ? undefined : ""}>
        {currentTab === "Search" ? (
          <CoverArtSearchTab onPick={onPick} />
        ) : currentTab === "Link" ? (
          <CoverArtLinkTab onPick={onPick} />
        ) : (
          <CoverArtUploadTab onPick={onPick} />
        )}
      </div>
    </div>
  );
};

export default AddCoverArt;
