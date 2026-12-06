// Run against a running Topchart instance. Install a browser with yarn playwright-core install chromium.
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

const item = (id) => ({ id, title: id, image: null });
function tierList(rows) {
  return {
    type: "tier-list",
    options: {
      tiers: rows.map((items, i) => ({
        id: `tier-${i}`,
        label: `Tier ${i + 1}`,
        color: "#ffbf7f",
        items: items.map(item),
      })),
    },
  };
}

function collage(rows, columns) {
  return {
    type: "musicCollage",
    options: {
      rows,
      columns,
      items: Array.from({ length: 100 }, (_, i) => item(`Cover ${i + 1}`)),
      gap: "small",
      padding: "small",
      showChartTitle: false,
      backgroundType: "color",
      backgroundColor: "#000000",
      backgroundImage: "",
      fontStyle: "sans",
      fontFamily: "Inter",
      foregroundColor: "#ffffff",
      showTitles: false,
      positionTitlesBelowCover: false,
      allowEditingTitles: false,
      groupTitles: true,
      imageFit: "cover",
    },
  };
}

async function openEditor(
  t,
  chart,
  viewport = { width: 1440, height: 900 },
  browserOptions = {},
) {
  const page = await browser.newPage({ viewport, ...browserOptions });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.addInitScript((chart) => {
    if (localStorage.getItem("charts")) return;
    localStorage.setItem(
      "charts",
      JSON.stringify({
        version: 2,
        state: {
          selectedChartId: "test",
          charts: [{ ...chart, id: "test", title: "Keyboard test" }],
        },
      }),
    );
  }, chart);
  await page.goto(origin);
  await page.locator("[data-chart-preview]").waitFor();
  return page;
}

const savedOptions = (page) =>
  page.evaluate(() => JSON.parse(localStorage.charts).state.charts[0].options);
const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const arrow = { L: "ArrowLeft", R: "ArrowRight", U: "ArrowUp", D: "ArrowDown" };
const coverRects = (page) =>
  page.locator('[aria-roledescription="sortable"]').evaluateAll((nodes) =>
    nodes.map((node) => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return { title: node.getAttribute("aria-label"), x, y, width, height };
    }),
  );
const effectiveOpacity = (node) => {
  let opacity = 1;
  for (let element = node; element; element = element.parentElement)
    opacity *= Number(getComputedStyle(element).opacity);
  return opacity;
};

async function touchDrag(page, source, destination, moveMode, isTier) {
  await source.scrollIntoViewIfNeeded();
  const from = await source.boundingBox();
  const session = await page.context().newCDPSession(page);
  try {
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: from.x + 12, y: from.y + 12 }],
    });
    await page.locator("[data-drag-source]").waitFor();
    const control = page.getByRole("switch", {
      name: "Move mode",
      exact: true,
    });
    assert.equal(await control.isDisabled(), true);
    const to = await destination.boundingBox();
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: to.x + 20, y: to.y + 20 }],
    });
    if (!moveMode) await page.locator("[data-swap-target]").waitFor();
    else if (isTier) await page.locator("[data-tier-insertion]").waitFor();
    else
      await page.waitForFunction(
        (node) => node.classList.contains("ring-blue-700"),
        await destination.elementHandle(),
      );
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await page.locator("[data-drag-source]").waitFor({ state: "detached" });
    assert.equal(await control.isDisabled(), false);
  } finally {
    await session.detach();
  }
}

test(
  "floating drag mode tooltip opens on touch hold without toggling",
  { skip: engine !== chromium },
  async (t) => {
    const page = await openEditor(
      t,
      collage(2, 2),
      { width: 390, height: 740 },
      { hasTouch: true },
    );
    const toggle = page.getByRole("switch", { name: "Move mode", exact: true });
    await toggle.waitFor();
    const box = await toggle.boundingBox();
    const session = await page.context().newCDPSession(page);
    const tooltip = page.getByRole("tooltip", {
      name: "Drag mode",
      exact: true,
    });
    try {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
      });
      await tooltip.waitFor();
      assert.equal(await toggle.getAttribute("aria-checked"), "false");
      await session.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      assert.equal(
        await toggle.getAttribute("aria-checked"),
        "false",
        "Releasing a long press must not change modes",
      );
      assert.equal(await tooltip.isVisible(), true);
      await page.locator("main").tap({ position: { x: 4, y: 4 } });
      await tooltip.waitFor({ state: "detached" });
      await toggle.tap();
      assert.equal(
        await toggle.getAttribute("aria-checked"),
        "true",
        "A short tap still toggles",
      );
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
      });
      await tooltip.waitFor();
      await session.send("Input.dispatchTouchEvent", {
        type: "touchCancel",
        touchPoints: [],
      });
      await tooltip.waitFor({ state: "detached" });
      assert.equal(await toggle.getAttribute("aria-checked"), "true");
      await toggle.tap();
      assert.equal(await toggle.getAttribute("aria-checked"), "false");
    } finally {
      await session.detach();
    }
  },
);

