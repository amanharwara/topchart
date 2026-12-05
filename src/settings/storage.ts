import { clearImagesFromDB, getImageStorageUsage } from "../stores/imageDB";

const storageKeys = ["charts", "recents", "settings"] as const;

// Estimate the size of Topchart's saved strings (UTF-16), excluding unrelated
// origin data and browser database overhead.
export async function getStorageUsage() {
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
