import { test } from "node:test";
import assert from "node:assert/strict";
import { layout, remaining, designs } from "../src/model.js";
test("All designs fully tile the grid without hiding or duplicating streams", () => {
  assert.equal(designs.length, 15);
  for (let n = 1; n <= 32; n++)
    for (let k = 0; k < 15; k++)
      for (let columns of [0, 1, 2, 3, 4, 7, 12]) {
        let plan = layout(n, k, columns),
          cells = new Set();
        assert.deepEqual(
          plan
            .map((t) => t.id)
            .filter((i) => i >= 0)
            .sort((a, b) => a - b),
          Array.from({ length: n }, (_, i) => i),
        );
        for (let {
          area: [y, x, b, r],
        } of plan) {
          assert.ok(b > y && r > x && [y, x, b, r].every(Number.isInteger));
          for (let v = y; v < b; v++)
            for (let u = x; u < r; u++) {
              let key = v + "," + u;
              assert.ok(!cells.has(key));
              cells.add(key);
            }
        }
        assert.equal(
          cells.size,
          (Math.max(...plan.map((t) => t.area[2])) - 1) *
            (Math.max(...plan.map((t) => t.area[3])) - 1),
        );
      }
});
test("Printer states, unavailable sensor and hour rollover", () => {
  assert.equal(remaining("on", "1.4"), "1 t 24 min tilbage");
  assert.equal(remaining("on", "1.999"), "2 t 0 min tilbage");
  assert.equal(remaining("off", "unknown"), "Slukket");
  assert.equal(remaining("on", "0", true), "Idle / Done");
  assert.equal(remaining("on", "unavailable"), "Utilgængelig");
});
