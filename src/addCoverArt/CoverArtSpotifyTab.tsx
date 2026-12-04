/* eslint-disable @next/next/no-img-element */
import type { CoverPickerProps } from "./AddCoverArt";
import { useEffect, useState } from "react";
import { RadioButtonGroup } from "../components/RadioButtonGroup";
import { Select } from "../components/Select";
import Spinner from "../components/Spinner";
import {
  SpotifyArtist,
  SpotifyTimeRange,
  SpotifyTopType,
  SpotifyTrack,
  useSpotifyTopItems,
} from "../stores/spotify";
import ErrorIcon from "../icons/ErrorIcon";
import IconButton from "../components/IconButton";
import RefreshIcon from "../icons/RefreshIcon";
import Button from "../components/Button";
import DragIcon from "../icons/DragIcon";
import classNames from "../utils/classNames";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { blobToDataURL } from "./blobToDataURL";
import { storeImageToDB, type Image } from "../stores/imageDB";
import {
  useSetMusicCollageItem,
  useSelectedMusicCollageAddingCoverTo,
  useSelectedChart,
} from "../stores/charts";
import { useResultDrag } from "./useResultDrag";

const TopTypeOptions = [
  {
    label: "Top Artists",
    value: "artists" as SpotifyTopType,
  },
  {
    label: "Top Tracks",
    value: "tracks" as SpotifyTopType,
  },
];

const TimeRangeOptions = [
  {
    label: "Last 4 Weeks",
    value: "short_term" as SpotifyTimeRange,
  },
  {
    label: "Last 6 Months",
    value: "medium_term" as SpotifyTimeRange,
  },
  {
    label: "All Time",
    value: "long_term" as SpotifyTimeRange,
  },
];

function getResultImageLink(item: SpotifyArtist | SpotifyTrack) {
  if (item.type === "artist") {
    return item.images[0]?.url;
  } else {
    return item.album.images[0]?.url;
  }
}

function getResultArtist(item: SpotifyArtist | SpotifyTrack) {
  if (item.type === "artist") {
    return item.name;
  } else {
    return item.artists.map((artist) => artist.name).join(", ");
  }
}

function getResultTitle(item: SpotifyArtist | SpotifyTrack) {
  if (item.type === "artist") {
    return item.name;
  } else {
    return `${item.name} - ${getResultArtist(item)}`;
  }
}

function Result({
  item,
  onPick,
}: {
  item: SpotifyArtist | SpotifyTrack;
} & CoverPickerProps) {
  const imageLink = getResultImageLink(item);
  const artist = getResultArtist(item);

  const {
    isLoading,
    data: image,
    error,
  } = useQuery({
    queryKey: [item.id],
    queryFn: async () => {
      if (!imageLink) throw new Error("No image link");

      const response = await fetch(imageLink);
      const imageBlob = await response.blob();
      const content = await blobToDataURL(imageBlob);

      const imageToStore: Image = {
        id: imageLink,
        content,
      };

      return imageToStore;
    },
    retry: 1,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (error) {
      console.error(error);
    }
  }, [error]);

  const title = getResultTitle(item);
  const dragAttributes = useResultDrag({
    isDraggable: !onPick && !!image,
    title,
    image: { id: image?.id, content: image?.content },
    preview: { src: image?.content, showTitle: true },
  });

  if (error) return null;

  return (
    <div
      className={classNames(
        "flex items-center p-2 gap-4 select-none hover:cursor-grab hover:bg-slate-200 hover:dark:bg-slate-700 rounded",
        onPick && "hover:cursor-pointer",
        isLoading && "justify-center cursor-wait",
      )}
      onClick={async () => {
        if (!onPick || !image) return;
        await storeImageToDB(image);
        onPick({
          title,
          image: image.id,
        });
      }}
      {...dragAttributes}
    >
      {isLoading ? (
        <div className="flex items-center justify-center w-20 h-20">
          <Spinner className="w-10 h-10" width={2} />
        </div>
      ) : (
        <>
          {!onPick && <DragIcon className="w-5 h-5 flex-shrink-0" />}
          <img
            className="w-20 h-20 bg-slate-400"
            src={image?.content}
            draggable={false}
            alt={item.name}
          />
          <div className="flex flex-col">
            <div
              className="text-lg font-semibold line-clamp-2"
              title={item.name}
            >
              {item.name}
            </div>
            {item.type === "track" && (
              <div className="text-xs dark:text-slate-300">{artist}</div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function CoverArtSpotifyTab({ onPick }: CoverPickerProps) {
  const queryClient = useQueryClient();

  const selectedChart = useSelectedChart();

  const setMusicCollageItem = useSetMusicCollageItem();
  const [, setAddingCoverTo] = useSelectedMusicCollageAddingCoverTo();

  const [topType, setTopType] = useState<SpotifyTopType>("artists");
  const [timeRange, setTimeRange] = useState<SpotifyTimeRange>("short_term");

  const { data, isFetching, error, refetch } = useSpotifyTopItems(
    topType,
    timeRange,
    selectedChart?.type === "musicCollage"
      ? selectedChart.options.rows * selectedChart.options.columns
      : 10,
  );

  return (
    <div className="flex flex-col gap-4 p-4 min-h-0 overflow-y-auto">
      <RadioButtonGroup
        aria-label="List type"
        value={topType}
        onChange={setTopType as (v: string) => void}
        items={TopTypeOptions}
      />
      <div className="flex flex-col gap-1">
        <div className="font-semibold">Time Range</div>
        <Select
          aria-label="Time range"
          value={timeRange}
          setValue={setTimeRange as (v: string) => void}
          options={TimeRangeOptions}
        />
      </div>
      {isFetching && !data && (
        <div className="flex items-center justify-center py-2 gap-4">
          <Spinner className="w-5 h-5" />
          Loading...
        </div>
      )}
      {error instanceof Error && (
        <div className="flex items-center gap-2 bg-red-400 text-black rounded p-2.5 px-3.5 text-sm w-full mb-1">
          <ErrorIcon className="w-5 h-5 flex-shrink-0" />
          <div className="mr-2">{error.message}</div>
          <IconButton
            className="bg-red-500 border-transparent text-white hover:bg-red-600 ml-auto"
            icon={RefreshIcon}
            iconClassName="w-3.5 h-3.5"
            label="Retry"
            onClick={() => refetch()}
          />
        </div>
      )}
      {data && (
        <div className="flex flex-col gap-1">
          {data.map((item) => (
            <Result key={item.id} item={item} onPick={onPick} />
          ))}
        </div>
      )}
      {selectedChart?.type === "musicCollage" && (
        <div className="py-2">
          <Button
            className="mx-auto"
            onClick={async () => {
              if (!data || !data.length) return;

              await Promise.all(
                data.map(async (item, index) => {
                  const imageLink = getResultImageLink(item);
                  if (!imageLink) return;

                  const image = await queryClient.fetchQuery({
                    queryKey: [item.id],
                    queryFn: async () => {
                      const response = await fetch(imageLink);
                      const imageBlob = await response.blob();
                      const content = await blobToDataURL(imageBlob);

                      const imageToStore: Image = {
                        id: imageLink,
                        content,
                      };

                      return imageToStore;
                    },
                  });

                  await storeImageToDB(image);

                  const title = getResultTitle(item);

                  setMusicCollageItem(index, {
                    title,
                    image: image.id,
                  });
                }),
              );

              setAddingCoverTo(-1);
            }}
          >
            Add all to chart
          </Button>
        </div>
      )}
    </div>
  );
}
