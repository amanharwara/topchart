import { tierEndId } from "../drag/keyboardDestination";
import { Fragment, useState } from "react";
import { useDndContext, useDroppable } from "@dnd-kit/core";
import {
  rectSortingStrategy,
  SortableContext,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useQuery } from "@tanstack/react-query";
import { MenuTrigger, parseColor } from "react-aria-components";
import AddCoverArt from "../addCoverArt/AddCoverArt";
import IconButton from "../components/IconButton";
import { Menu, MenuItem } from "../components/Menu";
import { Modal } from "../components/Modal";
import AddIcon from "../icons/AddIcon";
import EditIcon from "../icons/EditIcon";
import {
  addTierCover,
  Chart,
  moveTierCover,
  TierRow,
  updateTiers,
  useIsDownloading,
} from "../stores/charts";
import { getImageFromDB } from "../stores/imageDB";
import classNames from "../utils/classNames";
import { tierDropPreview } from "./tierDropPreview";

type TierChart = Extract<Chart, { type: "tier-list" }>;

function useTierCoverImage(imageId: string | null) {
  return useQuery({
    queryKey: ["tier-cover", imageId],
    queryFn: async () =>
      imageId ? ((await getImageFromDB(imageId)) ?? null) : null,
    enabled: !!imageId,
    networkMode: "always",
  }).data;
}

function TierCoverArt({
  image,
  title,
}: {
  image?: string | null;
  title: string;
}) {
  return image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={image}
      alt={title}
      draggable={false}
      className="h-full w-full object-cover"
    />
  ) : (
    title
  );
}

const coverClassName =
  "grid h-20 w-20 shrink-0 place-items-center overflow-hidden bg-slate-700 text-xs text-white";

function ProjectedCover({ item }: { item: TierRow["items"][number] }) {
  const image = useTierCoverImage(item.image);
  return (
    <div className={coverClassName}>
      <TierCoverArt image={image} title={item.title} />
    </div>
  );
}

function TierCover({
  item,
  index,
  hideOriginal,
  tier,
  chart,
}: {
  item: TierRow["items"][number];
  index: number;
  hideOriginal: boolean;
  tier: TierRow;
  chart: TierChart;
}) {
  const isDownloading = useIsDownloading();
  const image = useTierCoverImage(item.image);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
    isOver,
    setActivatorNodeRef,
  } = useSortable({
    id: item.id,
    data: {
      tierId: tier.id,
      itemId: item.id,
      title: item.title,
      preview: { src: image },
      position: `position ${index + 1} in ${tier.label || "untitled tier"}`,
    },
  });
  const handleId = `tier-cover-${item.id}`;

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={classNames(
        "relative group h-20 w-20 shrink-0",
        hideOriginal ? "opacity-0" : isDragging && "opacity-40",
        isOver &&
          "after:pointer-events-none after:absolute after:inset-0 after:ring-2 after:ring-inset after:ring-blue-500",
      )}
    >
      <button
        type="button"
        id={handleId}
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={item.title || "Cover"}
        className={classNames(coverClassName, "cursor-grab")}
      >
        <TierCoverArt image={image} title={item.title} />
      </button>
      {!isDownloading && !isDragging && (
        <MenuTrigger>
          <IconButton
            icon={EditIcon}
            label={`Options for ${item.title || "cover"}`}
            className="absolute right-1 top-1 bg-slate-800 text-white dark:bg-slate-800 md:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
          />
          <Menu>
            {chart.options.tiers
              .filter((row) => row.id !== tier.id)
              .map((row) => (
                <MenuItem
                  key={row.id}
                  onAction={() => {
                    moveTierCover(chart.id, item.id, row.id);
                    requestAnimationFrame(() =>
                      document.getElementById(handleId)?.focus(),
                    );
                  }}
                >
                  Move to {row.label || "untitled tier"}
                </MenuItem>
              ))}
            <MenuItem
              onAction={() =>
                updateTiers(chart.id, (tiers) => {
                  const row = tiers.find((row) => row.id === tier.id);
                  if (row)
                    row.items = row.items.filter(
                      (cover) => cover.id !== item.id,
                    );
                })
              }
            >
              Remove cover
            </MenuItem>
          </Menu>
        </MenuTrigger>
      )}
    </div>
  );
}

