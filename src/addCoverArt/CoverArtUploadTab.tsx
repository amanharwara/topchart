/* eslint-disable @next/next/no-img-element */
import type { CoverPickerProps } from "./AddCoverArt";

import classNames from "../utils/classNames";
import { Dispatch, SetStateAction, useState } from "react";
import { getImageFromDB, Image, storeImageToDB } from "../stores/imageDB";
import { blobToDataURL } from "./blobToDataURL";
import Button from "../components/Button";
import { ImageUploadDropZone } from "../components/ImageUploadDropZone";
import { useResultDrag } from "./useResultDrag";
import CaretDownIcon from "../icons/CaretDownIcon";
import { useQuery } from "@tanstack/react-query";
import { recentsStore } from "../stores/recents";
import { useStore } from "zustand";
import Spinner from "../components/Spinner";
import {
  Disclosure,
  DisclosurePanel,
  Button as RacButton,
} from "react-aria-components";

const RecentlyUploadedImage = ({
  id,
  setCurrentImage,
  toggleDisclosure,
}: {
  id: string;
  setCurrentImage: Dispatch<SetStateAction<Image | undefined>>;
  toggleDisclosure: () => void;
}) => {
  const { data: image, isFetching } = useQuery({
    queryKey: [id],
    queryFn: async () => {
      try {
        return (await getImageFromDB(id)) ?? null;
      } catch (error) {
        console.error(error);
        return null;
      }
    },
    networkMode: "always",
  });

  if (!isFetching && !image) return null;

  return (
    <button
      className="relative square-aspect-ratio rounded border-0 bg-slate-600 overflow-hidden"
      onClick={() => {
        if (!image) return;
        setCurrentImage({
          id,
          content: image,
        });
        toggleDisclosure();
      }}
    >
      {isFetching && (
        <Spinner className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5" />
      )}
      {image && <img src={image} className="w-full h-full" />}
    </button>
  );
};

export const CoverArtUploadTab = ({ onPick }: CoverPickerProps) => {
  const [currentImage, setCurrentImage] = useState<Image>();

  const handleFileInput = async (files: FileList) => {
    const image = Array.from(files).find((file) =>
      file.type.startsWith("image/"),
    );
    if (!image) {
      return;
    }
    try {
      const content = await blobToDataURL(image);

      const imageToStore = {
        id: image.name,
        content,
      };

      await storeImageToDB(imageToStore);
      setCurrentImage(imageToStore);
      recentsStore.getState().addRecentlyUploadedImage(imageToStore.id);
    } catch (error) {
      console.error(error);
    }
  };

  const dragAttributes = useResultDrag({
    preview: { src: currentImage?.content },
    isDraggable: !!currentImage && !onPick,
    title: currentImage?.id,
    image: {
      id: currentImage?.id,
    },
  });

  const recentlyUploadedImageIds = useStore(
    recentsStore,
    (s) => s.recentlyUploadedImages,
  );

  return (
    <div className="flex flex-col gap-2.5 p-4 overflow-y-auto max-h-[70vh] relative">
      <ImageUploadDropZone allowsMultiple onSelect={handleFileInput} />
      {currentImage && (
        <div className="flex flex-col items-center gap-2 px-2.5 pb-5">
          <div className="text-sm">
            {!onPick ? "Drag the cover onto your chart" : "Preview:"}
          </div>
          <div className="h-36 w-36 rounded border-0 bg-slate-600">
            <img
              draggable={false}
              {...dragAttributes}
              className="h-36 w-36 rounded border-0"
              src={currentImage.content}
            />
          </div>
          {onPick && (
            <Button
              className="mt-1 text-base"
              onClick={() => {
                onPick({
                  title: currentImage.id,
                  image: currentImage.id,
                });
              }}
            >
              Add cover
            </Button>
          )}
        </div>
      )}
      {recentlyUploadedImageIds.length > 0 && (
        <div className="rounded px-2 py-1 border border-slate-600 dark:bg-slate-600 max-w-sm">
          <Disclosure>
            {({ isExpanded, state }) => (
              <>
                <RacButton
                  slot="trigger"
                  className="w-full flex items-center justify-between text-sm font-semibold"
                >
                  <div>Recently uploaded</div>
                  <CaretDownIcon
                    className={classNames(
                      "w-4 h-4 transition-transform",
                      isExpanded && "rotate-180",
                    )}
                  />
                </RacButton>
                <DisclosurePanel
                  className={classNames(
                    "flex-col gap-2.5 pt-1.5 pb-1",
                    isExpanded && "flex",
                  )}
                >
                  <div className="grid grid-cols-3 gap-2">
                    {recentlyUploadedImageIds.map((id) => (
                      <RecentlyUploadedImage
                        id={id}
                        key={id}
                        setCurrentImage={setCurrentImage}
                        toggleDisclosure={state.toggle}
                      />
                    ))}
                  </div>
                  <Button
                    className="border-slate-500 hover:!bg-slate-500 justify-center"
                    onClick={() => {
                      recentsStore.getState().clearRecentlyUploadedImages();
                    }}
                  >
                    Clear recents
                  </Button>
                </DisclosurePanel>
              </>
            )}
          </Disclosure>
        </div>
      )}
    </div>
  );
};
