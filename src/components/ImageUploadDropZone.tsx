import { useRef, useState } from "react";
import { Button, FileTrigger } from "react-aria-components";
import ImageIcon from "../icons/ImageIcon";
import classNames from "../utils/classNames";

type Props = {
  onSelect: (files: FileList) => void;
  allowsMultiple?: boolean;
};

export function ImageUploadDropZone({ onSelect, allowsMultiple }: Props) {
  const dragDepth = useRef(0);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);

  return (
    <div
      onDragEnter={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.stopPropagation();
        dragDepth.current++;
        setIsDraggingFiles(true);
      }}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setIsDraggingFiles(false);
      }}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDrop={(event) => {
        dragDepth.current = 0;
        setIsDraggingFiles(false);

        const { files } = event.dataTransfer;
        if (!files.length) return;
        event.preventDefault();
        event.stopPropagation();
        onSelect(files);
      }}
    >
      <FileTrigger
        acceptedFileTypes={["image/*"]}
        allowsMultiple={allowsMultiple}
        onSelect={(files) => {
          if (files?.length) onSelect(files);
        }}
      >
        <Button
          className={classNames(
            "flex w-full cursor-pointer flex-col items-center gap-1 rounded border-2 border-dashed border-slate-300 bg-slate-50 dark:border-slate-600 dark:bg-transparent p-6 text-center transition-colors duration-150 hover:border-blue-500 dark:hover:border-slate-500",
            isDraggingFiles && "border-blue-500 bg-blue-50 dark:border-slate-500 dark:bg-slate-500/10",
          )}
        >
          <span className="mb-1 rounded-full bg-blue-50 p-4 dark:bg-slate-600">
            <ImageIcon className="h-12 w-12 text-blue-600 dark:text-white" />
          </span>
          <span className="font-semibold">Click to browse images</span>
          <span className="hidden text-sm md:block">Or drop your files here</span>
        </Button>
      </FileTrigger>
    </div>
  );
}
