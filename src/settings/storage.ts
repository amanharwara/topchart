import { clearImagesFromDB, getImageStorageUsage } from "../stores/imageDB";
import { collageLayoutPreferencesKey } from "../stores/collageLayoutPreferences";

const storageKeys = [
  "charts",
  "recents",
  "settings",
  collageLayoutPreferencesKey,
] as const;

export async function getStorageUsage() {
  try {
    const estimate = await navigator.storage?.estimate?.();
    if (estimate?.usage !== undefined) return estimate.usage;
  } catch {
    // Fall back to counting Topchart's saved data if the browser estimate fails.
  }

  let bytes = await getImageStorageUsage();
  for (const key of storageKeys) {
    const value = localStorage.getItem(key);
    if (value !== null) bytes += (key.length + value.length) * 2;
  }
  return bytes;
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
