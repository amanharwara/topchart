import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import {
  openEditor,
  collageOptions,
  chooseLayoutDimension,
} from "./helpers/commandPalette.mjs";

let browser;
before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE,
  });
});
after(async () => browser?.close());
const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const cells = (page) => page.locator("#music-collage [data-collage-cell]");
const layoutTrigger = (page) =>
  page.getByRole("button", { name: /Collage layout$/ });
const gallery = (page) =>
  page
    .getByRole("dialog", { name: "Collage layout", exact: true })
    .getByRole("listbox");
const filter = (page) =>
  page.getByRole("searchbox", { name: "Filter layouts by name", exact: true });
async function openLayouts(page) {
  await layoutTrigger(page).click();
  await gallery(page).waitFor();
}
async function chooseLayout(page, name) {
  await openLayouts(page);
  await gallery(page).getByRole("option", { name, exact: true }).click();
  await gallery(page).waitFor({ state: "hidden" });
}
const creator = (page) =>
  page.getByRole("dialog", { name: "Layout creator", exact: true });
const gridCell = (dialog, row, column) =>
  dialog.getByRole("button", {
    name: new RegExp(`^Row ${row}, column ${column},`),
  });

test("saved Wide charts use Centerpiece and preview options switch square layouts", async (t) => {
  const page = await openEditor(browser, t);
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("charts"));
    const chart = data.state.charts.find(
      (chart) => chart.id === data.state.selectedChartId,
    );
    chart.options.layout = "wide";
    localStorage.setItem("charts", JSON.stringify(data));
  });
  await page.reload();
  await cells(page).first().waitFor();
  assert.equal(await cells(page).count(), 13);
  await openLayouts(page);
  const group = gallery(page);
  assert.equal(
    await group
      .getByRole("option", { name: "Centerpiece", exact: true })
      .getAttribute("aria-selected"),
    "true",
  );
  await group.getByRole("option", { name: "Mosaic", exact: true }).click();
  assert.equal(await cells(page).count(), 10);
  assert.equal((await collageOptions(page)).rows, 4);
  assert.equal((await collageOptions(page)).columns, 4);
  await openLayouts(page);
  assert.equal(
    await group.getByRole("option", { name: "Wide", exact: true }).count(),
    0,
  );
  await page.keyboard.press("Escape");
});

test("presets change geometry, retain all covers, support navigation and persist", async (t) => {
  const page = await openEditor(browser, t);
  const original = (await collageOptions(page)).items;
  for (const [name, count, width, height] of [
    ["Featured", 6, 328, 328],
    ["Mosaic", 10, 328, 328],
    ["Centerpiece", 13, 160, 160],
    ["Grid", 16, 160, 160],
  ]) {
    await chooseLayout(page, name);
    assert.equal(await cells(page).count(), count);
    const box = await cells(page).first().boundingBox();
    assert.equal(box.width, width);
    assert.equal(box.height, height);
    assert.deepEqual((await collageOptions(page)).items, original);
    if (name === "Mosaic" || name === "Centerpiece") {
      const boxes = await cells(page).evaluateAll((nodes) =>
        nodes.map((node) => {
          const rect = node.getBoundingClientRect();
          return {
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height,
          };
        }),
      );
      const large = boxes.filter((box) => box.width > 160);
      assert.ok(boxes.every((box) => box.width === box.height));
      assert.equal(large.length, name === "Mosaic" ? 2 : 1);
      if (name === "Centerpiece") {
        assert.equal(large[0].x - boxes[0].x, 168);
        assert.equal(large[0].y - boxes[0].y, 168);
      }
      assert.equal(
        await page
          .getByRole("slider", { name: "Rows", exact: true })
          .getAttribute("min"),
        "4",
      );
    }
  }
  // Return to the original grid dimensions for the navigation checks.
  for (const name of ["Rows", "Columns"]) {
    const slider = page.getByRole("slider", { name, exact: true });
    await slider.press("Home");
    await slider.press("ArrowRight");
    await slider.press("ArrowRight");
  }
  await chooseLayout(page, "Featured");
  await cells(page).first().focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(
    await cells(page)
      .nth(1)
      .evaluate((node) => node === document.activeElement),
    true,
  );
  await cells(page).first().focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  const expected = [...original];
  expected.splice(3, 0, ...expected.splice(0, 1));
  assert.deepEqual((await collageOptions(page)).items, expected);
  await page.reload();
  await cells(page).first().waitFor();
  assert.equal(await cells(page).count(), 6);
  assert.equal((await collageOptions(page)).layout, "featured");
});

