import { useCallback, useEffect, useState } from "react";
import IconButton from "../components/IconButton";
import { Select } from "../components/Select";
import { Tooltip } from "../components/Tooltip";
import AddIcon from "../icons/AddIcon";
import EditIcon from "../icons/EditIcon";
import SaveIcon from "../icons/SaveIcon";
import TrashIcon from "../icons/TrashIcon";
import {
  addNewDefaultChart,
  deleteChart,
  useChartsList,
  useSelectedChart,
  setSelectedChartId,
  useSetSelectedChartTitle,
  EnabledChartTypes,
  ChartType,
} from "../stores/charts";
import { Modal } from "../components/Modal";
import Input from "../components/Input";
import Button from "../components/Button";

const NewChartModal = ({
  isOpen,
  setOpen,
}: {
  isOpen: boolean;
  setOpen: (open: boolean) => void;
}) => {
  const [title, setTitle] = useState("");
  const [chartType, setChartType] = useState<ChartType>("musicCollage");

  const focusInput = useCallback((element: HTMLInputElement | null) => {
    if (element) {
      setTimeout(() => {
        element.focus();
      });
    }
  }, []);

  return (
    <Modal title="Create new chart" isOpen={isOpen} setOpen={setOpen}>
      <div className="flex flex-col gap-3.5 py-3 px-3">
        <label>
          <div className="text-sm font-bold mb-1">Title (optional)</div>
          <Input
            className="w-full"
            value={title}
            onChange={(event) => {
              setTitle(event.currentTarget.value);
            }}
            placeholder="Add title..."
            ref={focusInput}
          />
        </label>
        <div>
          <div className="text-sm font-bold mb-1">Chart type</div>
          <Select
            aria-label="Chart type"
            value={chartType}
            setValue={(type) => setChartType(type as ChartType)}
            options={Object.entries(EnabledChartTypes).map(
              ([value, label]) => ({
                value,
                label,
              }),
            )}
          />
        </div>
      </div>
      <div className="border-t border-slate-200 dark:border-slate-600 px-3 py-2 mt-0.5">
        <Button
          onClick={() => {
            const id = addNewDefaultChart(title, chartType);
            setSelectedChartId(id);
            setOpen(false);
            setTitle("");
            setChartType("musicCollage");
          }}
          icon={SaveIcon}
        >
          Create chart
        </Button>
      </div>
    </Modal>
  );
};

const CurrentChartSelect = () => {
  const selectedChart = useSelectedChart();
  const setSelectedChartTitle = useSetSelectedChartTitle();
  const charts = useChartsList();

  const [isEditingChart, setIsEditingChart] = useState(false);
  const isSelectingChart = !isEditingChart;

  const [currentTitle, setCurrentTitle] = useState(selectedChart?.title);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCurrentTitle(selectedChart?.title);
  }, [selectedChart]);

  if (!selectedChart) {
    return null;
  }

  return (
    <div className="flex min-w-0 max-w-md flex-1 items-center gap-2">
      <div className="flex min-w-0 flex-1 gap-2">
        {isSelectingChart && (
          <>
            <Select
              aria-label="Current chart"
              value={selectedChart.id}
              setValue={setSelectedChartId}
              options={charts.map(({ id, title }) => ({
                value: id,
                label: title,
              }))}
            />
            <Tooltip content="Add new chart">
              <IconButton
                className="px-2.5"
                icon={AddIcon}
                label="Add new chart"
                onClick={() => {
                  setIsCreateModalOpen(true);
                }}
              />
            </Tooltip>
            <Tooltip content="Edit chart title">
              <IconButton
                className="px-2.5"
                icon={EditIcon}
                label="Edit chart title"
                onClick={() => {
                  setIsEditingChart(true);
                }}
              />
            </Tooltip>
            <Tooltip content="Delete chart">
              <IconButton
                className="px-2.5"
                icon={TrashIcon}
                label="Delete chart"
                onClick={() => {
                  const shouldDeleteChart = confirm(
                    `Do you want to delete chart "${selectedChart.title}"?`,
                  );

                  if (shouldDeleteChart) {
                    deleteChart(selectedChart.id);
                  }
                }}
              />
            </Tooltip>
          </>
        )}
        {isEditingChart && (
          <form
            className="flex min-w-0 flex-grow gap-2"
            onSubmit={(event) => {
              event.preventDefault();

              if (!currentTitle) {
                return;
              }

              setSelectedChartTitle(currentTitle);
              setIsEditingChart(false);
            }}
          >
            <input
              aria-label="Chart title"
              className="min-w-0 flex-grow rounded border border-slate-400 bg-white px-2.5 py-2 text-sm placeholder:text-slate-500 dark:border-slate-600 dark:bg-transparent dark:placeholder:text-slate-400"
              placeholder="Enter chart title..."
              value={currentTitle}
              onInput={(event) => {
                setCurrentTitle(event.currentTarget.value);
              }}
              ref={(element) => {
                if (document.activeElement !== element) {
                  element?.focus();
                }
              }}
            />
            <Tooltip content="Save chart title">
              <IconButton
                type="submit"
                className="px-2.5"
                icon={SaveIcon}
                label={"Save chart title"}
              />
            </Tooltip>
          </form>
        )}
      </div>
      <NewChartModal
        isOpen={isCreateModalOpen}
        setOpen={setIsCreateModalOpen}
      />
    </div>
  );
};

export default CurrentChartSelect;
