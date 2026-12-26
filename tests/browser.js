import { chromium } from "playwright";
import assert from "node:assert/strict";
import { designs, panels } from "../src/model.js";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--disable-dev-shm-usage"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1024, height: 700 } });
  let errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.setContent(
    "<style>body{margin:0;background:#111922}main{width:100%;display:block}</style><main></main>",
  );
  await p.addScriptTag({ path: "camerapulse-card.js" });
  await p.evaluate(() => {
    const card = (window.card = document.createElement("camerapulse-card"));
    document.querySelector("main").append(card);
    window.config = {
      cameras: [
        {
          url: "demo",
          name: "Lab",
          privacy_entity: "switch.privacy",
          power_entity: "switch.power",
          remaining_entity: "sensor.time",
        },
      ],
    };
    window.states = {
      "switch.privacy": { state: "off" },
      "switch.power": { state: "on" },
      "sensor.time": { state: "1.4" },
    };
    card.setConfig(config);
    card.hass = { states };
  });
  assert.equal(await p.locator("webrtc-camera").count(), 0);
  await p.evaluate(() => {
    customElements.define(
      "webrtc-camera",
      class extends HTMLElement {
        set hass(value) {
          this.updates = (this.updates || 0) + 1;
        }
        setConfig(c) {
          this.cfg = c;
          this.attachShadow({ mode: "open" }).innerHTML = "<video></video>";
        }
      },
    );
  });
  let player = p.locator("webrtc-camera");
  assert.equal(await player.count(), 1);
  assert.equal(await player.evaluate((e) => e.updates), 1);
  assert.equal(
    await p.evaluate(() => {
      const badge = card.tiles[0].badge;
      const before = badge.firstChild;
      card.hass = { states };
      return before !== null && badge.firstChild === before;
    }),
    true,
  );
  assert.equal(await player.evaluate((e) => e.cfg.muted), true);
  assert.equal(await p.locator("strong").innerText(), "1 t 24 min tilbage");
  assert.ok(
    await p.evaluate(() => {
      let a = card.tiles[0].player;
      card.hass = { states };
      return a === card.tiles[0].player;
    }),
  );
  for (let s of ["on", "unavailable", "unknown", "off"]) {
    await p.evaluate((s) => {
      states["switch.privacy"].state = s;
      card.hass = { states };
    }, s);
    assert.equal(await player.count(), s === "off" ? 1 : 0);
  }
  await p.evaluate((list) => {
    for (let width of [340, 1000])
      for (let n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 12])
        for (let d of list) {
          card.style.width = width + "px";
          card.setConfig({
            design: d.name,
            cameras: Array.from({ length: n }, (_, i) => ({ url: "demo" + i })),
          });
          const w = card.wall.getBoundingClientRect();
          for (let t of card.tiles) {
            let r = t.box.getBoundingClientRect();
            if (
              !r.width ||
              !r.height ||
              r.right > w.right + 1 ||
              r.bottom > w.bottom + 1
            )
              throw Error(d.name + " " + width + " " + n);
          }
        }
    card.setConfig({ cameras: [{ url: "one" }, { url: "two" }] });
  }, designs);
  await p.locator("article").first().click();
  assert.equal(await p.locator("article:visible").count(), 1);
  await p.locator(".back:visible").click();
  assert.equal(await p.locator("article:visible").count(), 2);
  const discovery = await p.evaluate(() => {
    const h = { states: {}, entities: {} };
    const cameras = Array.from({ length: 7 }, (_, i) => {
      h.entities["camera.feed" + i] = { device_id: String(i) };
      h.entities["switch.lens" + i] = { device_id: String(i), translation_key: "privacy_mode" };
      h.states["switch.lens" + i] = { state: i < 4 ? "off" : "on" };
      return i === 6 ? { url: "feed6" } : { entity: "camera.feed" + i };
    });
    const cfg = { design: "Kompakt", cameras };
    card.setConfig(cfg);
    card.hass = h;
    const editor = card.constructor.getConfigElement();
    editor.setConfig(cfg);
    editor.hass = h;
    const hint = editor.shadowRoot.querySelector('[data-key="privacy_entity"]').placeholder;
    const check = () => [card.tiles.filter(t => t.player).length,
      card.info.counts[1].textContent];
    const before = check();
    h.states["switch.lens6"].state = "off";
    card.hass = h;
    return [hint, before, check()];
  });
  assert.deepEqual(discovery, ["Auto · switch.lens0", [4, "3/7"], [5, "2/7"]]);
  const totals = await p.evaluate(() => {
    const cameras = Array.from({ length: 7 }, (_, i) => ({ url: "demo" + i }));
    cameras[4].privacy_entity = "switch.private";
    cameras[5].status_entity = "sensor.status";
    cameras[6].power_entity = "switch.printer";
    const data = {
      "switch.private": { state: "on" },
      "sensor.status": { state: "Privat" },
      "switch.demo6_privacy_mode": { state: "on" },
      "switch.printer": { state: "off" },
    };
    card.hass = { states: data };
    card.setConfig({ design: "Kompakt", cameras });
    for (const tile of card.tiles) {
      const v = tile.player?.shadowRoot.querySelector("video");
      if (v) Object.defineProperties(v, {
        paused: { value: false }, readyState: { value: 4 },
      });
    }
    const read = () => {
      card.hass = { states: data };
      return card.info.counts.map(n => n.textContent);
    };
    const first = read();
    data["sensor.status"].state = "Slukket";
    data["switch.private"].state = "unavailable";
    return [first, read()];
  });
  assert.deepEqual(totals, [
    ["4/7", "3/7", "0/7", "0/7"],
    ["4/7", "1/7", "1/7", "1/7"],
  ]);

  for (const design of ["Kompakt", "Kontrolrum"]) {
    const aligned = await p.evaluate((design) => {
      card.setConfig({ ...card.config, design });
      return card.info.counts.every((node) => {
        const value = node.getBoundingClientRect();
        const row = node.parentElement.getBoundingClientRect();
        return value.width > 0 && value.top >= row.top &&
          value.bottom <= row.bottom && Math.abs(value.right - row.right) < 1;
      });
    }, design);
    assert.ok(aligned, design + " counts must align with their own rows");
  }

  for (const design of ["Kompakt", "Kontrolrum"]) {
    for (const [status_design] of panels) for (const height of [420, 610, 840]) {
      const fits = await p.evaluate(({ design, height, status_design }) => {
        card.setConfig({ ...card.config, design, height, status_design });
        const { box, counts, channels, print } = card.info;
        if (!!print !== ["bridge", "tape"].includes(status_design)) return ["printer"];
        if (counts.length !== 4 || channels.length !== 7 ||
          counts.reduce((sum, node) => sum + Number(node.textContent), 0) !== 7 ||
          !box.textContent.includes("Aktiv")) return ["structure"];
        channels[2].click();
        if (card.zoom !== 2 || !box.hidden) return ["zoom"];
        card.focusTile(2);
        return [...box.querySelectorAll("section, div, button, footer, header, output")]
            .filter(n => n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1)
          .map(n => [n.tagName, n.textContent, n.clientWidth, n.scrollWidth, n.clientHeight, n.scrollHeight]);
      }, { design, height, status_design });
      assert.deepEqual(fits, [], design + " " + status_design + " at " + height);
    }
  }
  await p.evaluate(() => {
    let editor = (window.editor = card.constructor.getConfigElement());
    editor.setConfig(config);
    editor.hass = { states };
    editor.addEventListener("config-changed", (e) => {
      window.changed = e.detail.config;
      card.setConfig(changed);
    });
    document.querySelector("main").replaceChildren(editor);
  });
  assert.equal(await p.locator("[data-key=design] option").count(), 15);
  assert.equal(await p.locator("[data-key=status_design] option").count(), 5);
  assert.deepEqual(await p.locator("[data-key=design] option").allTextContents(),
    designs.map(d => d.name));
  assert.deepEqual(await p.locator("[data-key=status_design] option").allTextContents(),
    ["Original", "Kommandobro", "Båndstation", "Grafit", "Vakuum"]);
  await p.locator("[data-key=design]").selectOption("Kontrolrum");
  await p.locator(".add").click();
  assert.equal(await p.evaluate(() => changed.cameras.length), 2);
  await p.locator("[data-key=url]").last().fill("gate");
  await p.locator("[data-key=url]").last().press("Tab");
  assert.equal(await p.evaluate(() => changed.cameras[1].url), "gate");
  await p.locator(".danger").last().click();
  assert.equal(await p.evaluate(() => changed.cameras.length), 1);
  assert.deepEqual(errors, []);
  console.log("PASS: player lifecycle, privacy, zoom, layout, editor");
} finally {
  await browser.close();
}
