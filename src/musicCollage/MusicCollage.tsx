/* eslint-disable @next/next/no-img-element */

import classNames from "../utils/classNames";
import IconButton from "../components/IconButton";
import TrashIcon from "../icons/TrashIcon";
import EditIcon from "../icons/EditIcon";
import { useContext, useLayoutEffect, useRef, useState } from "react";
import {
  DragMoveContext,
  stationarySortingStrategy,
  swappedIndex,
} from "../drag/dragMode";
import SwapDropIndicator from "../drag/SwapDropIndicator";
import EditTitleModal from "./EditTitleModal";
import { getImageFromDB } from "../stores/imageDB";
import {
  getMusicCollageBackgroundImageSource,
  isMusicCollageChart,
  MusicCollageItem,
  useIsDownloading,
  useSelectedChart,
  useSelectedMusicCollageAddingCoverTo,
  useSelectedMusicCollageEditingTitleFor,
  useSetMusicCollageItem,
} from "../stores/charts";
import AddIcon from "../icons/AddIcon";
import AddCoverArtModal from "../addCoverArt/AddCoverArtModal";
import {
  rectSortingStrategy,
  SortableContext,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS as CSSUtils } from "@dnd-kit/utilities";
import { skipToken, useQuery } from "@tanstack/react-query";
import { useDndContext } from "@dnd-kit/core";
import {
  adjacentSlot,
  collageSpacing,
  getCollageLayout,
  type CollageSlot,
} from "./layouts";

