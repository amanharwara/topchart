import { useEffect, useRef, useState } from "react";
import {
  Button,
  FieldError,
  FileTrigger,
  Form,
  Group,
  Input,
  Label,
  NumberField,
  parseColor,
  Radio,
  RadioGroup,
  Text,
  TextField,
} from "react-aria-components";
import { nanoid } from "nanoid";
import { blobToDataURL } from "../addCoverArt/blobToDataURL";
import ColorPickerButton, {
  parsePickerColor,
} from "../components/ColorPickerButton";
import {
  getMusicCollageBackgroundImageSource,
  type MusicCollage,
  updateMusicCollageOptions,
} from "../stores/charts";
import { deleteImageFromDB, storeImageToDB } from "../stores/imageDB";
import type { CommandEditorProps } from "./types";

const fieldClass =
  "min-w-0 w-full rounded border border-slate-400 bg-transparent px-3 py-2 text-sm dark:border-slate-500";
const buttonClass =
  "rounded border border-slate-400 px-3 py-2 text-sm hover:bg-slate-200 disabled:opacity-50 dark:border-slate-500 dark:hover:bg-slate-700";
const errorClass = "text-sm text-red-700 dark:text-red-300";

function EditorActions({
  onCancel,
  isSaving = false,
}: Pick<CommandEditorProps, "onCancel"> & { isSaving?: boolean }) {
  return (
    <div className="mt-4 flex justify-end gap-2">
      <Button onPress={onCancel} className={buttonClass}>
        Cancel
      </Button>
      <Button type="submit" isDisabled={isSaving} className={buttonClass}>
        {isSaving ? "Saving…" : "Apply"}
      </Button>
    </div>
  );
}

export function NumberEditor({
  label,
  value,
  onSave,
  onApply,
  onCancel,
}: CommandEditorProps & {
  label: string;
  value: number;
  onSave: (value: number) => void;
}) {
  return (
    <Form
      onSubmit={(event) => {
        event.preventDefault();
        const next = Number(new FormData(event.currentTarget).get("value"));
        if (!Number.isInteger(next) || next < 1 || next > 10) return;
        onSave(next);
        onApply(`${label} set to ${next}.`);
      }}
    >
      <NumberField
        name="value"
        defaultValue={value}
        minValue={1}
        maxValue={10}
        step={1}
        commitBehavior="validate"
        isRequired
      >
        <Label className="mb-2 block text-sm font-medium">{label}</Label>
        <Group className="flex items-center gap-2">
          <Button slot="decrement" className={buttonClass}>
            −
          </Button>
          <Input autoFocus className={fieldClass} />
          <Button slot="increment" className={buttonClass}>
            +
          </Button>
        </Group>
        <Text
          slot="description"
          className="mt-2 block text-xs text-slate-600 dark:text-slate-400"
        >
          Enter a whole number from 1 to 10.
        </Text>
        <FieldError className={errorClass} />
      </NumberField>
      <EditorActions onCancel={onCancel} />
    </Form>
  );
}

export function FontEditor({
  value,
  onSave,
  onApply,
  onCancel,
}: CommandEditorProps & {
  value: string;
  onSave: (value: string) => void;
}) {
  return (
    <Form
      onSubmit={(event) => {
        event.preventDefault();
        const next = String(
          new FormData(event.currentTarget).get("font"),
        ).trim();
        if (!next) return;
        onSave(next);
        onApply(`Custom font set to ${next}.`);
      }}
    >
      <TextField
        name="font"
        defaultValue={value}
        isRequired
        validate={(value) => (value.trim() ? null : "Enter a font family.")}
      >
        <Label className="mb-2 block text-sm font-medium">Font family</Label>
        <Input autoFocus className={fieldClass} placeholder="e.g. Georgia" />
        <Text
          slot="description"
          className="mt-2 block text-xs text-slate-600 dark:text-slate-400"
        >
          Use a font available on your device. Applying it also selects the
          Custom font style.
        </Text>
        <FieldError className={errorClass} />
      </TextField>
      <EditorActions onCancel={onCancel} />
    </Form>
  );
}

export function ColorEditor({
  label,
  value,
  onSave,
  onApply,
  onCancel,
}: CommandEditorProps & {
  label: string;
  value: string;
  onSave: (value: string) => void;
}) {
  const [draft, setDraft] = useState(() =>
    parsePickerColor(value).toString("hex"),
  );
  let pickerValue = value;
  try {
    pickerValue = parseColor(draft).toString("hex");
  } catch {
    /* Keep the saved color in the picker while text is invalid. */
  }
  const [error, setError] = useState("");
  return (
    <Form
      onSubmit={(event) => {
        event.preventDefault();
        const raw = String(new FormData(event.currentTarget).get("color"));
        try {
          const next = parseColor(raw).toString("hex");
          onSave(next);
          onApply(`${label} set to ${next}.`);
        } catch {
          setError("Enter a valid hex color.");
        }
      }}
    >
      <div className="flex items-start gap-2">
        <TextField
          name="color"
          value={draft}
          onChange={(value) => {
            setDraft(value);
            setError("");
          }}
          validate={(value) => {
            try {
              parseColor(value);
              return null;
            } catch {
              return "Enter a valid hex color.";
            }
          }}
          isRequired
          className="min-w-0 flex-1"
        >
          <Label className="mb-2 block text-sm font-medium">{label}</Label>
          <Input autoFocus className={fieldClass} />
          <Text
            slot="description"
            className="mt-2 block text-xs text-slate-600 dark:text-slate-400"
          >
            Enter a hex color, or open the color picker to adjust hue,
            saturation, and lightness.
          </Text>
          <FieldError className={errorClass} />
        </TextField>
        <ColorPickerButton
          label={`Pick ${label.toLowerCase()}`}
          value={pickerValue}
          onChange={(value) => {
            setDraft(parsePickerColor(value).toString("hex"));
            setError("");
          }}
          showSwatch
          className="mt-7"
        />
      </div>
      {error && (
        <p role="alert" className={errorClass}>
          {error}
        </p>
      )}
      <EditorActions onCancel={onCancel} />
    </Form>
  );
}