for (const isTier of [false, true]) {
  for (const moveMode of [false, true]) {
    test(
      `touch drag mode toggle – ${isTier ? "tier list" : "collage"} ${moveMode ? "Move" : "Swap"}`,
      { skip: engine !== chromium },
      async (t) => {
        const chart = isTier ? tierList([["a", "b", "c"]]) : collage(2, 2);
        const viewport =
          isTier && !moveMode
            ? { width: 1024, height: 900 }
            : { width: 390, height: 740 };
        const page = await openEditor(t, chart, viewport, { hasTouch: true });
        const selected = page.getByRole("switch", {
          name: "Move mode",
          exact: true,
        });
        await selected.waitFor();
        assert.equal(
          await selected.getAttribute("aria-checked"),
          String(isTier),
        );
        if (moveMode !== isTier) await selected.tap();
        assert.equal(
          await selected.getAttribute("aria-checked"),
          String(moveMode),
        );
        const buttonBox = await selected.boundingBox();
        assert.ok(
          buttonBox.height >= 44 &&
            buttonBox.width >= 44 &&
            buttonBox.width <= 128,
        );
        const mainBox = await page.locator("main").boundingBox();
        const chartBox = await page
          .locator("[data-chart-preview]")
          .boundingBox();
        assert.ok(
          chartBox.y - mainBox.y <= 20,
          "The floating control reserves no space above the chart",
        );
        const source = isTier
          ? button(page, "a")
          : page.locator("[data-collage-cell]").nth(0);
        const destination = isTier
          ? button(page, "c")
          : page.locator("[data-collage-cell]").nth(2);
        await touchDrag(page, source, destination, moveMode, isTier);
        const expected = [
          ...(isTier ? chart.options.tiers[0].items : chart.options.items),
        ];
        if (moveMode) expected.splice(2, 0, ...expected.splice(0, 1));
        else [expected[0], expected[2]] = [expected[2], expected[0]];
        const options = await savedOptions(page);
        assert.deepEqual(
          isTier ? options.tiers[0].items : options.items,
          expected,
        );
        assert.equal(
          await selected.getAttribute("aria-checked"),
          String(moveMode),
          "Selection survives a drop",
        );
        // Repeat without selecting the mode again, returning the cover to the start.
        await touchDrag(
          page,
          isTier
            ? button(page, "a")
            : page.locator("[data-collage-cell]").nth(2),
          isTier
            ? button(page, expected[0].title)
            : page.locator("[data-collage-cell]").nth(0),
          moveMode,
          isTier,
        );
        assert.deepEqual(await savedOptions(page), chart.options);
        assert.equal(
          await selected.getAttribute("aria-checked"),
          String(moveMode),
        );
      },
    );
  }
}

test("selected mobile drag mode survives cancellation and Shift temporarily inverts it", async (t) => {
  const chart = collage(2, 2);
  const page = await openEditor(t, chart, { width: 390, height: 740 });
  const selected = page.getByRole("switch", { name: "Move mode", exact: true });
  await selected.click();
  const cells = page.locator("[data-collage-cell]");
  await move(page, cells.first(), "D", { end: "Escape" });
  assert.deepEqual(await savedOptions(page), chart.options);
  assert.equal(await selected.getAttribute("aria-checked"), "true");
  await move(page, cells.first(), "D", { shift: true });
  const expected = [...chart.options.items];
  [expected[0], expected[2]] = [expected[2], expected[0]];
  assert.deepEqual((await savedOptions(page)).items, expected);
  assert.equal(await selected.getAttribute("aria-checked"), "true");
});