const CollageItem = ({
  item,
  index,
  showTitle,
  shouldPositionTitleBelowCover,
  slot,
}: {
  item: MusicCollageItem;
  index: number;
  showTitle: boolean;
  shouldPositionTitleBelowCover: boolean;
  slot: CollageSlot;
}) => {
  const [, setEditingTitleFor] = useSelectedMusicCollageEditingTitleFor();
  const [, setAddingCoverTo] = useSelectedMusicCollageAddingCoverTo();
  const [imageContent, setImageContent] = useState("");
  const [isFocusWithinItem, setIsFocusWithinItem] = useState(false);
  const chart = useSelectedChart();
  const setMusicCollageItem = useSetMusicCollageItem();
  const isDownloading = useIsDownloading();
  const moveMode = useContext(DragMoveContext);
  const itemRef = useRef<HTMLDivElement>(null);

  const position = `row ${slot.row + 1}, column ${slot.column + 1}`;

  const {
    active,
    isDragging,
    isOver,
    isSorting,
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({
    id: item.id,
    getNewIndex: moveMode ? undefined : swappedIndex,
    data: {
      title: item.title,
      position,
      preview: {
        src: imageContent,
        backgroundColor: "white",
        objectFit:
          chart?.type === "musicCollage" ? chart.options.imageFit : undefined,
      },
    },
  });
  const dragStyle = {
    transform: moveMode ? CSSUtils.Transform.toString(transform) : undefined,
    transition: moveMode ? transition : undefined,
  };
  const isSwapTarget =
    !moveMode &&
    isOver &&
    !isDragging &&
    !!active &&
    active.data.current?.kind !== "cover-result";

  useLayoutEffect(() => {
    const getImage = async () => {
      if (!item.image) {
        setImageContent("");
        return;
      }
      const imageFromDB = await getImageFromDB(item.image);
      if (imageFromDB) setImageContent(imageFromDB);
    };
    getImage();
  }, [item.image]);

  if (!isMusicCollageChart(chart)) return null;

  const { allowEditingTitles, imageFit } = chart.options;

  const editTitleForCurrentItem = () => {
    setEditingTitleFor(index);
  };

  const shouldHideButtons = isDownloading || isDragging || isOver || isSorting;

  return (
    <div
      className="group relative flex flex-col gap-1 z-0"
      style={{
        gridRow: `${slot.row + 1} / span ${slot.rowSpan}`,
        gridColumn: `${slot.column + 1} / span ${slot.columnSpan}`,
        minWidth: 0,
      }}
      onFocus={(event) => {
        event.stopPropagation();
        setIsFocusWithinItem(true);
      }}
      onBlur={(event) => {
        event.stopPropagation();
        if (!itemRef.current?.contains(event.relatedTarget)) {
          setIsFocusWithinItem(false);
        }
      }}
      ref={itemRef}
    >
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[1]">
        {!item.image && !shouldHideButtons && (
          <IconButton
            icon={AddIcon}
            label="Add cover art"
            className="bg-white dark:bg-slate-700 opacity-0 transition-opacity duration-150 focus:opacity-100 group-focus:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100"
            onClick={() => {
              setAddingCoverTo(index);
            }}
            excludeFromTabOrder={!isFocusWithinItem}
          />
        )}
      </div>
      <div
        className={classNames(
          "relative w-full shrink-0 select-none bg-white",
          isOver && !isDragging && !isSwapTarget && "ring-2 ring-blue-700",
          isDragging && "opacity-40",
        )}
        ref={setNodeRef}
        style={{
          ...dragStyle,
          height:
            160 * slot.rowSpan +
            collageSpacing[chart.options.gap] * (slot.rowSpan - 1),
        }}
        {...attributes}
        {...listeners}
        data-collage-cell={index}
        data-drag-source={isDragging || undefined}
        aria-label={`${item.title || "Empty cell"}, ${position}`}
      >
        {isSwapTarget && <SwapDropIndicator />}
        {imageContent && (
          <>
            <div className="absolute top-0 left-0 h-full w-full z-[1]" />
            <img
              src={imageContent}
              draggable={false}
              className="h-full w-full select-none"
              style={{
                objectFit: imageFit ?? "cover",
              }}
            />
          </>
        )}
      </div>
      <div className="absolute right-3 top-3 flex items-center gap-2 z-[1]">
        {item.image && !shouldHideButtons && isFocusWithinItem && (
          <>
            {allowEditingTitles && (
              <IconButton
                icon={EditIcon}
                label="Edit title"
                className="bg-white dark:bg-slate-700 opacity-0 transition-opacity duration-150 focus:opacity-100 group-focus:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100"
                onClick={editTitleForCurrentItem}
                excludeFromTabOrder={!isFocusWithinItem}
              />
            )}
            <IconButton
              icon={TrashIcon}
              label="Delete item"
              className="bg-white dark:bg-slate-700 opacity-0 transition-opacity duration-150 focus:opacity-100 group-focus:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100"
              onClick={() => {
                setMusicCollageItem(index, {
                  title: "",
                  image: "",
                });
              }}
              excludeFromTabOrder={!isFocusWithinItem}
            />
          </>
        )}
      </div>
      {showTitle && shouldPositionTitleBelowCover && item.title && (
        <div className={classNames("break-words", isDragging && "opacity-40")}>
          {item.title}
        </div>
      )}
    </div>
  );
};

const MusicCollage = () => {
  const { active } = useDndContext();
  const moveMode = useContext(DragMoveContext);
  const selectedChart = useSelectedChart();
  const collage = isMusicCollageChart(selectedChart)
    ? selectedChart.options
    : undefined;
  const imageSource = collage && getMusicCollageBackgroundImageSource(collage);
  const backgroundImageId =
    collage?.backgroundType === "image" && imageSource === "upload"
      ? collage.backgroundImageId
      : undefined;
  const backgroundUrl =
    collage?.backgroundType === "image" && imageSource === "url"
      ? collage.backgroundImage.trim()
      : undefined;
  const { data: loadedBackground } = useQuery({
    queryKey: ["collage-background", backgroundImageId, backgroundUrl],
    queryFn:
      backgroundImageId || backgroundUrl
        ? async () => {
            const src = backgroundImageId
              ? await getImageFromDB(backgroundImageId)
              : backgroundUrl;
            if (!src) return null;

            const image = new Image();
            image.src = src;
            try {
              await image.decode();
              return image.src;
            } catch {
              return null;
            }
          }
        : skipToken,
    networkMode: "always",
  });

  if (!selectedChart || !collage) return null;

  const gap = () => {
    switch (collage.gap) {
      case "small":
        return "gap-2";
      case "medium":
        return "gap-4";
      case "large":
        return "gap-6";
    }
  };

  const padding = () => {
    switch (collage.padding) {
      case "small":
        return "p-2 gap-2";
      case "medium":
        return "p-4 gap-4";
      case "large":
        return "p-6 gap-6";
    }
  };

  const font = `font-${collage.fontStyle}`;

  const currentBackground = {
    color: collage.backgroundColor,
    image: loadedBackground
      ? `url(${JSON.stringify(loadedBackground)})`
      : "#000000",
    transparent: undefined,
  }[collage.backgroundType];

  const { rows, columns, slots } = getCollageLayout(collage);

  const hasAnyTitle = collage.items.some(
    (item: MusicCollageItem) => !!item.title,
  );

  const shouldPositionTitlesBelowCover = collage.positionTitlesBelowCover;

  const visibleItems = collage.items.slice(0, slots.length);
  const visibleSlots = slots.slice(0, visibleItems.length);

  const showTitlesColumn =
    collage.showTitles && hasAnyTitle && !shouldPositionTitlesBelowCover;

  return (
    <SortableContext
      items={visibleItems}
      strategy={moveMode ? rectSortingStrategy : stationarySortingStrategy}
    >
      <div
        id="music-collage"
        data-chart-preview
        className={classNames(
          "flex flex-col w-max select-none",
          padding(),
          font,
        )}
        style={{
          background: currentBackground,
          color: collage.foregroundColor,
          ...(collage.fontStyle === "custom" && {
            fontFamily: collage.fontFamily,
          }),
        }}
      >
        {collage.showChartTitle && <div>{selectedChart.title}</div>}
        <div className={classNames("flex", padding(), "p-0")}>
          <div
            className={classNames("grid items-start", gap())}
            onKeyDown={(event) => {
              if (
                active ||
                event.altKey ||
                event.ctrlKey ||
                event.metaKey ||
                event.shiftKey ||
                !(event.target instanceof HTMLElement) ||
                !event.target.matches("[data-collage-cell]")
              )
                return;

              const index = Number(event.target.dataset.collageCell);
              if (
                !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(
                  event.key,
                )
              )
                return;
              const destination = adjacentSlot(visibleSlots, index, event.key);

              event.preventDefault();
              const cell = event.currentTarget.querySelector<HTMLElement>(
                `[data-collage-cell="${destination}"]`,
              );
              cell?.focus({ preventScroll: true });
              cell?.scrollIntoView({
                block: "nearest",
                inline: "nearest",
                behavior: "instant",
              });
            }}
            style={{
              gridTemplateColumns: `repeat(${columns}, 160px)`,
              gridTemplateRows: `repeat(${rows}, minmax(160px, auto))`,
            }}
          >
            {visibleItems.map((item, index) => (
              <CollageItem
                item={item}
                key={item.id}
                index={index}
                slot={slots[index]!}
                showTitle={collage.showTitles}
                shouldPositionTitleBelowCover={shouldPositionTitlesBelowCover}
              />
            ))}
          </div>
          {showTitlesColumn ? (
            <div
              className="flex flex-col"
              style={{
                gap: collage.groupTitles ? collageSpacing[collage.gap] : 4,
              }}
            >
              {Array(rows)
                .fill(0)
                .map((_, row) => {
                  return (
                    <div
                      key={row}
                      className={classNames(
                        "min-h-40",
                        !collage.groupTitles && "contents",
                      )}
                    >
                      {visibleItems.map((item, index) => {
                        if (slots[index]?.row !== row) return null;

                        if (!item.title) return null;

                        return <div key={index}>{item.title}</div>;
                      })}
                    </div>
                  );
                })}
            </div>
          ) : null}
        </div>
        <EditTitleModal />
        <AddCoverArtModal />
      </div>
    </SortableContext>
  );
};

export default MusicCollage;
