import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { chromium } from "playwright-core";
import { openEditor, collageOptions } from "./helpers/commandPalette.mjs";

let browser;
before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE,
  });
});
after(async () => browser?.close());
const button = (page, name) => page.getByRole("button", { name, exact: true });
const trigger = (page) => page.getByRole("button", { name: /Collage layout$/ });
const list = (page) =>
  page
    .getByRole("dialog", { name: "Collage layout", exact: true })
    .getByRole("listbox");
const filter = (page) =>
  page.getByRole("searchbox", { name: "Filter layouts by name", exact: true });
const option = (scope, name) =>
  scope.getByRole("option", { name, exact: true });
async function openLayouts(page) {
  await trigger(page).click();
  await list(page).waitFor();
}
async function choose(page, name) {
  await openLayouts(page);
  await option(list(page), name).click();
  await list(page).waitFor({ state: "hidden" });
}
async function closeLayouts(page) {
  await button(page, "Clear layout filter")
    .isVisible()
    .then(async (visible) => {
      if (visible) await button(page, "Clear layout filter").click();
    });
  await page.keyboard.press("Escape");
  await list(page).waitFor({ state: "hidden" });
}
const currentChart = (page) =>
  page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem("charts")).state;
    return state.charts.find((chart) => chart.id === state.selectedChartId);
  });
const allCharts = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("charts")).state.charts);
async function createChart(page) {
  await button(page, "Add new chart").click();
  await button(page, "Create chart").click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  return currentChart(page);
}

test("favourites are separate keyboard controls, grouped first, filtered, and persisted", async (t) => {
  const page = await openEditor(browser, t);
  await openLayouts(page);
  assert.equal(
    await list(page)
      .getByRole("group", { name: "Favourites", exact: true })
      .count(),
    0,
  );
  await closeLayouts(page);
  const original = await collageOptions(page);
  const favouriteGrid = button(page, "Favourite Grid");
  assert.equal((await favouriteGrid.innerText()).trim(), "Favourite");
  const defaultGrid = button(page, "Set Grid as default layout");
  assert.equal(
    await favouriteGrid.evaluate(
      (fav, def) =>
        Boolean(fav.compareDocumentPosition(def) & Node.DOCUMENT_POSITION_FOLLOWING),
      await defaultGrid.elementHandle(),
    ),
    true,
  );
  await favouriteGrid.focus();
  await favouriteGrid.press("Space");
  assert.equal(await favouriteGrid.getAttribute("aria-pressed"), "true");
  assert.deepEqual(await collageOptions(page), original);
  assert.equal(
    await favouriteGrid.evaluate((node) => node === document.activeElement),
    true,
  );
  await openLayouts(page);
  const favourites = list(page).getByRole("group", {
    name: "Favourites",
    exact: true,
  });
  await option(favourites, "Grid").waitFor();
  assert.equal(await list(page).getByRole("option").count(), 5);
  assert.equal(await list(page).locator('[role="option"] button').count(), 0);
  assert.match(
    (await list(page).getByRole("group").first().getAttribute("aria-label")) ??
      (await list(page).getByRole("group").first().innerText()),
    /Favourites/,
  );
  await filter(page).fill("mosaic");
  assert.equal(await list(page).getByRole("option").count(), 1);
  assert.equal(await favourites.count(), 0);
  await option(list(page), "Mosaic").click();
  await button(page, "Favourite Mosaic").press("Enter");
  const beforeDefault = await collageOptions(page);
  await openLayouts(page);
  assert.equal(await favourites.getByRole("option").count(), 2);
  assert.equal(await list(page).getByRole("option").count(), 5);
  await filter(page).fill("grid");
  await filter(page).press("ArrowDown");
  await filter(page).press("Enter");
  await list(page).waitFor({ state: "hidden" });
  assert.equal((await collageOptions(page)).layout, "grid");
  await page.reload();
  await favouriteGrid.waitFor();
  assert.equal(await favouriteGrid.getAttribute("aria-pressed"), "true");
  await favouriteGrid.press("Space");
  await choose(page, "Mosaic");
  await button(page, "Favourite Mosaic").press("Space");
  await openLayouts(page);
  assert.equal(await favourites.count(), 0);
  assert.equal(await list(page).getByRole("option").count(), 5);
  await closeLayouts(page);
  assert.deepEqual((await collageOptions(page)).items, beforeDefault.items);
});