async function move(
  page,
  source,
  directions,
  { start = "Space", end = "Enter", shift = false } = {},
) {
  await source.focus();
  if (shift) await page.keyboard.down("Shift");
  await page.keyboard.press(start);
  await page
    .locator('[aria-pressed="true"][aria-roledescription]')
    .waitFor({ state: "attached" });
  for (const direction of directions)
    await page.keyboard.press(arrow[direction]);
  await page.keyboard.press(end);
  if (shift) await page.keyboard.up("Shift");
  await page
    .locator('[aria-pressed="true"][aria-roledescription]')
    .waitFor({ state: "detached" });
}

const tierRows = ["abc", "d", "", "ef", ""];
for (const [description, source, keys, expected] of [
  ["same tier", "a", "RR", ["cba", "d", "", "ef", ""]],
  ["across tiers", "a", "D", ["dbc", "a", "", "ef", ""]],
  ["up into an occupied tier", "d", "UR", ["adc", "b", "", "ef", ""]],
  ["empty tier accepts a move", "d", "D", ["abc", "", "d", "ef", ""]],
]) {
  test(`tier list Shift swap – ${description}`, async (t) => {
    const page = await openEditor(t, tierList(tierRows.map((row) => [...row])));
    await move(page, button(page, source), keys, { shift: true });
    assert.deepEqual(
      (await savedOptions(page)).tiers.map((row) =>
        row.items.map((item) => item.id).join(""),
      ),
      expected,
    );
  });
}

for (const shift of [false, true]) {
  for (const type of ["collage", "same tier", "across tiers"]) {
    const shouldMove = type === "collage" ? shift : !shift;
    test(`pointer ${shift ? "Shift" : "default"} ${shouldMove ? "move" : "swap"} – ${type}`, async (t) => {
      const isCollage = type === "collage";
      const across = type === "across tiers";
      const chart = isCollage
        ? collage(1, 4)
        : tierList([
            ["a", "b", "c"],
            ["d", "e"],
          ]);
      const page = await openEditor(t, chart, { width: 1920, height: 900 });
      const cells = page.locator("[data-collage-cell]");
      const source = isCollage ? cells.nth(0) : button(page, "a");
      const destination = isCollage
        ? cells.nth(2)
        : button(page, across ? "e" : "c");
      const from = await source.boundingBox();
      const to = await destination.boundingBox();
      const positionsBefore = await coverRects(page);
      const optionsBefore = await savedOptions(page);
      await page.mouse.move(from.x + 12, from.y + 12);
      await page.mouse.down();
      await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
        steps: 8,
      });
      await page
        .locator('[aria-pressed="true"][aria-roledescription]')
        .waitFor();
      // Switching modes after pickup must affect both the preview and drop.
      if (shift) await page.keyboard.down("Shift");
      if (!isCollage) {
        await page.waitForFunction(
          (move) => !!document.querySelector("[data-tier-insertion]") === move,
          shouldMove,
        );
      }
      if (!shouldMove) {
        await (isCollage ? destination : destination.locator(".."))
          .locator("[data-swap-target]")
          .waitFor();
        assert.equal(await page.locator("[data-swap-target]").count(), 1);
        assert.deepEqual(await coverRects(page), positionsBefore);
        assert.deepEqual(await savedOptions(page), optionsBefore);
        const opacity = await source.evaluate(effectiveOpacity);
        assert.ok(
          opacity > 0 && opacity < 1,
          "The dragged cover remains visible but faded at its original position",
        );
        assert.equal(await destination.evaluate(effectiveOpacity), 1);
      } else {
        assert.equal(await page.locator("[data-swap-target]").count(), 0);
      }
      await page.mouse.up();
      await page.locator("[data-swap-target]").waitFor({ state: "detached" });
      if (shift) await page.keyboard.up("Shift");
      const options = await savedOptions(page);
      if (isCollage) {
        const expected = [...chart.options.items];
        if (shift) expected.splice(2, 0, ...expected.splice(0, 1));
        else [expected[0], expected[2]] = [expected[2], expected[0]];
        assert.deepEqual(options.items, expected);
      } else {
        assert.deepEqual(
          options.tiers.map((row) => row.items.map((item) => item.id).join("")),
          across
            ? shouldMove
              ? ["bc", "dae"]
              : ["ebc", "da"]
            : shouldMove
              ? ["bca", "de"]
              : ["cba", "de"],
        );
      }
      await page.reload();
      await page.locator("[data-chart-preview]").waitFor();
      assert.deepEqual(await savedOptions(page), options);
    });
  }
}

