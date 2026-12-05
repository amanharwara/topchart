// Run against a running Topchart instance, as with keyboard-moves.test.mjs.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright-core";

import {
  openEditor as openEditorPage,
  search,
  openPalette,
  commands,
  selectedId,
  collageOptions,
} from "./helpers/commandPalette.mjs";
let browser;

before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE,
  });
});
after(async () => browser?.close());

const openEditor = (t, viewport) => openEditorPage(browser, t, viewport);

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
  assert.equal(await commands(page).count(), 23);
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
  assert.equal(await commands(page).count(), 6);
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

test("cover art tab commands switch panels and track manual tab changes", async (t) => {
  const page = await openEditor(t);
  const palette = page.getByRole("dialog", {
    name: "Command palette",
    exact: true,
  });
  const tabCommand = (tab) =>
    page.getByRole("menuitem", {
      name: new RegExp(`^Switch to ${tab} tab`),
    });
  const waitForFocus = (locator) =>
    locator.and(page.locator(":focus")).waitFor();
  const musicSearch = page.getByPlaceholder("Search for music...");
  const imageLink = page.getByRole("textbox", { name: "Image link:" });
  const uploadButton = page.getByRole("button", {
    name: /Click to browse images/,
  });

  await openPalette(page);
  assert.match(await tabCommand("Search").innerText(), /Current/);
  await tabCommand("Search").click();
  await palette.waitFor({ state: "hidden" });
  await waitForFocus(musicSearch);
  await page.keyboard.type("Brian Eno");
  assert.equal(await musicSearch.inputValue(), "Brian Eno");

  await openPalette(page);
  await search(page).fill("Switch to Link tab");
  await search(page).press("Enter");
  await palette.waitFor({ state: "hidden" });
  await waitForFocus(imageLink);

  await openPalette(page);
  assert.match(await tabCommand("Link").innerText(), /Current/);
  await tabCommand("Upload").click();
  await palette.waitFor({ state: "hidden" });
  await waitForFocus(uploadButton);

  await openPalette(page);
  assert.match(await tabCommand("Upload").innerText(), /Current/);
  await search(page).fill("Switch to Search tab");
  await search(page).press("Enter");
  await palette.waitFor({ state: "hidden" });
  await waitForFocus(musicSearch);

  await page.getByRole("button", { name: "Link", exact: true }).click();
  await openPalette(page);
  assert.match(await tabCommand("Link").innerText(), /Current/);
  assert.doesNotMatch(await tabCommand("Search").innerText(), /Current/);
  await tabCommand("Link").click();
  await palette.waitFor({ state: "hidden" });
  await waitForFocus(imageLink);
  assert.equal(await selectedId(page), "evening");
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
  assert.equal(await group.getByRole("menuitem").count(), 16);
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
  assert.equal(await group.getByRole("menuitem").count(), 16);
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