test("creator merges, splits, undoes, saves multiple layouts and cancels edits", async (t) => {
  const page = await openEditor(browser, t);
  const original = (await collageOptions(page)).items;
  await button(page, "Create layout").click();
  const dialog = creator(page);
  await dialog.getByRole("textbox", { name: "Layout name" }).fill("My feature");
  await gridCell(dialog, 1, 1).click();
  await gridCell(dialog, 2, 2).click();
  await button(dialog, "Merge selection").click();
  await dialog
    .getByRole("status")
    .filter({ hasText: "6 cover slots" })
    .waitFor();
  await gridCell(dialog, 1, 1).click();
  await button(dialog, "Split selection").click();
  await dialog
    .getByRole("status")
    .filter({ hasText: "9 cover slots" })
    .waitFor();
  await button(dialog, "Undo").click();
  await button(dialog, "Save layout").click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await cells(page).count(), 6);
  const first = await collageOptions(page);
  await openLayouts(page);
  const list = gallery(page);
  const firstCard = list.getByRole("option", {
    name: "My feature (custom)",
    exact: true,
  });
  assert.equal(await list.getByRole("option").count(), 6);
  assert.equal(await firstCard.locator("svg rect").count(), 6);
  assert.equal(await firstCard.getAttribute("aria-selected"), "true");
  await page.keyboard.press("Escape");
  assert.equal(first.customLayouts[0].name, "My feature");
  assert.deepEqual(first.items, original);
  await button(page, "Edit layout").click();
  await dialog.getByRole("textbox", { name: "Layout name" }).fill("Cancelled");
  await button(dialog, "Reset grid").click();
  await page.keyboard.press("Escape");
  assert.deepEqual(await collageOptions(page), first);
  await button(page, "Create layout").click();
  await dialog
    .getByRole("textbox", { name: "Layout name" })
    .fill("Second layout");
  await chooseLayoutDimension(page, "Rows", "2");
  await button(dialog, "Save layout").click();
  const second = await collageOptions(page);
  assert.equal(second.customLayouts.length, 2);
  assert.notEqual(second.customLayouts[0].id, second.customLayouts[1].id);
  await openLayouts(page);
  assert.equal(await list.getByRole("option").count(), 7);
  assert.equal(await firstCard.getAttribute("aria-selected"), "false");
  // Preview cards are also usable with the keyboard.
  await filter(page).fill("my FEATURE");
  assert.equal(await list.getByRole("option").count(), 1);
  await filter(page).press("ArrowDown");
  await filter(page).press("Enter");
  await list.waitFor({ state: "hidden" });
  assert.equal((await collageOptions(page)).layout, first.layout);
  assert.equal(await cells(page).count(), 6);
  await page.reload();
  await button(page, "Edit layout").waitFor();
  assert.equal((await collageOptions(page)).layout, first.layout);
  await button(page, "Delete layout").click();
  await openLayouts(page);
  assert.equal(await firstCard.count(), 0);
  assert.equal(await list.getByRole("option").count(), 6);
  await page.keyboard.press("Escape");
  assert.equal((await collageOptions(page)).layout, "grid");
  assert.deepEqual((await collageOptions(page)).items, original);
});

test("creator fits mobile and supports keyboard selection and resizing", async (t) => {
  const page = await openEditor(browser, t, { width: 375, height: 667 });
  await button(page, "Options").click();
  await button(page, "Create layout").click();
  const dialog = creator(page);
  const bounds = await dialog.boundingBox();
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 375);
  const saveBounds = await button(dialog, "Save layout").boundingBox();
  assert.ok(
    saveBounds.y >= bounds.y &&
      saveBounds.y + saveBounds.height <= bounds.y + bounds.height &&
      saveBounds.y + saveBounds.height <= 667,
  );
  await dialog.getByRole("textbox", { name: "Layout name" }).fill("Mobile");
  await gridCell(dialog, 1, 1).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await button(dialog, "Merge selection").click();
  await dialog
    .getByRole("status")
    .filter({ hasText: "6 cover slots" })
    .waitFor();
  await chooseLayoutDimension(page, "Rows", "10");
  await chooseLayoutDimension(page, "Columns", "1");
  const tallGrid = await dialog
    .getByRole("group", { name: "Layout grid" })
    .boundingBox();
  assert.ok(tallGrid.height <= 361);
  const rowsSelect = button(dialog, /Rows$/);
  await rowsSelect.focus();
  await rowsSelect.press("ArrowDown");
  await page.getByRole("listbox").waitFor();
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await page.getByRole("listbox").waitFor({ state: "hidden" });
  assert.equal(await rowsSelect.innerText(), "1");
  await chooseLayoutDimension(page, "Columns", "1");
  await button(dialog, "Save layout").click();
  await dialog.waitFor({ state: "hidden" });
  await button(page, "Chart").click();
  assert.equal(await cells(page).count(), 1);
});

