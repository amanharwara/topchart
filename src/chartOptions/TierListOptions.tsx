import { nanoid } from "nanoid";
import Button from "../components/Button";
import IconButton from "../components/IconButton";
import Input from "../components/Input";
import { Toggle } from "../components/Toggle";
import AddIcon from "../icons/AddIcon";
import TrashIcon from "../icons/TrashIcon";
import {
  TierRow,
  updateTierListOptions,
  updateTiers,
  useSelectedChart,
} from "../stores/charts";

export default function TierListOptions() {
  const chart = useSelectedChart();
  if (chart?.type !== "tier-list") return null;
  const { tiers, wrapRows = true } = chart.options;

  const editTier = (
    id: string,
    change: Partial<Pick<TierRow, "label" | "color">>,
  ) => {
    updateTiers(chart.id, (rows) => {
      const row = rows.find((row) => row.id === id);
      if (row) Object.assign(row, change);
    });
  };

  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="text-lg font-semibold">Tiers</h2>
      <Toggle
        className="flex select-none items-center gap-3"
        isSelected={wrapRows}
        onChange={(checked) =>
          updateTierListOptions(chart.id, (options) => {
            options.wrapRows = checked;
          })
        }
      >
        Wrap rows
      </Toggle>
      {tiers.map((tier, index) => (
        <div key={tier.id} className="flex items-center gap-2">
          <input
            type="color"
            aria-label={`Tier ${index + 1} color`}
            value={tier.color}
            className="h-9 w-9 shrink-0 cursor-pointer rounded border border-slate-600 bg-transparent p-1"
            onChange={(event) =>
              editTier(tier.id, { color: event.currentTarget.value })
            }
          />
          <Input
            aria-label={`Tier ${index + 1} name`}
            className="min-w-0 w-0"
            value={tier.label}
            onChange={(event) =>
              editTier(tier.id, { label: event.currentTarget.value })
            }
          />
          <IconButton
            icon={TrashIcon}
            label={`Remove tier ${tier.label}`}
            disabled={tiers.length === 1}
            onClick={() => {
              if (
                tier.items.length &&
                !confirm(`Remove tier "${tier.label}" and its covers?`)
              )
                return;
              updateTiers(chart.id, (rows) => rows.splice(index, 1));
            }}
          />
        </div>
      ))}
      <Button
        className="self-start"
        icon={AddIcon}
        onClick={() =>
          updateTiers(chart.id, (rows) => {
            rows.push({
              id: nanoid(),
              label: "New tier",
              color: "#bfdbfe",
              items: [],
            });
          })
        }
      >
        Add tier
      </Button>
    </section>
  );
}
