import assert from "node:assert/strict";
const origin = process.env.TOPCHART_URL || "http://localhost:4000";

export async function openEditor(
  browser,
  t,
  viewport = { width: 1280, height: 800 },
) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.goto(origin);
  await page.locator("[data-chart-preview]").waitFor();
  // Persist a chart with the application's defaults before making test variants.
  await page
    .getByRole("button", { name: "Add new chart", exact: true })
    .click();
  await page.getByRole("button", { name: "Create chart", exact: true }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("charts"));
    const chart = data.state.charts[0];
    data.state.charts = [
      { ...chart, id: "evening", title: "Evening albums" },
      { ...chart, id: "cafe", title: "Café favorites" },
      {
        id: "artists",
        title: "Favorite artists",
        type: "tier-list",
        options: {
          wrapRows: true,
          tiers: [{ id: "s", label: "S", color: "#ff7777", items: [] }],
        },
      },
    ];
    data.state.selectedChartId = "evening";
    localStorage.setItem("charts", JSON.stringify(data));
  });
  await page.reload();
  await page.locator("[data-chart-preview]").waitFor();
  await page.setViewportSize(viewport);
  return page;
}

export const search = (page) =>
  page.getByRole("searchbox", { name: "Search commands" });
export async function openPalette(page) {
  await page.locator("[data-chart-preview]").waitFor();
  await page.keyboard.press("Control+k");
  await search(page).waitFor();
}
export const commands = (page) => page.locator('[role="menuitem"][data-key]');
export const selectedId = (page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem("charts")).state.selectedChartId,
  );

export const collageOptions = (page, chartId = "evening") =>
  page.evaluate(
    (id) =>
      JSON.parse(localStorage.getItem("charts")).state.charts.find(
        (chart) => chart.id === id,
      ).options,
    chartId,
  );

export async function chooseLayoutDimension(page, name, value) {
  await page
    .getByRole("dialog", { name: "Layout creator", exact: true })
    .getByRole("button", { name: new RegExp(`${name}$`) })
    .click();
  const list = page.getByRole("listbox");
  assert.equal(await list.getByRole("option").count(), 10);
  await list.getByRole("option", { name: value, exact: true }).click();
  await list.waitFor({ state: "hidden" });
}