test("custom layouts survive chart export/import and render in PNG downloads", async (t) => {
  const page = await openEditor(browser, t);
  await button(page, "Create layout").click();
  const dialog = creator(page);
  await dialog
    .getByRole("textbox", { name: "Layout name" })
    .fill("Export layout");
  await gridCell(dialog, 1, 1).click();
  await gridCell(dialog, 2, 2).click();
  await button(dialog, "Merge selection").click();
  await button(dialog, "Save layout").click();
  await dialog.waitFor({ state: "hidden" });
  const expected = await collageOptions(page);
  await button(page, "Import/Export").click();
  await page
    .getByRole("menuitem", { name: "Export chart", exact: true })
    .click();
  const exportDialog = page.getByRole("dialog");
  await exportDialog.waitFor();
  const [exported] = await Promise.all([
    page.waitForEvent("download"),
    button(exportDialog, "Export").click(),
  ]);
  const json = JSON.parse(await readFile(await exported.path(), "utf8"));
  assert.deepEqual(json.options, expected);
  await page
    .locator('input[type="file"][accept="application/json"]')
    .setInputFiles({
      name: "custom-chart.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(json)),
    });
  await page
    .getByText('Chart "Evening albums" imported successfully!', { exact: true })
    .waitFor();
  assert.equal(await cells(page).count(), 6);
  const imported = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("charts")).state;
    return data.charts.find((chart) => chart.id === data.selectedChartId)
      .options;
  });
  assert.deepEqual(imported, expected);
  const downloaded = page.waitForEvent("download");
  await button(page, "Download").click();
  const png = await readFile(await (await downloaded).path());
  assert.equal(png.subarray(1, 4).toString(), "PNG");
  assert.equal(png.readUInt32BE(16), 1024);
  assert.equal(png.readUInt32BE(20), 1024);
});

test("searchable layout select filters names, clears empty results and restores focus", async (t) => {
  const page = await openEditor(browser, t);
  const before = await collageOptions(page);
  await openLayouts(page);
  assert.equal(
    await filter(page).evaluate((node) => node === document.activeElement),
    true,
  );
  assert.equal(await layoutTrigger(page).getAttribute("aria-expanded"), "true");
  await filter(page).fill("  mOsA  ");
  assert.equal(await gallery(page).getByRole("option").count(), 1);
  await gallery(page)
    .getByRole("option", { name: "Mosaic", exact: true })
    .waitFor();
  assert.deepEqual(await collageOptions(page), before);
  await filter(page).fill("no matching layout");
  await page
    .getByRole("status")
    .filter({ hasText: "No layouts match your search." })
    .waitFor();
  await button(page, "Clear layout filter").click();
  assert.equal(await filter(page).inputValue(), "");
  assert.equal(await gallery(page).getByRole("option").count(), 5);
  await filter(page).fill("FEATURED");
  await filter(page).press("ArrowDown");
  await filter(page).press("Enter");
  await gallery(page).waitFor({ state: "hidden" });
  assert.equal((await collageOptions(page)).layout, "featured");
  // React Aria restores focus after the popover has unmounted.
  await page.waitForFunction(
    (node) => node === document.activeElement,
    await layoutTrigger(page).elementHandle(),
  );
  assert.match(await layoutTrigger(page).innerText(), /Featured/);
  await openLayouts(page);
  assert.equal(await filter(page).inputValue(), "");
  assert.equal(await gallery(page).getByRole("option").count(), 5);
  await page.keyboard.press("Escape");
  await gallery(page).waitFor({ state: "hidden" });
  // React Aria restores focus after the popover has unmounted.
  await page.waitForFunction(
    (node) => node === document.activeElement,
    await layoutTrigger(page).elementHandle(),
  );
  assert.equal((await collageOptions(page)).layout, "featured");
});

