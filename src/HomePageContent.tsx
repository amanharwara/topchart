import {
  useSensors,
  useSensor,
  MouseSensor,
  TouchSensor,
  KeyboardCoordinateGetter,
  DndContext,
  DragEndEvent,
  Over,
  CollisionDetection,
  pointerWithin,
} from "@dnd-kit/core";
import ChartDragOverlay from "./drag/ChartDragOverlay";
import { ChartKeyboardSensor } from "./drag/ChartKeyboardSensor";
import KeyboardShortcutHints from "./drag/KeyboardShortcutHints";
import { chartAnnouncements } from "./drag/announcements";
import { DragMoveContext, useDragMode } from "./drag/dragMode";
import DragModeToggle from "./drag/DragModeToggle";
import {
  KeyboardDestination,
  nextKeyboardDestination,
} from "./drag/keyboardDestination";
import { memo, ReactNode, useCallback, useRef, useState } from "react";
import AddCoverArt from "./addCoverArt/AddCoverArt";
import ChartOptionsSection from "./chartOptions/ChartOptionsSection";
import CollageLayoutCreator from "./chartOptions/CollageLayoutCreator";
import Spinner from "./components/Spinner";
import { ToastRegion } from "./components/Toast";
import Header from "./header/Header";
import ImageIcon from "./icons/ImageIcon";
import SettingsIcon from "./icons/SettingsIcon";
import MusicCollage from "./musicCollage/MusicCollage";
import TierList from "./tierList/TierList";
import SettingsModal from "./settings/SettingsModal";
import {
  addTierCover,
  moveTierCover,
  swapTierCovers,
  swapMusicCollageItems,
  getSelectedChart,
  useSelectedChart,
  isMusicCollageChart,
  useIsDownloading,
  useMoveMusicCollageItem,
  useSetMusicCollageItem,
} from "./stores/charts";
import { storeImageToDB } from "./stores/imageDB";
import classNames from "./utils/classNames";
import { mergeRefs } from "./utils/mergeRefs";
import { useMediaQuery } from "./utils/useMediaQuery";

const ResponsiveContainer = ({
  children,
}: {
  children: (mobileTab: "chart" | "options" | null) => ReactNode;
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const [activeTab, setActiveTab] = useState<"chart" | "options">("chart");

  const isMobileScreen = useMediaQuery("(width < 768px)");

  const fixContainerScroll = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      if (!isMobileScreen) {
        node.style.transform = "";
        return;
      }

      node.style.transform = `translateX(${
        activeTab === "chart" ? "100%" : 0
      })`;
    },
    [activeTab, isMobileScreen],
  );

  return (
    <>
      <div
        ref={mergeRefs([containerRef, fixContainerScroll])}
        className={classNames(
          "w-full [&>*]:w-screen [&>*]:md:w-auto min-h-0 flex-grow flex flex-row-reverse overflow-x-visible md:grid md:grid-cols-[1fr_2.5fr_1fr]",
          "motion-safe:duration-[100ms] motion-safe:transition-transform motion-safe:ease-in-out motion-safe:will-change-transform",
          "translate-x-full md:translate-x-0",
        )}
      >
        {children(isMobileScreen ? activeTab : null)}
      </div>
      <section
        className="md:hidden flex w-full gap-2 border-t dark:border-slate-800 dark:bg-slate-800 dark:text-white bg-white p-2 text-slate-600 border-slate-200"
        aria-label="Navigation"
      >
        <button
          id="chart"
          onClick={() => {
            setActiveTab("chart");
          }}
          className={classNames(
            "ui-button flex flex-col gap-1 items-center p-2 flex-1 text-xs",
            activeTab === "chart" && "ui-button-primary",
          )}
        >
          <ImageIcon className="h-6 w-6" />
          Chart
        </button>
        <button
          id="options"
          onClick={() => {
            setActiveTab("options");
          }}
          className={classNames(
            "ui-button flex flex-col gap-1 items-center p-2 flex-1 text-xs",
            activeTab === "options" && "ui-button-primary",
          )}
        >
          <SettingsIcon className="w-6 h-6" />
          Options
        </button>
      </section>
    </>
  );
};

