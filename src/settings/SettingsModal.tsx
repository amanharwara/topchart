import { Modal } from "../components/Modal";
import { Toggle } from "../components/Toggle";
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

  return (
    <Modal
      title="Settings"
      isOpen={isSettingsModalOpen}
      setOpen={setSettingsModalOpen}
    >
      <div className="p-4">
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
      </div>
    </Modal>
  );
};

export default SettingsModal;
