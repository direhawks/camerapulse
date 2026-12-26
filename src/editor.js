import { privacySwitch } from "./privacy.js";
import css from "./editor.css";
import { designs } from "./model.js";
function add(p, tag, label = "") {
  let e = document.createElement(tag);
  e.textContent = label;
  p.append(e);
  return e;
}
class Editor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }
  set hass(h) {
    this.h = h;
    if (this.list) this.fillList();
    this.showPrivacy();
  }
  showPrivacy() {
    this.shadowRoot.querySelectorAll('[data-key="privacy_entity"]').forEach((input, i) => {
      const cam = this.c.cameras[i];
      if (!cam) return;
      const detected = privacySwitch(cam, this.h);
      input.placeholder = detected ? "Auto · " + detected :
        this.c.language === "en" ? "No automatic match" : "Intet automatisk match";
      input.title = input.value || input.placeholder;
    });
  }
  fillList() {
    let keys = Object.keys(this.h?.states || {}).filter((x) =>
      /^(sensor|binary_sensor|switch|input_boolean|media_player|camera)\./.test(
        x,
      ),
    );
    if (this.list.childElementCount === keys.length) return;
    this.list.replaceChildren();
    for (let key of keys) add(this.list, "option").value = key;
  }
  setConfig(c) {
    if (JSON.stringify(c) === JSON.stringify(this.c)) return;
    this.c = structuredClone(c);
    this.c.cameras ??= [];
    this.draw();
    this.showPrivacy();
  }
  emit(redraw = false) {
    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config: structuredClone(this.c) },
        bubbles: true,
        composed: true,
      }),
    );
    if (redraw) this.draw();
    this.showPrivacy();
  }
  draw() {
    const root = this.shadowRoot,
      c = this.c,
      t = (d, e) => (c.language === "en" ? e : d);
    const open = [...root.querySelectorAll("details")].map((d) => d.open);
    root.replaceChildren();
    add(root, "style", css);
    let s = add(root, "section");
    s.dataset.theme = c.theme || "auto";
    this.list = add(s, "datalist");
    this.list.id = "entities";
    this.fillList();
    let n = 0;
    const group = (title, parent = s) => {
      let d = add(parent, "details");
      d.open = open[n++] ?? false;
      add(d, "summary", title);
      return d;
    };
    const row = (p, cls = "grid") => {
      let r = add(p, "div");
      r.className = cls;
      return r;
    };
    const button = (p, title, click, cls = "") => {
      let b = add(p, "button", title);
      b.type = "button";
      b.className = cls;
      b.onclick = click;
      return b;
    };
    const field = (p, obj, key, title, def = "", opts = null) => {
      let label = add(p, "label", title),
        e = add(label, opts ? "select" : "input");
      e.dataset.key = key;
      if (opts)
        for (let [value, caption] of opts)
          add(e, "option", caption).value = value;
      if (key.endsWith("_entity") || key === "entity")
        e.setAttribute("list", "entities");
      let val = obj[key] ?? def;
      e.value = Array.isArray(val) ? val.join(", ") : String(val);
      e.onchange = () => {
        let v = e.value.trim();
        if (!v) delete obj[key];
        else
          obj[key] =
            key === "media_players"
              ? v
                  .split(",")
                  .map((a) => a.trim())
                  .filter(Boolean)
              : typeof def === "boolean"
                ? v === "true"
                : v;
        this.emit(["theme", "language", "name"].includes(key));
      };
      return e;
    };
    const toggle = (p, obj, key, title, def = true) =>
      field(p, obj, key, title, def, [
        [true, t("Ja", "Yes")],
        [false, t("Nej", "No")],
      ]);
    const slider = (p, key, title, min, max, def) => {
      let label = add(p, "label", title),
        value = add(label, "output"),
        input = add(label, "input");
      Object.assign(input, { type: "range", min, max, value: c[key] ?? def });
      input.dataset.key = key;
      const show = () =>
        (value.textContent =
          +input.value === 0 &&
          ["columns", "height", "label_size"].includes(key)
            ? "Auto"
            : input.value + (key === "columns" ? "" : " px"));
      show();
      input.oninput = show;
      input.onchange = () => {
        c[key] = +input.value;
        this.emit();
      };
    };
    let top = row(s);
    field(top, c, "language", t("Sprog", "Language"), "da", [
      ["da", "Dansk"],
      ["en", "English"],
    ]);
    field(top, c, "theme", t("Menutema", "Editor theme"), "auto", [
      ["auto", "Auto"],
      ["dark", t("Mørk", "Dark")],
      ["light", t("Lys", "Light")],
    ]);
    field(
      s,
      c,
      "design",
      "Design",
      "Nordisk",
      designs.map((d, i) => [
        d.name,
        (i < 10 ? "Security2 · " + (i + 1) : "Security · " + (i - 9)) +
          " · " +
          d.name,
      ]),
    );
    add(
      s,
      "small",
      t(
        "Automatisk tilpasning til antallet af kameraer.",
        "Automatically adapts to your camera count.",
      ),
    );
    let d = group(t("Layout og afstande", "Layout and spacing")),
      g = row(d);
    field(g, c, "status_design", t("Statuspanel", "Status panel"), "classic", [
      ["classic", t("Original", "Classic")],
      ["split_flap", "07 · Retro Split-Flap"],
    ]);
    add(d, "small", t("Statuspanel vises i Kompakt og Kontrolrum med automatiske kolonner.",
      "Status panel appears in Kompakt and Kontrolrum with automatic columns."));
    slider(g, "columns", t("Kolonner", "Columns"), 0, 12, 0);
    slider(g, "height", t("Højde", "Height"), 0, 1600, 0);
    slider(g, "gap", t("Mellemrum", "Gap"), 0, 40, 5);
    slider(g, "padding", t("Indvendig margen", "Padding"), 0, 48, 5);
    slider(g, "radius", t("Hjørner", "Corners"), 0, 48, 12);
    slider(g, "label_size", t("Tekststørrelse", "Text size"), 0, 36, 0);
    field(g, c, "fit", t("Billede", "Image"), "cover", [
      ["cover", t("Udfyld", "Cover")],
      ["contain", t("Hele billedet", "Contain")],
    ]);
    field(g, c, "background", t("Baggrund", "Background"), "#161c20").type =
      "color";
    toggle(g, c, "names", t("Vis navne", "Show names"));
    toggle(
      g,
      c,
      "clock",
      t("Vis ur i relevante designs", "Clock where supported"),
    );
    button(d, t("Nulstil layout", "Reset layout"), () => {
      for (let k of [
        "columns",
        "height",
        "gap",
        "padding",
        "radius",
        "label_size",
        "fit",
        "background",
        "names",
        "clock",
      ])
        delete c[k];
      this.emit(true);
    });
    field(
      group(t("Afspilning", "Playback")),
      c,
      "media_players",
      t("Medieafspillere (kommasepareret)", "Media players (comma separated)"),
    );
    const cams = group(t("Kameraer", "Cameras") + " · " + c.cameras.length);
    c.cameras.forEach((a, i) => {
      let sub = group(i + 1 + " · " + (a.name || t("Kamera", "Camera")), cams),
        grid = row(sub);
      field(grid, a, "name", t("Navn", "Name"));
      field(grid, a, "url", t("Streamnavn / URL", "Stream name / URL"));
      field(
        grid,
        a,
        "entity",
        t("Kameraenhed (valgfri)", "Camera entity (optional)"),
      );
      field(grid, a, "privacy_entity", t("Privatkontakt", "Privacy switch"));
      field(grid, a, "status_entity", t("Statussensor", "Status sensor"));
      field(grid, a, "power_entity", t("Printerkontakt", "Printer switch"));
      field(
        grid,
        a,
        "remaining_entity",
        t("Resttid i timer", "Hours remaining"),
      );
      field(grid, a, "mode", t("Videotilstand", "Video mode"), "webrtc");
      toggle(grid, a, "ui", t("Kontrolknapper", "Controls"));
      toggle(grid, a, "muted", t("Lydløs", "Muted"));
      toggle(grid, a, "digital_ptz", t("Digital zoom", "Digital zoom"), false);
      const actions = row(sub, "row");
      for (let j of [-1, 1])
        button(actions, j < 0 ? "↑" : "↓", () => {
          [c.cameras[i], c.cameras[i + j]] = [c.cameras[i + j], a];
          this.emit(true);
        }).disabled = !c.cameras[i + j];
      button(
        actions,
        t("Fjern", "Remove"),
        () => {
          c.cameras.splice(i, 1);
          this.emit(true);
        },
        "danger",
      );
    });
    button(
      s,
      t("+ Tilføj kamera", "+ Add camera"),
      () => {
        c.cameras.push({
          name: t("Kamera ", "Camera ") + (c.cameras.length + 1),
          url: "",
        });
        this.emit(true);
        let all = root.querySelectorAll("details");
        all[2].open = true;
        all[all.length - 1].open = true;
        all[all.length - 1].querySelector("input").focus();
      },
      "add",
    );
  }
}
if (!customElements.get("camerapulse-editor"))
  customElements.define("camerapulse-editor", Editor);