const tierCollisionDetection: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  // A cover is nested inside its row. Prefer the cover for precise insertion.
  const coverHits = hits.filter(
    (hit) => hit.data?.droppableContainer.data.current?.itemId,
  );
  return coverHits.length ? coverHits : hits;
};

const HomePageContent = () => {
  const chart = useSelectedChart();
  const setMusicCollageItem = useSetMusicCollageItem();
  const isDownloading = useIsDownloading();
  const showDragModeToggle = useMediaQuery(
    "(any-pointer: coarse), (width < 768px)",
  );
  const {
    moveMode,
    preferredMoveMode,
    setMoveMode,
    getMoveMode,
    start: startDragMode,
    reset: resetDragMode,
  } = useDragMode(chart?.type);

  const keyboardTarget = useRef<
    (KeyboardDestination & Pick<Over, "data">) | null
  >(null);
  const resetKeyboardTarget = () => {
    keyboardTarget.current = null;
  };

  const keyboardCoordinates: KeyboardCoordinateGetter = (
    event,
    { active, context },
  ) => {
    if (
      !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.code)
    )
      return;
    event.preventDefault();
    const target = nextKeyboardDestination(
      getSelectedChart(),
      String(active),
      keyboardTarget.current,
      event.code,
    );
    if (!target || target === keyboardTarget.current) return;
    const container = context.droppableContainers.get(target.id);
    const node = container?.node.current;
    const rect = context.droppableRects.get(target.id);
    if (!node || !rect) return;
    keyboardTarget.current = { ...target, data: container.data };

    const endSlot = node.querySelector<HTMLElement>("[data-tier-end]");
    (endSlot ?? node).scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: "instant",
    });
    const { left, top } = endSlot?.getBoundingClientRect() ?? rect;
    return { x: left, y: top };
  };

  const detectCollision: CollisionDetection = (args) => {
    if (args.pointerCoordinates) {
      // The pointer selects the slot, independently of the floating preview's size.
      return chart?.type === "tier-list"
        ? tierCollisionDetection(args)
        : pointerWithin(args);
    }
    // A keyboard destination is explicit. Geometry is only used to draw the drag.
    const id = keyboardTarget.current?.id ?? args.active.id;
    return args.droppableRects.has(id) ? [{ id }] : [];
  };

  const dndSensors = useSensors(
    useSensor(MouseSensor),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 250,
        tolerance: 5,
      },
    }),
    useSensor(ChartKeyboardSensor, {
      coordinateGetter: keyboardCoordinates,
    }),
  );

  const moveMusicCollageItem = useMoveMusicCollageItem();

  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      const { active } = event;
      // A drop can arrive before dnd-kit publishes the last arrow's collision.
      const over =
        event.activatorEvent instanceof KeyboardEvent
          ? keyboardTarget.current
          : event.over;
      keyboardTarget.current = null;
      const shouldMove = getMoveMode();
      resetDragMode();

      const selectedChart = getSelectedChart();

      if (!active.id || !over?.id) return;
      if (active.id === over.id) return;
      const tierId = over.data.current?.tierId;
      const overItemId = over.data.current?.itemId;
      if (active.data.current?.kind === "cover-result") {
        const data = active.data.current;
        if (!data?.image?.id || !data.title) return;
        if (data.image.content) {
          await storeImageToDB({
            id: data.image.id,
            content: data.image.content,
          });
        }
        const cover = { title: data.title, image: data.image.id };
        if (selectedChart.type === "tier-list" && tierId) {
          addTierCover(selectedChart.id, tierId, cover, overItemId);
        } else if (
          isMusicCollageChart(selectedChart) &&
          getSelectedChart().id === selectedChart.id
        ) {
          const overIndex = selectedChart.options.items.findIndex(
            (item) => item.id === over.id,
          );
          if (overIndex >= 0) setMusicCollageItem(overIndex, cover);
        }
        return;
      }
      if (
        selectedChart.type === "tier-list" &&
        tierId &&
        active.data.current?.itemId
      ) {
        if (!shouldMove && overItemId) {
          swapTierCovers(
            selectedChart.id,
            active.data.current.itemId,
            overItemId,
          );
        } else
          moveTierCover(
            selectedChart.id,
            active.data.current.itemId,
            tierId,
            overItemId,
          );
        return;
      }
      if (!isMusicCollageChart(selectedChart)) return;
      const items = selectedChart.options.items;
      const activeIndex = items.findIndex((item) => item.id === active.id);
      const overIndex = items.findIndex((item) => item.id === over.id);
      if (activeIndex < 0 || overIndex < 0) return;
      if (shouldMove) moveMusicCollageItem(activeIndex, overIndex);
      else swapMusicCollageItems(activeIndex, overIndex);
    },
    [moveMusicCollageItem, setMusicCollageItem, getMoveMode, resetDragMode],
  );

  return (
    <>
      <Header />
      <DragMoveContext.Provider value={moveMode}>
        <DndContext
          sensors={dndSensors}
          onDragEnd={handleDragEnd}
          onDragStart={(event) => {
            resetKeyboardTarget();
            startDragMode(event);
          }}
          onDragCancel={() => {
            resetKeyboardTarget();
            resetDragMode();
          }}
          collisionDetection={detectCollision}
          accessibility={{
            announcements: chartAnnouncements(moveMode),
            screenReaderInstructions: {
              draggable: `${
                chart?.type === "musicCollage"
                  ? "Use the arrow keys to focus a chart cell. "
                  : ""
              }Press Space or Enter to pick up a cover. ${
                chart?.type === "tier-list"
                  ? "Use Left and Right for positions, and Up and Down for tiers."
                  : "Use the arrow keys to choose a chart cell."
              } ${
                preferredMoveMode
                  ? "Drop to move. Hold Shift to swap with another cover."
                  : "Drop on another cover to swap. Hold Shift to move instead."
              } Press Space, Enter, or Tab to drop, or Escape to cancel.`,
            },
          }}
        >
          <ResponsiveContainer>
            {(mobileTab) => (
              <>
                <ChartOptionsSection inert={mobileTab === "chart"} />
                <main
                  inert={mobileTab === "options"}
                  className="relative flex h-full min-h-0 w-screen flex-shrink-0 flex-col overflow-hidden p-4 md:w-auto"
                >
                  {isDownloading && (
                    <div className="flex items-center justify-center gap-4 w-full h-full absolute top-0 left-0 z-50 bg-slate-100/95 dark:bg-slate-800/95 dark:text-white font-bold text-lg">
                      <Spinner className="w-10 h-10" width={2} />
                      Preparing download...
                    </div>
                  )}
                  <div className="relative min-h-0 flex-1">
                    {showDragModeToggle && (
                      <DragModeToggle
                        moveMode={moveMode}
                        onChange={setMoveMode}
                      />
                    )}
                    <div className="h-full overflow-auto">
                      {chart?.type === "tier-list" ? (
                        <TierList key={chart.id} chart={chart} />
                      ) : (
                        <MusicCollage />
                      )}
                    </div>
                  </div>
                  <KeyboardShortcutHints
                    canNavigateCells={chart?.type === "musicCollage"}
                    preferredMoveMode={preferredMoveMode}
                  />
                </main>
                <section className="hidden md:flex min-h-0 flex-col border-l border-slate-200 dark:border-0 dark:bg-gray-800 bg-white">
                  <AddCoverArt />
                </section>
              </>
            )}
          </ResponsiveContainer>
          <ChartDragOverlay />
        </DndContext>
      </DragMoveContext.Provider>
      <CollageLayoutCreator />
      <SettingsModal />
      <ToastRegion />
    </>
  );
};

export default memo(HomePageContent);