function validImageURL(value: string) {
  if (!value || value.startsWith("data:image/")) return true;
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

export function BackgroundImageEditor({
  chartId,
  options,
  onApply,
  onCancel,
}: CommandEditorProps & {
  chartId: string;
  options: MusicCollage;
}) {
  const [source, setSource] = useState(
    getMusicCollageBackgroundImageSource(options),
  );
  const [url, setURL] = useState(options.backgroundImage);
  const [file, setFile] = useState<File | null>(null);
  const [savedImageId, setSavedImageId] = useState(options.backgroundImageId);
  const [removed, setRemoved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  const save = async () => {
    if (saving) return;
    setError("");
    if (source === "url") {
      const next = url.trim();
      if (!validImageURL(next)) {
        setError("Enter an http(s) image URL.");
        return;
      }
      updateMusicCollageOptions(chartId, (collage) => {
        collage.backgroundType = "image";
        collage.backgroundImageSource = "url";
        collage.backgroundImage = next;
      });
      onApply(
        next ? "Background image URL saved." : "Background image URL cleared.",
      );
      return;
    }
    if (!file && !savedImageId && !removed) {
      setError("Choose an image to upload.");
      return;
    }
    setSaving(true);
    let uploadedId: string | undefined;
    try {
      let imageId = savedImageId;
      if (file) {
        const content = await blobToDataURL(file);
        const image = new Image();
        image.src = content;
        await image.decode();
        if (!active.current) return;
        uploadedId = `background-${nanoid()}`;
        await storeImageToDB({ id: uploadedId, content });
        if (!active.current) {
          await deleteImageFromDB(uploadedId);
          return;
        }
        imageId = uploadedId;
      }
      updateMusicCollageOptions(chartId, (collage) => {
        collage.backgroundType = "image";
        collage.backgroundImageSource = "upload";
        collage.backgroundImageId = imageId;
      });
      onApply(
        imageId
          ? "Device background image saved."
          : "Device background image removed.",
      );
    } catch {
      if (uploadedId) await deleteImageFromDB(uploadedId).catch(() => {});
      if (active.current)
        setError(
          "Could not save this image. Choose a valid image and try again.",
        );
    } finally {
      if (active.current) setSaving(false);
    }
  };

  return (
    <Form
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <RadioGroup
        aria-label="Background image source"
        value={source}
        onChange={(value) => {
          setSource(value as "url" | "upload");
          setError("");
        }}
        isDisabled={saving}
        className="mb-4 flex gap-4 text-sm"
      >
        <Radio
          value="url"
          className="cursor-pointer rounded border border-slate-400 px-3 py-2 data-[selected]:bg-slate-200 dark:data-[selected]:bg-slate-600"
        >
          URL
        </Radio>
        <Radio
          value="upload"
          className="cursor-pointer rounded border border-slate-400 px-3 py-2 data-[selected]:bg-slate-200 dark:data-[selected]:bg-slate-600"
        >
          Device image
        </Radio>
      </RadioGroup>
      {source === "url" ? (
        <TextField
          value={url}
          onChange={setURL}
          validate={(value) =>
            validImageURL(value.trim()) ? null : "Enter an http(s) image URL."
          }
          isDisabled={saving}
        >
          <Label className="mb-2 block text-sm font-medium">
            Background image URL
          </Label>
          <Input
            autoFocus
            className={fieldClass}
            placeholder="https://example.com/background.jpg"
          />
          <FieldError className={errorClass} />
        </TextField>
      ) : (
        <div className="flex flex-col items-start gap-3">
          <FileTrigger
            acceptedFileTypes={["image/*"]}
            onSelect={(files) => {
              const next = files?.[0];
              if (!next) return;
              if (!next.type.startsWith("image/")) {
                setError("Choose an image file.");
                return;
              }
              setFile(next);
              setRemoved(false);
              setError("");
            }}
          >
            <Button autoFocus isDisabled={saving} className={buttonClass}>
              Choose background image
            </Button>
          </FileTrigger>
          <p role="status" className="max-w-full break-words text-sm">
            {file
              ? file.name
              : savedImageId
                ? "A saved device image is selected."
                : "No image selected."}
          </p>
          {(file || savedImageId) && (
            <Button
              isDisabled={saving}
              onPress={() => {
                setFile(null);
                setSavedImageId(undefined);
                setRemoved(true);
                setError("");
              }}
              className={buttonClass}
            >
              Remove selected image
            </Button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className={`mt-3 ${errorClass}`}>
          {error}
        </p>
      )}
      <EditorActions onCancel={onCancel} isSaving={saving} />
    </Form>
  );
}
