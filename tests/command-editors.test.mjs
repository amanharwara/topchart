import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright-core";
import {
  openEditor,
  openPalette,
  search,
  collageOptions,
} from "./helpers/commandPalette.mjs";

let browser;
before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE,
  });
});
after(async () => browser?.close());

const root = (page) =>
  page.getByRole("dialog", { name: "Command palette", exact: true });
async function enterCommand(page, label) {
  if (!(await search(page).isVisible())) await openPalette(page);
  await search(page).fill(label);
  await page.getByRole("menuitem", { name: new RegExp(`^${label}…`) }).click();
  await page.getByRole("dialog", { name: label, exact: true }).waitFor();
}
async function expectRootFocus(page) {
  await root(page).waitFor();
  assert.equal(
    await search(page).evaluate((input) => document.activeElement === input),
    true,
  );
}

for (const [label, property, choice, expected] of [
  ["Set collage layout", "layout", "Featured", "featured"],
  ["Set collage layout", "layout", "Mosaic", "mosaic"],
  ["Set collage layout", "layout", "Centerpiece", "centerpiece"],
  ["Set gap", "gap", "Medium", "medium"],
  ["Set padding", "padding", "Large", "large"],
  ["Set image fit", "imageFit", "Stretch to fill", "fill"],
  ["Set background type", "backgroundType", "Transparent", "transparent"],
  ["Set font style", "fontStyle", "Serif", "serif"],
]) {
  test(`${label} exposes current selection, applies with Enter, and restores search focus`, async (t) => {
    const page = await openEditor(browser, t);
    const before = await collageOptions(page);
    const other = await collageOptions(page, "cafe");
    await enterCommand(page, label);
    assert.equal(
      await page.getByRole("menuitemradio", { checked: true }).count(),
      1,
    );
    const filter = page.getByRole("searchbox");
    assert.equal(
      await filter.evaluate((input) => document.activeElement === input),
      true,
    );
    await filter.press("ArrowDown");
    assert.deepEqual(await collageOptions(page), before);
    await filter.fill(choice);
    await filter.press("Enter");
    await expectRootFocus(page);
    assert.equal(await search(page).inputValue(), label);
    assert.equal((await collageOptions(page))[property], expected);
    assert.match(
      await root(page).getByRole("status").innerText(),
      new RegExp(choice),
    );
    assert.deepEqual(await collageOptions(page, "cafe"), other);
    await page.reload();
    await page.locator("[data-chart-preview]").waitFor();
    assert.equal((await collageOptions(page))[property], expected);
  });
}

test("Mosaic dimension editors enforce the same minimum as the sidebar", async (t) => {
  const page = await openEditor(browser, t);
  await page.getByRole("button", { name: /Collage layout$/ }).click();
  await page.getByRole("option", { name: "Mosaic", exact: true }).click();
  await enterCommand(page, "Set rows");
  const dialog = page.getByRole("dialog", { name: "Set rows", exact: true });
  const input = dialog.getByRole("textbox", { name: "Rows", exact: true });
  assert.equal(await input.inputValue(), "4");
  await input.fill("3");
  await dialog.getByRole("button", { name: "Apply", exact: true }).click();
  assert.equal(await dialog.isVisible(), true);
  assert.equal((await collageOptions(page)).rows, 4);
  await input.fill("6");
  await input.press("Enter");
  await expectRootFocus(page);
  assert.equal((await collageOptions(page)).rows, 6);
});

for (const label of ["Rows", "Columns"]) {
  test(`${label} supports typed values, validates bounds, and cancels drafts`, async (t) => {
    const page = await openEditor(browser, t);
    const property = label.toLowerCase();
    await enterCommand(page, `Set ${property}`);
    const input = page
      .getByRole("dialog", { name: `Set ${property}`, exact: true })
      .getByRole("textbox", { name: label, exact: true });
    assert.equal(
      await input.evaluate((node) => document.activeElement === node),
      true,
    );
    await input.fill("6");
    await input.press("Enter");
    await expectRootFocus(page);
    assert.equal((await collageOptions(page))[property], 6);
    await enterCommand(page, `Set ${property}`);
    for (const invalid of ["11", "0", "2.5", ""]) {
      await input.fill(invalid);
      await page.getByRole("button", { name: "Apply", exact: true }).click();
      assert.equal(await input.isVisible(), true);
      assert.equal((await collageOptions(page))[property], 6);
    }
    await input.fill("8");
    await input.press("Escape");
    await expectRootFocus(page);
    assert.equal((await collageOptions(page))[property], 6);
    await search(page).press("Escape");
    await root(page).waitFor({ state: "hidden" });
  });
}