test("layout select fits mobile and filters custom names without accents", async (t) => {
  const page = await openEditor(browser, t, { width: 375, height: 667 });
  await button(page, "Options").click();
  await button(page, "Create layout").click();
  const dialog = creator(page);
  await dialog
    .getByRole("textbox", { name: "Layout name" })
    .fill("Café collection");
  await button(dialog, "Save layout").click();
  await dialog.waitFor({ state: "hidden" });
  await openLayouts(page);
  assert.equal(
    await filter(page).evaluate((node) => node === document.activeElement),
    false,
  );
  const bounds = await gallery(page).boundingBox();
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 375);
  assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= 667);
  await filter(page).fill("cafe");
  assert.equal(await gallery(page).getByRole("option").count(), 1);
  const custom = gallery(page).getByRole("option", {
    name: "Café collection (custom)",
    exact: true,
  });
  assert.equal(await custom.locator("svg rect").count(), 9);
  assert.equal(await custom.getAttribute("aria-selected"), "true");
  await button(page, "Clear layout filter").click();
  await gallery(page)
    .getByRole("option", { name: "Mosaic", exact: true })
    .click();
  await gallery(page).waitFor({ state: "hidden" });
  assert.equal((await collageOptions(page)).layout, "mosaic");
});

test("layout select stays readable on narrow screens, caps wide or long-name widths, and creates layouts from the menu", async (t) => {
  const page = await openEditor(browser, t, { width: 900, height: 800 });
  const menu = page.getByRole("dialog", {
    name: "Collage layout",
    exact: true,
  });
  const triggerBounds = await layoutTrigger(page).boundingBox();
  await openLayouts(page);
  const narrowDesktopMenu = await menu.boundingBox();
  assert.ok(narrowDesktopMenu.width > triggerBounds.width);
  assert.ok(narrowDesktopMenu.width >= 300 && narrowDesktopMenu.width <= 385);
  assert.ok(
    narrowDesktopMenu.x >= 0 &&
      narrowDesktopMenu.x + narrowDesktopMenu.width <= 900,
  );
  const optionBounds = await gallery(page)
    .getByRole("option", { name: "Centerpiece", exact: true })
    .boundingBox();
  assert.ok(optionBounds.width >= 120);

  // Create a custom layout with an 80-character unbroken name from inside the menu.
  const longName = "A".repeat(80);
  await gallery(page).getByRole("option", { name: "Create layout", exact: true }).click();
  await menu.waitFor({ state: "hidden" });
  const dialog = creator(page);
  await dialog.waitFor();
  await dialog.getByRole("textbox", { name: "Layout name" }).fill(longName);
  await button(dialog, "Save layout").click();
  await dialog.waitFor({ state: "hidden" });

  await openLayouts(page);
  const longNameMenu = await menu.boundingBox();
  assert.ok(longNameMenu.width >= 300 && longNameMenu.width <= 385);
  const longOption = gallery(page).getByRole("option", {
    name: `${longName} (custom)`,
    exact: true,
  });
  const longOptionBounds = await longOption.boundingBox();
  assert.ok(longOptionBounds.width <= 192);
  const overflows = await longOption.evaluate(
    (node) => node.scrollWidth > node.clientWidth + 1,
  );
  assert.equal(overflows, false);
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });

  // On very narrow mobile screens, the menu still stays inside the viewport.
  await page.setViewportSize({ width: 320, height: 667 });
  await button(page, "Options").click();
  await openLayouts(page);
  const mobileMenu = await menu.boundingBox();
  assert.ok(mobileMenu.x >= 0 && mobileMenu.x + mobileMenu.width <= 320);
  assert.equal(
    await gallery(page)
      .getByRole("option", { name: "Create layout", exact: true })
      .isVisible(),
    true,
  );
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });

  // On very wide screens, the menu respects its maximum width.
  await page.setViewportSize({ width: 2560, height: 900 });
  await openLayouts(page);
  const wideMenu = await menu.boundingBox();
  assert.ok(wideMenu.width <= 385);
  await page.keyboard.press("Escape");
});
