import { clearImagesFromDB } from "../stores/imageDB";

const storageKeys = ["charts", "recents", "settings"] as const;

export async function getStorageUsage() {
  const estimate = await navigator.storage?.estimate?.();
  if (estimate?.usage === undefined) {
    throw new Error("Storage usage unavailable");
  }
  return estimate.usage;
}

export async function clearStorage() {
  await clearImagesFromDB();
  for (const key of storageKeys) localStorage.removeItem(key);
}

export function formatStorageSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let size = bytes / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit++;
  }
  return `${size.toFixed(1)} ${units[unit]}`;
}
