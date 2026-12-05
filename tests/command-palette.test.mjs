// Run against a running Topchart instance, as with keyboard-moves.test.mjs.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright-core";

const origin = process.env.TOPCHART_URL || "http://localhost:4000";
let browser;

before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE,
  });
});
after(async () => browser?.close());

async function openEditor(t, viewport = { width: 1280, height: 800 }) {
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

const search = (page) =>
  page.getByRole("searchbox", { name: "Search commands" });
async function openPalette(page) {
  await page.locator("[data-chart-preview]").waitFor();
  await page.keyboard.press("Control+k");
  await search(page).waitFor();
}
const commands = (page) => page.locator('[role="menuitem"][data-key]');
const selectedId = (page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem("charts")).state.selectedChartId,
  );

test("generic command UI groups and runs chart commands with the keyboard", async (t) => {
  const page = await openEditor(t);
  assert.equal(
    await page
      .getByRole("button", { name: "Open command palette", exact: true })
      .count(),
    0,
  );
  const previousFocus = page.getByRole("button", {
    name: "Download",
    exact: true,
  });
  await previousFocus.focus();
  await openPalette(page);
  const dialog = page.getByRole("dialog", {
    name: "Command palette",
    exact: true,
  });
  await dialog.waitFor();
  await page
    .getByRole("group", { name: "Switch chart", exact: true })
    .waitFor();
  assert.equal(
    await search(page).evaluate((input) => document.activeElement === input),
    true,
  );
  assert.equal(await commands(page).count(), 9);
  await search(page).fill("  TIER  ");
  await page
    .getByRole("menuitem", { name: "Switch to Favorite artists", exact: true })
    .waitFor();
  assert.equal(await commands(page).count(), 1);
  await search(page).press("Enter");
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await selectedId(page), "artists");
  assert.equal(
    await previousFocus.evaluate((button) => document.activeElement === button),
    true,
  );
  await page.reload();
  await openPalette(page);
  await page
    .getByRole("menuitem", {
      name: /Switch to Favorite artists.*Current/,
    })
    .locator('[aria-hidden="true"]', { hasText: "Current" })
    .waitFor();
  assert.equal(await selectedId(page), "artists");
});

test("command search matches action keywords and accents, and handles no results", async (t) => {
  const page = await openEditor(t);
  await openPalette(page);
  await search(page).fill("switch");
  assert.equal(await commands(page).count(), 3);
  await search(page).fill("CAFE");
  await page
    .getByRole("menuitem", { name: "Switch to Café favorites", exact: true })
    .waitFor();
  assert.equal(await commands(page).count(), 1);
  await search(page).fill("no-such-command");
  await page
    .getByText("No commands found. Try another search.", { exact: true })
    .waitFor();
  assert.equal(await commands(page).count(), 0);
  await search(page).press("Enter");
  assert.equal(await selectedId(page), "evening");
  await search(page).press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await openPalette(page);
  assert.equal(await search(page).inputValue(), "");
});

test("palette shortcuts and single-click actions work on a mobile layout", async (t) => {
  const page = await openEditor(t, { width: 390, height: 844 });
  await page.keyboard.press("Control+k");
  await search(page).waitFor();
  await search(page).press("ArrowDown");
  assert.equal(await selectedId(page), "evening");
  await search(page).press("Meta+k");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await openPalette(page);
  await page
    .getByRole("menuitem", { name: "Switch to Café favorites", exact: true })
    .click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal(await selectedId(page), "cafe");
});

test("theme command toggles dark mode and persists the existing setting", async (t) => {
  const page = await openEditor(t);
  await page.waitForFunction(() =>
    document.documentElement.classList.contains("dark"),
  );
  await openPalette(page);
  await search(page).fill("theme");
  const toggle = page.getByRole("menuitem", { name: /Toggle dark mode/ });
  await toggle.waitFor();
  assert.equal(await commands(page).count(), 1);
  assert.match(await toggle.innerText(), /Use the light theme/);
  await search(page).press("Enter");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.waitForFunction(
    () => !document.documentElement.classList.contains("dark"),
  );
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("settings")).state.darkMode,
    ),
    false,
  );
  assert.equal(await selectedId(page), "evening");

  await page.reload();
  await openPalette(page);
  assert.equal(
    await page.evaluate(() =>
      document.documentElement.classList.contains("dark"),
    ),
    false,
  );
  await search(page).fill("dark mode");
  await toggle.waitFor();
  assert.match(await toggle.innerText(), /Use the dark theme/);
  await toggle.click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.waitForFunction(() =>
    document.documentElement.classList.contains("dark"),
  );
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("settings")).state.darkMode,
    ),
    true,
  );
  assert.equal(await selectedId(page), "evening");
});

const collageOptions = (page, chartId = "evening") =>
  page.evaluate(
    (id) =>
      JSON.parse(localStorage.getItem("charts")).state.charts.find(
        (chart) => chart.id === id,
      ).options,
    chartId,
  );
const collageCommand = (page, label) =>
  page.getByRole("menuitem", { name: new RegExp(`^${label}\\s*,`) });

