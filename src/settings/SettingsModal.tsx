import { useEffect, useState } from "react";
import Button from "../components/Button";
import { Modal } from "../components/Modal";
import { Toggle } from "../components/Toggle";
import TrashIcon from "../icons/TrashIcon";
import WarningIcon from "../icons/WarningIcon";
import { clearStorage, formatStorageSize, getStorageUsage } from "./storage";
import {
  useDarkMode,
  useIsSettingsModalOpen,
  useSetDarkMode,
  useSetSettingsModalOpen,
} from "../stores/settings";

const SettingsModal = () => {
  const isSettingsModalOpen = useIsSettingsModalOpen();
  const setSettingsModalOpen = useSetSettingsModalOpen();

  const darkMode = useDarkMode();
  const setDarkMode = useSetDarkMode();
  const [usage, setUsage] = useState<number | null>(null);
  const [usageError, setUsageError] = useState(false);
  const [isConfirmOpen, setConfirmOpen] = useState(false);
  const [isClearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSettingsModalOpen) return;
    let active = true;
    getStorageUsage().then(
      (bytes) => {
        if (active) {
          setUsage(bytes);
          setUsageError(false);
        }
      },
      () => {
        if (active) setUsageError(true);
      },
    );
    return () => {
      active = false;
    };
  }, [isSettingsModalOpen]);

  const handleClear = async () => {
    setClearing(true);
    setClearError(null);
    try {
      await clearStorage();
      window.location.reload();
    } catch {
      setClearError("Could not clear all storage. Please try again.");
      setClearing(false);
    }
  };

  return (
    <>
      <Modal
        title="Settings"
        aria-label="Settings"
        isOpen={isSettingsModalOpen}
        setOpen={setSettingsModalOpen}
      >
        <div className="flex flex-col gap-5 overflow-y-auto p-4 sm:max-w-sm">
          <div className="flex flex-col gap-1">
            <Toggle
              isSelected={darkMode}
              onChange={setDarkMode}
              className="flex flex-row-reverse items-center gap-2 justify-between"
            >
              <div className="text-sm font-bold">Dark Mode</div>
            </Toggle>
            <div className="text-xs dark:text-gray-400 text-gray-600">
              Toggle dark mode
            </div>
          </div>
          <section
            aria-labelledby="storage-heading"
            className="flex flex-col gap-3 border-t border-slate-300 pt-4 dark:border-slate-600"
          >
            <h2 id="storage-heading" className="text-sm font-bold">
              Storage
            </h2>
            <div className="text-xs text-gray-600 dark:text-gray-400">
              <p role="status">
                {usageError
                  ? "Storage usage unavailable"
                  : usage === null
                    ? "Calculating storage usage…"
                    : `Estimated storage used: ${formatStorageSize(usage)}`}
              </p>
              <p className="mt-1">
                Estimated storage used by this site in this browser.
              </p>
            </div>
            <div className="flex items-start gap-2 rounded border border-amber-500/50 bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              <WarningIcon aria-hidden="true" className="h-4 w-4 shrink-0" />
              <p>
                Clearing storage permanently deletes all saved charts, images,
                and preferences from this browser. Export your charts first.
                This cannot be undone.
              </p>
            </div>
            <Button
              icon={TrashIcon}
              className="self-start border-red-600 text-red-700 hover:border-red-700 hover:bg-red-700 hover:text-white dark:text-red-300 dark:hover:border-red-700 dark:hover:bg-red-700 dark:hover:text-white"
              onClick={() => {
                setClearError(null);
                setConfirmOpen(true);
              }}
            >
              Clear storage
            </Button>
          </section>
        </div>
      </Modal>
      <Modal
        title="Clear storage?"
        aria-label="Clear storage?"
        aria-describedby="clear-storage-description"
        role="alertdialog"
        isOpen={isConfirmOpen}
        setOpen={setConfirmOpen}
        isDismissable={!isClearing}
      >
        <div className="flex flex-col gap-4 p-4 sm:max-w-sm">
          <p id="clear-storage-description" className="text-sm">
            Permanently delete all saved charts, images, and preferences from
            this browser? This cannot be undone. Topchart will reload after
            clearing.
          </p>
          {clearError && (
            <p role="alert" className="text-sm text-red-700 dark:text-red-300">
              {clearError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              autoFocus
              isDisabled={isClearing}
              onClick={() => setConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              isDisabled={isClearing}
              className="border-red-700 bg-red-700 text-white hover:border-red-800 hover:bg-red-800 hover:text-white focus:bg-red-800 disabled:opacity-50 dark:border-red-700 dark:bg-red-700 dark:hover:border-red-800 dark:hover:bg-red-800 dark:focus:bg-red-800"
              onClick={handleClear}
            >
              {isClearing ? "Clearing…" : "Delete all data"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};

export default SettingsModal;
