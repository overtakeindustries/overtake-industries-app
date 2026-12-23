"use client";

import { compressImageFile } from "@/lib/compress-image";

export function PhotoPicker({
  label,
  multiple = false,
  onPicked,
}: {
  label: string;
  multiple?: boolean;
  onPicked: (photos: string[]) => void | Promise<void>;
}) {
  return (
    <label className="btn btn-ghost w-fit cursor-pointer">
      {label}
      <input
        className="sr-only"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple={multiple}
        onChange={async (event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length === 0) return;
          const photos: string[] = [];
          for (const file of files) photos.push(await compressImageFile(file));
          await onPicked(photos);
        }}
      />
    </label>
  );
}