test("custom font choice opens a draft editor with Back and Cancel navigation", async (t) => {
  const page = await openEditor(browser, t);
  const before = await collageOptions(page);
  await enterCommand(page, "Set font style");
  await page
    .getByRole("menuitemradio", { name: "Custom", exact: true })
    .click();
  const font = page.getByRole("textbox", { name: "Font family", exact: true });
  await font.waitFor();
  await font.fill("Georgia");
  await page
    .getByRole("button", { name: "Back to Set font style", exact: true })
    .click();
  assert.deepEqual(await collageOptions(page), before);
  await page
    .getByRole("menuitemradio", { name: "Custom", exact: true })
    .click();
  await font.fill("   ");
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  assert.equal(await font.isVisible(), true);
  assert.deepEqual(await collageOptions(page), before);
  await font.fill("Georgia");
  await font.press("Enter");
  await expectRootFocus(page);
  assert.equal((await collageOptions(page)).fontStyle, "custom");
  assert.equal((await collageOptions(page)).fontFamily, "Georgia");
  await enterCommand(page, "Set custom font");
  await font.fill("serif");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expectRootFocus(page);
  assert.equal((await collageOptions(page)).fontFamily, "Georgia");
});

test("color editors accept hex values and nest the keyboard color picker without saving drafts", async (t) => {
  const page = await openEditor(browser, t);
  await enterCommand(page, "Set text color");
  const input = page
    .getByRole("dialog", { name: "Set text color", exact: true })
    .getByRole("textbox", { name: "Text color", exact: true });
  await input.fill("#123456");
  await input.press("Enter");
  await expectRootFocus(page);
  assert.equal(
    (await collageOptions(page)).foregroundColor.toLowerCase(),
    "#123456",
  );

  await enterCommand(page, "Set text color");
  await input.fill("#zzzzzz");
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  assert.equal(await input.isVisible(), true);
  assert.equal(
    (await collageOptions(page)).foregroundColor.toLowerCase(),
    "#123456",
  );
  await input.fill("#123456");
  await page
    .getByRole("dialog", { name: "Set text color", exact: true })
    .getByRole("button", { name: "Pick text color", exact: true })
    .click();
  const picker = page.getByRole("dialog", {
    name: "Pick text color",
    exact: true,
  });
  await picker.waitFor();
  await picker.getByRole("slider", { name: /Hue/ }).press("ArrowRight");
  await page.keyboard.press("Escape");
  await picker.waitFor({ state: "hidden" });
  assert.equal(await input.isVisible(), true);
  await page.keyboard.press("Escape");
  await expectRootFocus(page);
  assert.equal(
    (await collageOptions(page)).foregroundColor.toLowerCase(),
    "#123456",
  );

  await enterCommand(page, "Set background color");
  await page
    .getByRole("dialog", { name: "Set background color", exact: true })
    .getByRole("textbox", { name: "Background color", exact: true })
    .fill("#abcdef");
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expectRootFocus(page);
  assert.equal(
    (await collageOptions(page)).backgroundColor.toLowerCase(),
    "#abcdef",
  );
  assert.equal((await collageOptions(page)).backgroundType, "color");
});

test("color editors preserve typed HSL, RGB, and named colors when saving and reopening", async (t) => {
  const page = await openEditor(browser, t);
  for (const [command, label, property, color] of [
    ["Set text color", "Text color", "foregroundColor", "hsl(210, 50%, 40%)"],
    [
      "Set background color",
      "Background color",
      "backgroundColor",
      "rgb(12, 34, 56)",
    ],
    ["Set text color", "Text color", "foregroundColor", "rebeccapurple"],
  ]) {
    await enterCommand(page, command);
    const input = page
      .getByRole("dialog", { name: command, exact: true })
      .getByRole("textbox", { name: label, exact: true });
    await input.fill(color);
    await input.press("Enter");
    await expectRootFocus(page);
    assert.equal((await collageOptions(page))[property], color);
    await enterCommand(page, command);
    assert.equal(await input.inputValue(), color);
    await page.getByRole("button", { name: "Apply", exact: true }).click();
    await expectRootFocus(page);
    assert.equal((await collageOptions(page))[property], color);
  }
  await page.reload();
  await page.locator("[data-chart-preview]").waitFor();
  assert.equal((await collageOptions(page)).foregroundColor, "rebeccapurple");
  assert.equal((await collageOptions(page)).backgroundColor, "rgb(12, 34, 56)");
});