function Tier({
  chart,
  tier,
  onAdd,
  preview,
  hiddenCoverId,
}: {
  chart: TierChart;
  tier: TierRow;
  onAdd: () => void;
  preview: ReturnType<typeof tierDropPreview>;
  hiddenCoverId?: string;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: tierEndId(tier.id),
    data: {
      tierId: tier.id,
      position: `the end of ${tier.label || "untitled tier"}`,
    },
  });
  const isDownloading = useIsDownloading();
  const rowLayout =
    chart.options.wrapRows === false ? "flex-nowrap" : "flex-wrap";
  const rgb = parseColor(tier.color).toFormat("rgb");
  const brightness =
    (rgb.getChannelValue("red") * 299 +
      rgb.getChannelValue("green") * 587 +
      rgb.getChannelValue("blue") * 114) / 1000;

  const projectedItems = preview
    ? tier.items.filter((item) => item.id !== preview.itemId)
    : [];
  // Matching the original index also handles same-tier moves toward the end.
  const overIndex = preview
    ? tier.items.findIndex((item) => item.id === preview.overItemId)
    : -1;
  const insertionIndex = overIndex < 0 ? projectedItems.length : overIndex;
  const insertion = preview && (
    <div
      data-tier-insertion
      className={classNames(
        coverClassName,
        "relative after:absolute after:inset-0 after:border-2 after:border-dashed after:border-blue-400/70",
      )}
    >
      <div className="grid h-full w-full place-items-center opacity-40">
        <TierCoverArt image={preview.image} title={preview.title} />
      </div>
    </div>
  );

  return (
    <div
      ref={setNodeRef}
      className={classNames(
        "flex min-h-20 gap-px bg-slate-950",
        isOver && "outline outline-2 -outline-offset-2 outline-blue-500",
      )}
    >
      <div
        style={{
          backgroundColor: tier.color,
          color: brightness >= 135 ? "#111827" : "#ffffff",
        }}
        className="flex w-20 shrink-0 items-center justify-center break-all px-2 py-3 text-center text-xl font-semibold"
      >
        {tier.label}
      </div>
      <div className="relative flex-1 min-w-0 bg-slate-800">
        <div
          className={classNames(
            "flex content-start",
            rowLayout,
            preview && "opacity-0",
          )}
        >
          <SortableContext items={tier.items} strategy={rectSortingStrategy}>
            {tier.items.map((item, index) => (
              <TierCover
                key={item.id}
                chart={chart}
                tier={tier}
                item={item}
                index={index}
                hideOriginal={hiddenCoverId === item.id}
              />
            ))}
          </SortableContext>
          {!isDownloading && (
            <button
              type="button"
              data-tier-end
              aria-label={`Add cover to ${tier.label || "untitled tier"}`}
              onClick={onAdd}
              className="flex h-20 w-20 shrink-0 items-center justify-center text-slate-400 hover:text-white focus-visible:text-white"
            >
              <AddIcon className="h-6 w-6" />
            </button>
          )}
        </div>
        {preview && (
          // The real slots keep their positions so the drop target stays stable as the preview moves.
          <div
            aria-hidden="true"
            className={classNames(
              "pointer-events-none absolute inset-0 flex content-start",
              rowLayout,
            )}
          >
            {projectedItems.map((item, index) => (
              <Fragment key={item.id}>
                {index === insertionIndex && insertion}
                <ProjectedCover item={item} />
              </Fragment>
            ))}
            {insertionIndex === projectedItems.length && insertion}
          </div>
        )}
      </div>
    </div>
  );
}

export default function TierList({ chart }: { chart: TierChart }) {
  const { active, over } = useDndContext();
  const preview = tierDropPreview(active, over);
  const [addingTo, setAddingTo] = useState<TierRow["id"] | null>(null);
  const target = chart.options.tiers.find((tier) => tier.id === addingTo);
  return (
    <>
      <div
        data-chart-preview
        className={classNames(
          "flex flex-col gap-px bg-slate-950 p-px",
          chart.options.wrapRows === false
            ? "w-max min-w-full"
            : "w-full max-w-4xl",
        )}
      >
        <h2 className="px-4 py-3 text-lg font-semibold text-white break-words">
          {chart.title}
        </h2>
        {chart.options.tiers.map((tier) => (
          <Tier
            key={tier.id}
            chart={chart}
            tier={tier}
            onAdd={() => setAddingTo(tier.id)}
            preview={preview?.tierId === tier.id ? preview : null}
            hiddenCoverId={preview?.itemId}
          />
        ))}
      </div>
      {target && (
        <Modal
          title={`Add cover to ${target.label || "untitled tier"}`}
          isOpen
          setOpen={() => setAddingTo(null)}
        >
          <AddCoverArt
            onPick={(cover) => {
              addTierCover(chart.id, target.id, cover);
              setAddingTo(null);
            }}
          />
        </Modal>
      )}
    </>
  );
}
