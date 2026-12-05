import classNames from "../utils/classNames";
import { ReactNode, useState } from "react";
import { CoverArtSearchTab } from "./CoverArtSearchTab";
import { CoverArtLinkTab } from "./CoverArtLinkTab";
import { CoverArtUploadTab } from "./CoverArtUploadTab";

type Tab = "Search" | "Link" | "Upload";

const TabButton = (props: {
  children: ReactNode;
  selected: boolean;
  onClick: () => void;
}) => (
  <button
    className={classNames(
      "flex-grow py-2.5 text-sm uppercase transition-colors hover:bg-blue-50 dark:hover:bg-slate-500",
      props.selected && "bg-blue-50 text-blue-700 font-semibold dark:bg-slate-600 dark:text-white",
    )}
    onClick={props.onClick}
  >
    {props.children}
  </button>
);

export type CoverPickerProps = {
  onPick?: (cover: { title: string; image: string }) => void;
};

const AddCoverArt = ({ onPick }: CoverPickerProps) => {
  const [currentTab, setCurrentTab] = useState<Tab>("Search");

  return (
    <div className="flex h-full min-h-0 flex-col dark:text-white">
      <div className="flex border-b divide-x divide-slate-200 border-slate-200 dark:divide-slate-600 dark:border-slate-600">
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
      {currentTab === "Search" ? (
        <CoverArtSearchTab onPick={onPick} />
      ) : currentTab === "Link" ? (
        <CoverArtLinkTab onPick={onPick} />
      ) : (
        <CoverArtUploadTab onPick={onPick} />
      )}
    </div>
  );
};

export default AddCoverArt;