test("collage commands update the options panel, persist, and leave other charts alone", async (t) => {
  const page = await openEditor(t);
  const otherOptions = await collageOptions(page, "cafe");
  const toggles = [
    ["showChartTitle", "Toggle chart title", "Show chart title"],
    ["showTitles", "Toggle album titles", "Show album titles"],
    [
      "positionTitlesBelowCover",
      "Toggle album titles below cover",
      "Position album titles below cover",
    ],
    [
      "positionTitlesBelowCover",
      "Toggle album titles below cover",
      "Position album titles below cover",
    ],
    [
      "allowEditingTitles",
      "Toggle album title editing",
      "Allow editing titles",
    ],
    ["groupTitles", "Toggle grouped album titles", "Group titles"],
  ];
  for (const [property, label, switchLabel] of toggles) {
    const before = (await collageOptions(page))[property];
    await openPalette(page);
    await search(page).fill(label);
    const command = collageCommand(page, label);
    await command.waitFor();
    assert.equal(await command.getAttribute("aria-disabled"), null);
    assert.match(
      await command.innerText(),
      new RegExp(`\\b${before ? "On" : "Off"}\\b`),
    );
    await command.click();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    assert.equal((await collageOptions(page))[property], !before);
    assert.equal(
      await page
        .getByRole("switch", { name: switchLabel, exact: true })
        .isChecked(),
      !before,
    );
  }
  const changedOptions = await collageOptions(page);
  await page.reload();
  await page.locator("[data-chart-preview]").waitFor();
  assert.deepEqual(await collageOptions(page), changedOptions);
  assert.deepEqual(await collageOptions(page, "cafe"), otherOptions);
  assert.equal(await selectedId(page), "evening");
});

test("collage commands respect album-title dependencies and track sidebar changes", async (t) => {
  const page = await openEditor(t);
  const dependentLabels = [
    "Toggle album titles below cover",
    "Toggle album title editing",
    "Toggle grouped album titles",
  ];
  await openPalette(page);
  for (const label of dependentLabels) {
    assert.equal(
      await collageCommand(page, label).getAttribute("aria-disabled"),
      "true",
    );
    assert.match(
      await collageCommand(page, label).innerText(),
      /Show album titles to use this setting/,
    );
  }
  await search(page).fill("Toggle album title editing");
  await search(page).press("Enter");
  assert.equal((await collageOptions(page)).allowEditingTitles, false);
  assert.equal(await search(page).isVisible(), true);
  await search(page).press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });

  await page
    .getByRole("switch", { name: "Show album titles", exact: true })
    .press("Space");
  await openPalette(page);
  for (const label of dependentLabels) {
    assert.equal(
      await collageCommand(page, label).getAttribute("aria-disabled"),
      null,
    );
  }
  await search(page).fill("Toggle album titles below cover");
  await search(page).press("Enter");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal((await collageOptions(page)).positionTitlesBelowCover, true);
  await openPalette(page);
  assert.equal(
    await collageCommand(page, "Toggle grouped album titles").getAttribute(
      "aria-disabled",
    ),
    "true",
  );
  assert.equal(
    await collageCommand(page, "Toggle album title editing").getAttribute(
      "aria-disabled",
    ),
    null,
  );
});

test("collage commands follow the selected chart type", async (t) => {
  const page = await openEditor(t);
  await openPalette(page);
  const group = page.getByRole("group", {
    name: "Collage options",
    exact: true,
  });
  assert.equal(await group.getByRole("menuitem").count(), 5);
  await page
    .getByRole("menuitem", { name: "Switch to Favorite artists", exact: true })
    .click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await openPalette(page);
  assert.equal(await group.count(), 0);
  await page
    .getByRole("menuitem", { name: "Switch to Café favorites", exact: true })
    .click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await openPalette(page);
  assert.equal(await group.getByRole("menuitem").count(), 5);
  assert.match(
    await collageCommand(page, "Toggle chart title").innerText(),
    /Off/,
  );
});

test("wrap rows command follows the tier list, persists, and stays in sync with the sidebar", async (t) => {
  const page = await openEditor(t);
  const collageBefore = await collageOptions(page);
  await openPalette(page);
  const wrap = page.getByRole("menuitem", { name: /^Toggle wrap rows/ });
  assert.equal(await wrap.count(), 0);
  await page
    .getByRole("menuitem", { name: "Switch to Favorite artists", exact: true })
    .click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await openPalette(page);
  await page
    .getByRole("group", { name: "Tier list options", exact: true })
    .waitFor();
  assert.match(await wrap.innerText(), /On/);
  await search(page).fill("wrap rows");
  await search(page).press("Enter");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal((await collageOptions(page, "artists")).wrapRows, false);
  assert.equal(
    await page
      .getByRole("switch", { name: "Wrap rows", exact: true })
      .isChecked(),
    false,
  );
  assert.deepEqual(await collageOptions(page), collageBefore);

  await page.reload();
  await openPalette(page);
  assert.match(await wrap.innerText(), /Off/);
  await wrap.click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal((await collageOptions(page, "artists")).wrapRows, true);
  assert.equal(
    await page
      .getByRole("switch", { name: "Wrap rows", exact: true })
      .isChecked(),
    true,
  );
  await page
    .getByRole("switch", { name: "Wrap rows", exact: true })
    .press("Space");
  await openPalette(page);
  assert.match(await wrap.innerText(), /Off/);
  await page
    .getByRole("menuitem", { name: "Switch to Café favorites", exact: true })
    .click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await openPalette(page);
  assert.equal(await wrap.count(), 0);
});

test("wrap rows command treats a missing saved option as enabled", async (t) => {
  const page = await openEditor(t);
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("charts"));
    delete data.state.charts.find((chart) => chart.id === "artists").options
      .wrapRows;
    data.state.selectedChartId = "artists";
    localStorage.setItem("charts", JSON.stringify(data));
  });
  await page.reload();
  await openPalette(page);
  await search(page).fill("wrap rows");
  assert.match(
    await page.getByRole("menuitem", { name: /^Toggle wrap rows/ }).innerText(),
    /On/,
  );
  await search(page).press("Enter");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal((await collageOptions(page, "artists")).wrapRows, false);
});