for (const isTier of [false, true]) {
  test(`stationary keyboard swap preview – ${isTier ? "tier list" : "featured collage with titles"}`, async (t) => {
    const chart = isTier
      ? tierList([
          ["a", "b", "c"],
          ["d", "e"],
        ])
      : collage(3, 3);
    if (!isTier)
      Object.assign(chart.options, {
        layout: "featured",
        showTitles: true,
        positionTitlesBelowCover: true,
      });
    const page = await openEditor(t, chart, { width: 1920, height: 900 });
    const source = isTier
      ? button(page, "a")
      : page.locator("[data-collage-cell]").first();
    const before = await savedOptions(page);
    const positions = await coverRects(page);
    await source.focus();
    if (isTier) await page.keyboard.down("Shift");
    await page.keyboard.press("Space");
    assert.equal(await page.locator("[data-swap-target]").count(), 0);
    await page.keyboard.press("ArrowRight");
    await page.locator("[data-swap-target]").waitFor();
    assert.deepEqual(await coverRects(page), positions);
    assert.deepEqual(await savedOptions(page), before);
    // Switching modes and returning to swap must restore the fixed positions.
    if (isTier) await page.keyboard.up("Shift");
    else await page.keyboard.down("Shift");
    await page.locator("[data-swap-target]").waitFor({ state: "detached" });
    if (isTier) await page.keyboard.down("Shift");
    else await page.keyboard.up("Shift");
    await page.locator("[data-swap-target]").waitFor();
    assert.deepEqual(await coverRects(page), positions);
    await page.keyboard.press("Escape");
    if (isTier) await page.keyboard.up("Shift");
    await page.locator("[data-swap-target]").waitFor({ state: "detached" });
    assert.equal(await page.locator("[data-drag-source]").count(), 0);
    assert.deepEqual(await coverRects(page), positions);
    assert.deepEqual(await savedOptions(page), before);
  });
}

test("swap mode marks an empty tier without moving existing covers", async (t) => {
  const page = await openEditor(t, tierList([["a", "b", "c"], []]));
  const source = button(page, "a");
  const positions = await coverRects(page);
  const before = await savedOptions(page);
  await source.focus();
  await page.keyboard.down("Shift");
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.locator("[data-swap-target]").getByText("Place here").waitFor();
  assert.deepEqual(await coverRects(page), positions);
  assert.deepEqual(await savedOptions(page), before);
  assert.ok((await source.evaluate(effectiveOpacity)) > 0);
  assert.equal(await page.locator("[data-tier-insertion]").count(), 0);
  await page.keyboard.press("Enter");
  await page.keyboard.up("Shift");
  assert.deepEqual(
    (await savedOptions(page)).tiers.map((row) =>
      row.items.map((cover) => cover.id),
    ),
    [["b", "c"], ["a"]],
  );
});

test("releasing Shift before a keyboard drop restores swapping", async (t) => {
  const chart = collage(1, 4);
  const page = await openEditor(t, chart);
  await page.locator("[data-collage-cell]").first().focus();
  await page.keyboard.press("Space");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  await page.keyboard.press("Enter");
  const expected = [...chart.options.items];
  [expected[0], expected[2]] = [expected[2], expected[0]];
  assert.deepEqual((await savedOptions(page)).items, expected);
});

test("Shift held at keyboard drop inserts the cover", async (t) => {
  const chart = collage(1, 4);
  const page = await openEditor(t, chart);
  await move(page, page.locator("[data-collage-cell]").first(), "RR", {
    shift: true,
  });
  const expected = [...chart.options.items];
  expected.splice(2, 0, ...expected.splice(0, 1));
  assert.deepEqual((await savedOptions(page)).items, expected);
});

test("releasing Shift before a tier drop restores moving", async (t) => {
  const page = await openEditor(t, tierList([["a", "b", "c"]]));
  await button(page, "a").focus();
  await page.keyboard.press("Space");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  await page.keyboard.press("Enter");
  assert.deepEqual((await savedOptions(page)).tiers[0].items, [
    item("b"),
    item("c"),
    item("a"),
  ]);
});