test("preset defaults persist and apply to new charts without changing saved charts", async (t) => {
  const page = await openEditor(browser, t);
  assert.equal(
    await button(page, "Set Grid as default layout").isDisabled(),
    true,
  );
  await choose(page, "Mosaic");
  const before = await allCharts(page);
  await button(page, "Set Mosaic as default layout").click();
  assert.deepEqual(await allCharts(page), before);
  await page
    .getByRole("status")
    .filter({
      hasText: "Mosaic is now the default layout for new collage charts.",
    })
    .waitFor();
  await openLayouts(page);
  await option(list(page), "Mosaic")
    .getByText("Default", { exact: true })
    .waitFor();
  assert.equal(
    await option(list(page), "Grid")
      .getByText("Default", { exact: true })
      .count(),
    0,
  );
  await closeLayouts(page);
  const created = await createChart(page);
  assert.equal(created.options.layout, "mosaic");
  assert.equal(created.options.rows, 4);
  assert.equal(created.options.columns, 4);
  assert.ok(created.options.items.every((item) => !item.image && !item.title));
  for (const chart of before)
    assert.deepEqual(
      (await allCharts(page)).find((saved) => saved.id === chart.id),
      chart,
    );
  await page.reload();
  await trigger(page).waitFor();
  assert.equal((await createChart(page)).options.layout, "mosaic");
  await choose(page, "Grid");
  await button(page, "Set Grid as default layout").click();
  assert.equal((await createChart(page)).options.layout, "grid");
});

test("custom defaults copy geometry and stay in sync with edits; deletion resets preferences", async (t) => {
  const page = await openEditor(browser, t);
  await button(page, "Create layout").click();
  const dialog = page.getByRole("dialog", {
    name: "Layout creator",
    exact: true,
  });
  await dialog
    .getByRole("textbox", { name: "Layout name" })
    .fill("Custom default");
  await dialog.getByRole("button", { name: /^Row 1, column 1,/ }).click();
  await dialog.getByRole("button", { name: /^Row 2, column 2,/ }).click();
  await button(dialog, "Merge selection").click();
  await button(dialog, "Save layout").click();
  await dialog.waitFor({ state: "hidden" });
  await button(page, "Favourite Custom default").click();
  await button(page, "Set Custom default as default layout").click();
  const original = await currentChart(page);
  const layout = original.options.customLayouts[0];
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("charts"));
    data.state.charts.find(
      (chart) => chart.id === data.state.selectedChartId,
    ).options.items[0].title = "Saved album";
    localStorage.setItem("charts", JSON.stringify(data));
  });
  await page.reload();
  await trigger(page).waitFor();
  const copy = await createChart(page);
  assert.deepEqual(copy.options.customLayouts, [layout]);
  assert.equal(copy.options.layout, layout.id);
  assert.ok(copy.options.items.every((item) => !item.image && !item.title));
  await button(page, "Edit layout").click();
  await dialog
    .getByRole("textbox", { name: "Layout name" })
    .fill("Updated default");
  await dialog
    .getByRole("combobox", { name: "Rows", exact: true })
    .selectOption("2");
  await button(dialog, "Save layout").click();
  await dialog.waitFor({ state: "hidden" });
  const updated = (await currentChart(page)).options.customLayouts[0];
  const next = await createChart(page);
  assert.deepEqual(next.options.customLayouts, [updated]);
  assert.equal(next.options.rows, 2);
  const source = (await allCharts(page)).find(
    (chart) => chart.id === original.id,
  );
  assert.deepEqual(source.options.customLayouts, [layout]);
  assert.equal(source.options.items[0].title, "Saved album");
  await button(page, "Delete layout").click();
  const preferences = await page.evaluate(
    () => JSON.parse(localStorage.getItem("collage-layout-preferences")).state,
  );
  assert.deepEqual(preferences.defaultLayout, { id: "grid" });
  assert.deepEqual(preferences.favouriteIds, []);
  assert.equal((await createChart(page)).options.layout, "grid");
});

test("favourites and default controls fit mobile and announce their state", async (t) => {
  const page = await openEditor(browser, t, { width: 375, height: 667 });
  await button(page, "Options").click();
  await choose(page, "Featured");
  const favourite = button(page, "Favourite Featured");
  await favourite.press("Space");
  assert.equal(await favourite.getAttribute("aria-pressed"), "true");
  await button(page, "Set Featured as default layout").press("Enter");
  await openLayouts(page);
  const favourites = list(page).getByRole("group", {
    name: "Favourites",
    exact: true,
  });
  const selected = option(favourites, "Featured");
  await selected.getByText("Default", { exact: true }).waitFor();
  const description = await selected.getAttribute("aria-describedby");
  assert.ok(description);
  assert.match(
    await page.locator(`[id="${description}"]`).textContent(),
    /Favourite layout.*Default for new collage charts/,
  );
  const bounds = await list(page).boundingBox();
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 375);
  assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= 667);
});
