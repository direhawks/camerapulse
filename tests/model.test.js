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

import { privacySwitch } from "../src/privacy.js";
test("Privacy discovery respects devices, ambiguity and manual overrides", () => {
  const cam = { entity: "camera.demo" };
  const h = {
    entities: {
      "camera.demo": { device_id: "a" },
      "switch.demo_privacy_mode": { device_id: "b" },
      "switch.motion": { device_id: "a" },
    },
    devices: { a: { name_by_user: "Forest trail" } },
    states: { "switch.demo_privacy_mode": { state: "on" } },
  };
  assert.equal(privacySwitch(cam, h), null);
  h.entities = { ...h.entities,
    "switch.custom": { device_id: "a", translation_key: "privacy_mode" },
  };
  for (const source of [cam, { url: "demo" }, { url: "forest_trail" }])
    assert.equal(privacySwitch(source, h), "switch.custom");
  assert.equal(privacySwitch({ url: "unrelated" }, h), null);
  assert.equal(privacySwitch({ ...cam, privacy_entity: "switch.manual" }, h), "switch.manual");
  h.entities = { ...h.entities, "switch.other_privacy_mode": { device_id: "a" } };
  assert.equal(privacySwitch(cam, h), null);
});
