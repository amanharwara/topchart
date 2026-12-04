import { Modal } from "../components/Modal";
import {
  getMusicCollageItem,
  useSetMusicCollageItem,
  useSelectedMusicCollageAddingCoverTo,
} from "../stores/charts";
import AddCoverArt from "./AddCoverArt";

const AddCoverArtModal = () => {
  const [addingCoverTo, setAddingCoverTo] =
    useSelectedMusicCollageAddingCoverTo();
  const setMusicCollageItem = useSetMusicCollageItem();
  const itemToAddCoverTo = getMusicCollageItem(addingCoverTo);

  return itemToAddCoverTo ? (
    <Modal
      title="Add cover art"
      isOpen={true}
      setOpen={() => setAddingCoverTo(-1)}
    >
      <AddCoverArt
        onPick={(cover) => {
          setMusicCollageItem(addingCoverTo, cover);
          setAddingCoverTo(-1);
        }}
      />
    </Modal>
  ) : null;
};

export default AddCoverArtModal;