for (const [description, source, keys, expected, controls] of [
  ["left boundary", "a", "L", tierRows],
  ["right boundary", "c", "RR", tierRows],
  ["top boundary", "a", "U", tierRows],
  ["drop without moving", "a", "", tierRows],
  ["move right to the last position", "a", "RR", ["bca", "d", "", "ef", ""]],
  [
    "move left to the first position",
    "c",
    "LL",
    ["cab", "d", "", "ef", ""],
    { start: "Enter", end: "Space" },
  ],
  ["insert at start of another tier", "a", "D", ["bc", "ad", "", "ef", ""]],
  ["append to another tier", "b", "D", ["ac", "db", "", "ef", ""]],
  ["move up into an occupied tier", "d", "UR", ["adbc", "", "", "ef", ""]],
  [
    "move into an empty tier",
    "d",
    "D",
    ["abc", "", "d", "ef", ""],
    { end: "Tab" },
  ],
  ["pass through an empty tier", "b", "DDD", ["ac", "d", "", "ebf", ""]],
  [
    "append after moving horizontally in the target",
    "a",
    "DDDRR",
    ["bc", "d", "", "efa", ""],
  ],
  ["reverse across shorter and empty tiers", "c", "DDUU", tierRows],
  ["bottom boundary", "e", "DDD", ["abc", "d", "", "f", "e"]],
  ["cancel after crossing tiers", "b", "DDDR", tierRows, { end: "Escape" }],
]) {
  test(`tier list – ${description}`, async (t) => {
    const page = await openEditor(t, tierList(tierRows.map((row) => [...row])));
    const handle = button(page, source);
    await move(page, handle, keys, controls);
    assert.deepEqual(
      (await savedOptions(page)).tiers.map((t) =>
        t.items.map((i) => i.id).join(""),
      ),
      expected,
    );
    await page.waitForFunction(
      (name) => document.activeElement?.getAttribute("aria-label") === name,
      source,
    );
  });
}

test("wrapped tier, offscreen empty tier, repeated moves and reload", async (t) => {
  const names = Array.from({ length: 13 }, (_, i) => `Card ${i}`);
  const page = await openEditor(
    t,
    tierList([names, ...Array.from({ length: 9 }, () => [])]),
    { width: 390, height: 640 },
  );
  const handle = button(page, names[0]);
  await move(page, handle, "R".repeat(12));
  assert.equal((await savedOptions(page)).tiers[0].items[12].id, names[0]);
  await move(page, handle, "D".repeat(9), { end: "Escape" });
  await page.waitForFunction((name) => {
    const element = document.activeElement;
    const rect = element?.getBoundingClientRect();
    return (
      element?.getAttribute("aria-label") === name &&
      rect.y >= 0 &&
      rect.y < innerHeight
    );
  }, names[0]);
  await move(page, handle, "D".repeat(9));
  assert.deepEqual((await savedOptions(page)).tiers[9].items, [item(names[0])]);
  await page.waitForFunction(
    () => document.activeElement?.getAttribute("aria-label") === "Card 0",
  );
  const box = await handle.boundingBox();
  assert.ok(box.y >= 0 && box.y < 640, "The moved item is visible");
  await page.reload();
  await handle.waitFor();
  assert.deepEqual((await savedOptions(page)).tiers[9].items, [item(names[0])]);
  await move(page, handle, "U".repeat(9));
  assert.equal((await savedOptions(page)).tiers[0].items[0].id, names[0]);
});

for (const [description, rows, columns, from, keys, to, controls] of [
  ["upper and left boundaries", 3, 3, 0, "UL", 0],
  ["lower and right boundaries", 3, 3, 8, "DR", 8],
  ["horizontal", 3, 3, 0, "RR", 2],
  ["vertical", 3, 3, 8, "UU", 2],
  ["diagonal path", 3, 3, 0, "RRDD", 8],
  ["reverse", 3, 3, 4, "LRDU", 4],
  ["cancel", 3, 3, 0, "RRDD", 0, { end: "Escape" }],
  ["single cell", 1, 1, 0, "LRDU", 0],
  ["single row", 1, 6, 5, "ULL", 3, { end: "Tab" }],
  ["single column", 6, 1, 0, "RDD", 2, { start: "Enter", end: "Space" }],
  ["scroll across maximum grid", 10, 10, 0, "R".repeat(9) + "D".repeat(9), 99],
]) {
  test(`collage – ${description}`, async (t) => {
    const chart = collage(rows, columns);
    const page = await openEditor(t, chart, { width: 390, height: 700 });
    const cells = page.locator(
      '#music-collage [aria-roledescription="sortable"]',
    );
    await move(page, cells.nth(from), keys, controls);
    const expected = [...chart.options.items];
    [expected[from], expected[to]] = [expected[to], expected[from]];
    assert.deepEqual((await savedOptions(page)).items, expected);
    await page.waitForFunction(
      (i) =>
        document.querySelectorAll(
          '#music-collage [aria-roledescription="sortable"]',
        )[i] === document.activeElement,
      to,
    );
  });
}

