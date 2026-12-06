import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

// Load the pure layout helpers without a browser or a separate test build.
const source = await readFile(
  new URL("../src/musicCollage/layouts.ts", import.meta.url),
  "utf8",
);
const compiled = ts
  .transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2020,
    },
  })
  .outputText.replace(
    'from "zod"',
    `from ${JSON.stringify(import.meta.resolve("zod"))}`,
  );
const {
  presetSlots,
  validSlots,
  mergeSlots,
  adjacentSlot,
  getCollageLayout,
  CustomCollageLayoutParser,
  applyCollageLayout,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

test("all presets fill every supported grid exactly once", () => {
  for (const preset of ["grid", "featured", "mosaic", "centerpiece", "wide"]) {
    for (let rows = 1; rows <= 10; rows++) {
      for (let columns = 1; columns <= 10; columns++) {
        const slots = presetSlots(preset, rows, columns);
        assert.equal(
          validSlots(rows, columns, slots),
          true,
          `${preset} ${rows}×${columns}`,
        );
        assert.ok(
          slots.every((slot) => slot.rowSpan > 0 && slot.columnSpan > 0),
        );
        assert.ok(slots.length <= rows * columns);
      }
    }
  }
});

test("presets stay visually distinct from the default chart through maximum dimensions", () => {
  for (let rows = 3; rows <= 10; rows++) {
    for (let columns = 3; columns <= 10; columns++) {
      const layouts = ["grid", "featured", "mosaic", "centerpiece"].map(
        (layout) => getCollageLayout({ rows, columns, layout }),
      );
      assert.equal(
        new Set(layouts.map((layout) => JSON.stringify(layout))).size,
        4,
        `${rows} × ${columns}: each preset must have a different composition`,
      );
      for (const layout of layouts) {
        assert.equal(
          validSlots(layout.rows, layout.columns, layout.slots),
          true,
        );
        assert.ok(
          layout.slots.every((slot) => slot.rowSpan === slot.columnSpan),
          "Album slots stay square",
        );
      }
      assert.ok(
        layouts[2].slots.filter((slot) => slot.rowSpan > 1).length >= 2,
      );
      const center = layouts[3].slots.find((slot) => slot.rowSpan > 1);
      assert.ok(
        center.row > 0 &&
          center.column > 0 &&
          center.row + center.rowSpan < layouts[3].rows &&
          center.column + center.columnSpan < layouts[3].columns,
      );
    }
  }
});

test("choosing Mosaic or Centerpiece expands small grids and replaces saved Wide charts", () => {
  for (const layout of ["mosaic", "centerpiece", "wide"]) {
    const options = { rows: 3, columns: 3, items: [{ id: "keep" }] };
    applyCollageLayout(options, layout);
    assert.equal(options.rows, 4);
    assert.equal(options.columns, 4);
    assert.equal(options.layout, layout === "wide" ? "centerpiece" : layout);
    assert.deepEqual(options.items, [{ id: "keep" }]);
  }
  const saved = getCollageLayout({ rows: 3, columns: 3, layout: "wide" });
  assert.equal(saved.slots.length, 13);
  assert.equal(saved.rows, 4);
  assert.equal(saved.columns, 4);
});

test("merging across existing slots preserves coverage and leaves other slots intact", () => {
  const original = presetSlots("featured", 4, 4);
  const merged = mergeSlots(original, {
    row: 1,
    column: 1,
    rowSpan: 2,
    columnSpan: 3,
  });
  assert.equal(validSlots(4, 4, merged), true);
  assert.ok(
    merged.some(
      (slot) =>
        slot.row === 1 &&
        slot.column === 1 &&
        slot.columnSpan === 3 &&
        slot.rowSpan === 2,
    ),
  );
  assert.deepEqual(
    merged.find((slot) => slot.row === 3 && slot.column === 3),
    original.find((slot) => slot.row === 3 && slot.column === 3),
  );
  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 4; column++) {
      assert.equal(
        validSlots(
          4,
          4,
          mergeSlots(merged, { row, column, rowSpan: 1, columnSpan: 1 }),
        ),
        true,
      );
    }
  }
});

test("custom imports reject overlaps, holes, out-of-bounds and fractional slots", () => {
  const layout = {
    id: "custom-test",
    name: "Test",
    rows: 3,
    columns: 3,
    slots: presetSlots("featured", 3, 3),
  };
  assert.equal(CustomCollageLayoutParser.safeParse(layout).success, true);
  for (const slots of [
    layout.slots.slice(1),
    [...layout.slots, layout.slots[0]],
    [{ row: 0, column: 0, rowSpan: 4, columnSpan: 3 }],
    [{ row: 0, column: 0, rowSpan: 3, columnSpan: 2.5 }],
    [{ row: -1, column: 0, rowSpan: 3, columnSpan: 3 }],
  ])
    assert.equal(
      CustomCollageLayoutParser.safeParse({ ...layout, slots }).success,
      false,
    );
});

test("legacy charts fall back to grid; custom slots are ordered visually", () => {
  assert.equal(getCollageLayout({ rows: 3, columns: 3 }).slots.length, 9);
  assert.equal(
    getCollageLayout({ rows: 3, columns: 3, layout: "missing" }).slots.length,
    9,
  );
  const slots = presetSlots("featured", 3, 3);
  assert.deepEqual(
    getCollageLayout({
      layout: "custom-test",
      customLayouts: [
        { id: "custom-test", rows: 3, columns: 3, slots: [...slots].reverse() },
      ],
    }).slots,
    slots,
  );
});

test("navigation follows featured slot geometry and stops at boundaries", () => {
  const slots = presetSlots("featured", 3, 3);
  assert.equal(adjacentSlot(slots, 0, "ArrowRight"), 1);
  assert.equal(adjacentSlot(slots, 0, "ArrowDown"), 3);
  assert.equal(adjacentSlot(slots, 0, "ArrowLeft"), 0);
  assert.equal(adjacentSlot(slots, 2, "ArrowLeft"), 0);
  assert.equal(adjacentSlot(slots, 5, "ArrowDown"), 5);
});