test("palette color picker keeps its HSL output through Apply and reopening", async (t) => {
  const page = await openEditor(browser, t);
  await enterCommand(page, "Set text color");
  const editor = page.getByRole("dialog", {
    name: "Set text color",
    exact: true,
  });
  const input = editor.getByRole("textbox", {
    name: "Text color",
    exact: true,
  });
  await input.fill("hsl(210, 50%, 40%)");
  await editor
    .getByRole("button", { name: "Pick text color", exact: true })
    .click();
  const picker = page.getByRole("dialog", {
    name: "Pick text color",
    exact: true,
  });
  await picker.getByRole("slider", { name: /Hue/ }).press("ArrowRight");
  await page.keyboard.press("Escape");
  await picker.waitFor({ state: "hidden" });
  const picked = await input.inputValue();
  assert.match(picked, /^hsl\(/);
  assert.notEqual(picked, "hsl(210, 50%, 40%)");
  await editor.getByRole("button", { name: "Apply", exact: true }).click();
  await expectRootFocus(page);
  assert.equal((await collageOptions(page)).foregroundColor, picked);
  await enterCommand(page, "Set text color");
  assert.equal(await input.inputValue(), picked);
});

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
  "base64",
);
const dataURL = `data:image/png;base64,${png.toString("base64")}`;
async function uploadDraft(page, data = png) {
  await page
    .getByRole("radio", { name: "Device image", exact: true })
    .press("Space");
  await page.locator('[role="dialog"] input[type="file"]').setInputFiles({
    name: "background.png",
    mimeType: "image/png",
    buffer: data,
  });
  await page.getByText("background.png", { exact: true }).waitFor();
}
async function imageCount(page) {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open("image-db", 1);
        request.onsuccess = () => {
          const db = request.result;
          const count = db.transaction("images").objectStore("images").count();
          count.onsuccess = () => {
            db.close();
            resolve(count.result);
          };
          count.onerror = () => reject(count.error);
        };
        request.onerror = () => reject(request.error);
      }),
  );
}

test("background image source, URL, uploads, and removal apply only after confirmation", async (t) => {
  const page = await openEditor(browser, t);
  const before = await collageOptions(page);
  await enterCommand(page, "Set background type");
  await page.getByRole("menuitemradio", { name: "Image", exact: true }).click();
  const url = page.getByRole("textbox", {
    name: "Background image URL",
    exact: true,
  });
  await url.waitFor();
  assert.deepEqual(await collageOptions(page), before);
  await url.fill("invalid URL");
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  assert.equal(await url.isVisible(), true);
  assert.deepEqual(await collageOptions(page), before);
  await url.fill(dataURL);
  await url.press("Enter");
  await expectRootFocus(page);
  assert.equal((await collageOptions(page)).backgroundImage, dataURL);
  assert.equal((await collageOptions(page)).backgroundType, "image");
  await enterCommand(page, "Set background image");
  await uploadDraft(page);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expectRootFocus(page);
  assert.equal((await collageOptions(page)).backgroundImageSource, "url");

  await enterCommand(page, "Set background image");
  await uploadDraft(page);
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expectRootFocus(page);
  const uploaded = await collageOptions(page);
  assert.equal(uploaded.backgroundImageSource, "upload");
  assert.match(uploaded.backgroundImageId, /^background-/);
  assert.equal(await imageCount(page), 1);
  await page.reload();
  await enterCommand(page, "Set background image");
  await page
    .getByText("A saved device image is selected.", { exact: true })
    .waitFor();
  await page
    .getByRole("button", { name: "Remove selected image", exact: true })
    .click();
  assert.equal(
    (await collageOptions(page)).backgroundImageId,
    uploaded.backgroundImageId,
  );
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expectRootFocus(page);
  assert.equal((await collageOptions(page)).backgroundImageId, undefined);
});

test("failed and cancelled image decoding cannot change chart settings", async (t) => {
  const page = await openEditor(browser, t);
  const before = await collageOptions(page);
  await enterCommand(page, "Set background image");
  await uploadDraft(page, Buffer.from("not an image"));
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Could not save this image" })
    .waitFor();
  assert.deepEqual(await collageOptions(page), before);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await enterCommand(page, "Set background image");
  await page.evaluate(() => {
    Image.prototype.decode = function () {
      return new Promise((resolve) => {
        window.finishPaletteImageDecode = resolve;
      });
    };
  });
  await uploadDraft(page);
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await page.waitForFunction(
    () => typeof window.finishPaletteImageDecode === "function",
  );
  await page.keyboard.press("Escape");
  await expectRootFocus(page);
  await page.evaluate(async () => {
    window.finishPaletteImageDecode();
    await new Promise(requestAnimationFrame);
  });
  assert.deepEqual(await collageOptions(page), before);
});

test("editor focus stays inside the palette on narrow screens", async (t) => {
  const page = await openEditor(browser, t, { width: 390, height: 844 });
  await enterCommand(page, "Set rows");
  const dialog = page.getByRole("dialog", { name: "Set rows", exact: true });
  assert.equal(
    await page.locator("#__next").evaluate((node) => node.inert),
    true,
  );
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    assert.equal(
      await dialog.evaluate((node) => node.contains(document.activeElement)),
      true,
    );
  }
  const box = await dialog.boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 390);
  await page.keyboard.press("Escape");
  await expectRootFocus(page);
});