for (const [description, rows, columns, from, keys, to] of [
  ["horizontal and vertical", 3, 3, 0, "RRDDLU", 4],
  ["upper and left edges", 3, 3, 0, "UL", 0],
  ["right edge does not wrap", 3, 3, 2, "R", 2],
  ["lower edge", 3, 3, 8, "DR", 8],
  ["single cell", 1, 1, 0, "LRDU", 0],
  ["single row", 1, 6, 5, "ULL", 3],
  ["single column", 6, 1, 0, "RDD", 2],
  ["offscreen cell", 10, 10, 0, "R".repeat(9) + "D".repeat(9), 99],
]) {
  test(`collage focus navigation – ${description}`, async (t) => {
    const page = await openEditor(t, collage(rows, columns), {
      width: 390,
      height: 700,
    });
    const before = await savedOptions(page);
    const cells = page.locator("[data-collage-cell]");
    await cells.nth(from).focus();
    for (const direction of keys) await page.keyboard.press(arrow[direction]);
    assert.equal(
      await cells.nth(to).evaluate((node) => node === document.activeElement),
      true,
    );
    assert.deepEqual(await savedOptions(page), before);
    assert.equal(
      await page.locator('#music-collage [aria-pressed="true"]').count(),
      0,
    );
    const box = await cells.nth(to).boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= 390);
    assert.ok(box.y >= 0 && box.y + box.height <= 700);
  });
}

test("collage focus navigation switches to moving a picked-up cover", async (t) => {
  const chart = collage(3, 3);
  const page = await openEditor(t, chart);
  const cells = page.locator("[data-collage-cell]");
  await cells.nth(0).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  const expected = [...chart.options.items];
  [expected[1], expected[4]] = [expected[4], expected[1]];
  assert.deepEqual((await savedOptions(page)).items, expected);
  await page.waitForFunction(
    () => document.activeElement?.getAttribute("data-collage-cell") === "4",
  );
  await page.keyboard.press("ArrowLeft");
  assert.equal(
    await cells.nth(3).evaluate((node) => node === document.activeElement),
    true,
  );
  assert.deepEqual((await savedOptions(page)).items, expected);
});

test("collage navigation leaves cover controls and modified keys alone", async (t) => {
  const page = await openEditor(t, collage(2, 2));
  const cell = page.locator("[data-collage-cell]").first();
  await cell.focus();
  await page.keyboard.press("Shift+ArrowRight");
  assert.equal(
    await cell.evaluate((node) => node === document.activeElement),
    true,
  );
  const addCover = page
    .getByRole("button", { name: "Add cover art", exact: true })
    .first();
  await addCover.focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(
    await addCover.evaluate((node) => node === document.activeElement),
    true,
  );
});

test("mobile tab navigation reaches the visible chart", async (t) => {
  const page = await openEditor(t, tierList([["one", "two"], []]), {
    width: 390,
    height: 640,
  });
  const handle = button(page, "one");
  await button(page, "Options").press("Enter");
  await page.locator("main[inert]").waitFor();
  assert.equal(
    await handle.evaluate((node) => {
      node.focus();
      return document.activeElement === node;
    }),
    false,
  );
  await button(page, "Chart").press("Enter");
  await button(page, "App settings").focus();
  await page.keyboard.press("Tab");
  await page.waitForFunction(
    () => document.activeElement?.getAttribute("role") === "switch",
  );
  await page.keyboard.press("Tab");
  await page.waitForFunction(
    () => document.activeElement?.getAttribute("aria-label") === "one",
  );
  await move(page, handle, "D");
  assert.deepEqual((await savedOptions(page)).tiers[1].items, [item("one")]);
});

test("holding the activation key leaves the cover picked up", async (t) => {
  const page = await openEditor(t, tierList([["one", "two"]]));
  await button(page, "one").focus();
  await page.keyboard.down("Space");
  await page.keyboard.down("Space");
  await page.keyboard.up("Space");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  assert.deepEqual((await savedOptions(page)).tiers[0].items, [
    item("two"),
    item("one"),
  ]);
});

