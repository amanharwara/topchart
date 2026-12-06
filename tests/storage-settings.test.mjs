// Run against a running Topchart instance, as with keyboard-moves.test.mjs.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium, firefox } from "playwright-core";

const origin = process.env.TOPCHART_URL || "http://localhost:4000";
const engine = process.env.TEST_BROWSER === "firefox" ? firefox : chromium;
let browser;

before(async () => {
  browser = await engine.launch({
    executablePath: process.env.BROWSER_EXECUTABLE,
  });
});
after(async () => {
  await browser?.close();
});

async function openSettings(t) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.goto(origin);
  await page
    .getByRole("button", { name: "App settings", exact: true })
    .waitFor();
  const expectedManualBytes = await page.evaluate(async () => {
    localStorage.setItem(
      "settings",
      JSON.stringify({ state: { darkMode: false }, version: 0 }),
    );
    localStorage.setItem(
      "recents",
      JSON.stringify({
        state: { recentlyUploadedImages: ["test-image"] },
        version: 0,
      }),
    );
    localStorage.setItem("unrelated-data", "keep me");
    localStorage.setItem(
      "collage-layout-preferences",
      JSON.stringify({
        version: 0,
        state: { favouriteIds: ["mosaic"], defaultLayout: { id: "mosaic" } },
      }),
    );
    localStorage.setItem(
      "charts",
      JSON.stringify({
        version: 2,
        state: {
          selectedChartId: "saved-chart",
          charts: [
            {
              id: "saved-chart",
              title: "Saved storage test",
              type: "tier-list",
              options: {
                wrapRows: true,
                tiers: [
                  { id: "tier", label: "S", color: "#ff7f7f", items: [] },
                ],
              },
            },
          ],
        },
      }),
    );
    const key = "test-image";
    const value = "data:image/png;base64," + "A".repeat(32768);
    await new Promise((resolve, reject) => {
      const request = indexedDB.open("image-db", 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore("images");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction("images", "readwrite");
        tx.objectStore("images").put(value, key);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
    });
    return [
      "charts",
      "recents",
      "settings",
      "collage-layout-preferences",
    ].reduce(
      (bytes, key) =>
        bytes + (key.length + localStorage.getItem(key).length) * 2,
      (key.length + value.length) * 2,
    );
  });
  await page.reload();
  await page.getByRole("button", { name: "App settings", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Settings", exact: true });
  await settings.getByText(/^Estimated storage used:/).waitFor();
  assert.match(
    await settings.getByRole("status").textContent(),
    /^Estimated storage used: \d+(\.\d+)? (B|KB|MB|GB|TB)$/,
  );
  return { page, settings, expectedManualBytes };
}

async function savedData(page) {
  return page.evaluate(async () => ({
    charts: localStorage.getItem("charts"),
    recents: localStorage.getItem("recents"),
    settings: localStorage.getItem("settings"),
    layoutPreferences: localStorage.getItem("collage-layout-preferences"),
    unrelated: localStorage.getItem("unrelated-data"),
    imageCount: await new Promise((resolve, reject) => {
      const request = indexedDB.open("image-db", 1);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const count = db.transaction("images").objectStore("images").count();
        count.onsuccess = () => {
          db.close();
          resolve(count.result);
        };
        count.onerror = () => reject(count.error);
      };
    }),
  }));
}

test("cancel and Escape preserve all data", async (t) => {
  const { page, settings } = await openSettings(t);
  assert.match(await settings.textContent(), /Export your charts first/);
  const before = await savedData(page);
  const clearButton = settings.getByRole("button", {
    name: "Clear storage",
    exact: true,
  });
  await clearButton.click();
  const confirmation = page.getByRole("alertdialog", {
    name: "Clear storage?",
    exact: true,
  });
  await confirmation.waitFor();
  assert.equal(
    await confirmation
      .getByRole("button", { name: "Cancel", exact: true })
      .evaluate((element) => element === document.activeElement),
    true,
  );
  await confirmation
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  await confirmation.waitFor({ state: "hidden" });
  assert.deepEqual(await savedData(page), before);
  await clearButton.click();
  await page.keyboard.press("Escape");
  await confirmation.waitFor({ state: "hidden" });
  assert.deepEqual(await savedData(page), before);
  await page.setViewportSize({ width: 375, height: 667 });
  assert.equal(await clearButton.isVisible(), true);
  assert.equal(
    await settings.evaluate(
      (element) => element.getBoundingClientRect().right <= window.innerWidth,
    ),
    true,
  );
});

for (const [mode, expected] of [
  ["usage", "Estimated storage used: 1.5 MB"],
  ["zero", "Estimated storage used: 0 B"],
  ["missing-usage", null],
  ["unsupported", null],
  ["no-storage-manager", null],
  ["rejected", null],
  ["both-fail", "Storage usage unavailable"],
]) {
  test(`browser storage estimate: ${mode}`, async (t) => {
    const { page, settings, expectedManualBytes } = await openSettings(t);
    await settings
      .getByRole("button", { name: "Close dialog", exact: true })
      .click();
    await page.evaluate((mode) => {
      if (mode === "no-storage-manager") {
        Object.defineProperty(navigator, "storage", { value: undefined });
        return;
      }
      Object.defineProperty(navigator.storage, "estimate", {
        configurable: true,
        value:
          mode === "unsupported"
            ? undefined
            : async () => {
                if (mode === "rejected" || mode === "both-fail")
                  throw new Error("Storage unavailable");
                if (mode === "missing-usage") return {};
                return { usage: mode === "zero" ? 0 : 1572864 };
              },
      });
      if (mode === "usage" || mode === "zero" || mode === "both-fail") {
        // A successful browser estimate should not scan the image database.
        indexedDB.open = () => {
          throw new Error("Database unavailable");
        };
      }
    }, mode);
    await page
      .getByRole("button", { name: "App settings", exact: true })
      .click();
    await settings
      .getByText(
        expected ??
          `Estimated storage used: ${(expectedManualBytes / 1024).toFixed(1)} KB`,
        { exact: true },
      )
      .waitFor();
    assert.equal(
      await settings
        .getByRole("button", { name: "Clear storage", exact: true })
        .isEnabled(),
      true,
    );
  });
}

test("confirmed clearing removes Topchart data and reloads, preserving unrelated storage", async (t) => {
  const { page, settings } = await openSettings(t);
  await settings
    .getByRole("button", { name: "Clear storage", exact: true })
    .click();
  const confirmation = page.getByRole("alertdialog", {
    name: "Clear storage?",
    exact: true,
  });
  await Promise.all([
    page.waitForEvent("load"),
    confirmation
      .getByRole("button", { name: "Delete all data", exact: true })
      .click(),
  ]);
  await page
    .getByRole("button", { name: "App settings", exact: true })
    .waitFor();
  const after = await savedData(page);
  assert.deepEqual(after, {
    charts: null,
    recents: null,
    settings: null,
    layoutPreferences: null,
    unrelated: "keep me",
    imageCount: 0,
  });
});

test("clearing failure shows an error and leaves confirmation available for retry", async (t) => {
  const { page, settings } = await openSettings(t);
  const before = await savedData(page);
  await page.evaluate(() => {
    indexedDB.open = () => {
      throw new Error("Storage unavailable");
    };
  });
  await settings
    .getByRole("button", { name: "Clear storage", exact: true })
    .click();
  const confirmation = page.getByRole("alertdialog", {
    name: "Clear storage?",
    exact: true,
  });
  await confirmation
    .getByRole("button", { name: "Delete all data", exact: true })
    .click();
  await confirmation.getByRole("alert").waitFor();
  assert.equal(
    await confirmation
      .getByRole("button", { name: "Cancel", exact: true })
      .isEnabled(),
    true,
  );
  await page.reload();
  assert.deepEqual(await savedData(page), before);
});