test("keyboard Move to tier menu keeps focus on the moved cover", async (t) => {
  const page = await openEditor(t, tierList([["one"], []]));
  await button(page, "Options for one").focus();
  await page.keyboard.press("Enter");
  const entry = page.getByRole("menuitem", { name: "Move to Tier 2" });
  await entry.focus();
  await page.keyboard.press("Enter");
  assert.deepEqual((await savedOptions(page)).tiers[1].items, [item("one")]);
  await page.waitForFunction(
    () => document.activeElement?.getAttribute("aria-label") === "one",
    null,
    { timeout: 1500 },
  );
});

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aYuQAAAAASUVORK5CYII=",
  "base64",
);
async function sidebarCover(page, tab) {
  const link = new URL("/keyboard-cover.png", origin).href;
  await page.route(link, (route) =>
    route.fulfill({ contentType: "image/png", body: png }),
  );
  if (tab !== "Search") await button(page, tab).press("Enter");
  if (tab === "Search") {
    await page.route("**/api/search-lastfm", (route) =>
      route.fulfill({
        json: {
          results: {
            albummatches: {
              album: [
                {
                  name: "Album",
                  artist: "Artist",
                  url: link,
                  streamable: "0",
                  mbid: "",
                  image: ["small", "medium", "large", "extralarge"].map(
                    (size) => ({ size, "#text": link }),
                  ),
                },
              ],
            },
          },
        },
      }),
    );
    const input = page.getByPlaceholder("Search for music...");
    await input.fill("Album");
    await input.press("Enter");
  } else if (tab === "Link") {
    await page.getByPlaceholder("https://example.com").fill(link);
    await button(page, "Download image").press("Enter");
  } else if (tab === "Upload") {
    const picker = page.waitForEvent("filechooser");
    await button(page, "Click to browse images Or drop your files here").press(
      "Enter",
    );
    await (
      await picker
    ).setFiles({ name: "upload.png", mimeType: "image/png", buffer: png });
  }
  return {
    handle: page.locator('section [aria-roledescription="draggable"]'),
    image: tab === "Upload" ? "upload.png" : link,
  };
}

for (const tab of ["Search", "Link", "Upload"]) {
  for (const type of ["tier list", "collage"]) {
    test(`${tab} sidebar pointer drop onto ${type}`, async (t) => {
      const isTier = type === "tier list";
      const page = await openEditor(
        t,
        isTier ? tierList([[], ["existing"]]) : collage(2, 3),
      );
      const { handle, image } = await sidebarCover(page, tab);
      await handle.waitFor();
      const destination = isTier
        ? button(page, "existing")
        : page.locator("[data-collage-cell]").nth(4);
      const from = await handle.boundingBox();
      const to = await destination.boundingBox();
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
      await page.mouse.down();
      await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
        steps: 10,
      });
      await page.locator("[data-drag-preview]").waitFor();
      await page.mouse.up();
      await page.waitForFunction(
        ({ isTier, image }) => {
          const options = JSON.parse(localStorage.charts).state.charts[0]
            .options;
          return (
            (isTier ? options.tiers[1].items[0] : options.items[4])?.image ===
            image
          );
        },
        { isTier, image },
      );
      const addedCover = isTier
        ? button(page, (await savedOptions(page)).tiers[1].items[0].title)
        : destination;
      await addedCover.locator("img").waitFor();
    });

    test(`${tab} sidebar to ${type} – choose destination, cancel and drop`, async (t) => {
      const isTier = type === "tier list";
      const page = await openEditor(
        t,
        isTier ? tierList([[], ["existing"]]) : collage(2, 3),
      );
      const { handle, image } = await sidebarCover(page, tab);
      const before = await savedOptions(page);
      await move(page, handle, "");
      await move(page, handle, "LDR", { end: "Escape" });
      assert.deepEqual(await savedOptions(page), before);
      await move(page, handle, "LDR");
      await page.waitForFunction(
        ({ isTier, image }) => {
          const options = JSON.parse(localStorage.charts).state.charts[0]
            .options;
          return (
            (isTier ? options.tiers[1].items[1] : options.items[4])?.image ===
            image
          );
        },
        { isTier, image },
      );
      assert.equal(
        await handle.evaluate((node) => document.activeElement === node),
        true,
      );
    });
  }
}
