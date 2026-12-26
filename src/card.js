import { privacySwitch } from "./privacy.js";
import css from "./wall.css";
import "./editor.js";
import { panels, indexOfDesign, layout, remaining } from "./model.js";
function setText(node, value) {
  if (node.textContent !== value) node.textContent = value;
}
const el = (parent, tag, text = "") => {
  let e = document.createElement(tag);
  e.textContent = text;
  parent.append(e);
  return e;
};
class CameraPulse extends HTMLElement {
  static getConfigElement() {
    return document.createElement("camerapulse-editor");
  }
  static getStubConfig() {
    return { design: "Nordisk", cameras: [{ name: "Kamera 1", url: "" }] };
  }
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.tiles = [];
    this.zoom = -1;
  }
  setConfig(c) {
    if (!Array.isArray(c.cameras))
      throw Error("CameraPulse · cameras must be a list");
    if (JSON.stringify(c) === JSON.stringify(this.config)) return;
    this.config = structuredClone(c);
    this.en = c.language === "en";
    this.render();
  }
  set hass(h) {
    this.h = h;
    this.update();
  }
  connectedCallback() {
    this.update();
    this.timer = setInterval(() => {
      this.clock();
      this.playback();
    }, 1000);
  }
  disconnectedCallback() {
    clearInterval(this.timer);
  }
  getCardSize() {
    return Math.ceil(
      (this.config?.height || this.clientWidth / 1.6 || 300) / 50,
    );
  }
  t(a, b) {
    return this.en ? b : a;
  }
  render() {
    const c = this.config,
      k = indexOfDesign(c);
    this.shadowRoot.replaceChildren();
    el(this.shadowRoot, "style", css);
    let card = el(this.shadowRoot, "ha-card"),
      wall = (this.wall = el(card, "div"));
    wall.id = "wall";
    wall.className = "s" + k;
    this.tiles = [];
    this.zoom = -1;
    this.info = null;
    let plan = layout(c.cameras.length, k, c.columns);
    if (!plan.length) {
      wall.textContent = this.t("Tilføj et kamera", "Add a camera");
      return;
    }
    for (let [key, axis] of [
      ["gridTemplateRows", 2],
      ["gridTemplateColumns", 3],
    ])
      wall.style[key] =
        "repeat(" +
        (Math.max(...plan.map((p) => p.area[axis])) - 1) +
        ",minmax(0,1fr))";
    for (let key of ["gap", "padding", "height"])
      if (c[key] != null && (+c[key] > 0 || key !== "height"))
        wall.style[key] = +c[key] + "px";
    if (c.background) wall.style.backgroundColor = c.background;
    if (c.label_size) wall.style.setProperty("--label", +c.label_size + "px");
    if (c.height) wall.style.aspectRatio = "auto";
    for (let { id, area } of plan) {
      let box = el(wall, "article");
      box.style.gridArea = area.join("/");
      if (c.radius != null) box.style.borderRadius = +c.radius + "px";
      if (id === -1) {
        const labels = this.en
          ? ["Active", "Private", "Off", "Unavailable"]
          : ["Aktiv", "Privat", "Slukket", "Utilgængelig"];
        if (panels.some(([id]) => id === c.status_design)) {
          box.className = "console";
          const panel = el(box, "section");
          panel.className = c.status_design;
          const header = el(panel, "header");
          const brand = el(header, "div");
          brand.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 20"><path d="M2 5h5l2-3h6l2 3h5v13H2Z"/><circle cx="12" cy="11" r="4"/></svg>CameraPulse';
          const total = c.cameras.length;
          const time = el(header, "small", total + " " +
            (this.en ? (total === 1 ? "CAMERA" : "CAMERAS") : (total === 1 ? "KAMERA" : "KAMERAER")));
          const bank = el(panel, "div");
          bank.className = "bank";
          const rows = Math.ceil(total / 8);
          bank.style.gridTemplateColumns = "repeat(" + Math.ceil(total / rows) + ",1fr)";
          bank.style.fontSize = Math.min(1, 1.65 / rows) + "em";
          const channels = c.cameras.map((cam, index) => {
            const button = el(bank, "button");
            button.type = "button";
            button.className = "ch";
            el(button, "span");
            button.append(String(index + 1).padStart(2, "0"));
            button.onclick = () => this.focusTile(index);
            return button;
          });
          const stats = el(panel, "div");
          stats.className = "stats";
          const counts = labels.map((label, index) => {
            const stat = el(stats, "div");
            stat.className = "stat";
            stat.dataset.state = index;
            const key = el(stat, "div");
            key.className = "key";
            el(key, "span");
            key.append(label);
            return el(stat, "output");
          });
          const print = ["bridge", "tape"].includes(c.status_design)
            ? el(panel, "footer") : null;
          this.info = { box, time, counts, print, channels, labels };
          continue;
        }
        box.className = "info";
        el(box, "em", "CameraPulse");
        this.info = {
          box,
          time: el(box, "span"),
          counts: labels.map(label => {
            const row = el(box, "div", label);
            return el(row, "output");
          }),
          print: el(box, "small"),
        };
        continue;
      }
      let cam = c.cameras[id],
        name = cam.name || "Camera " + (id + 1);
      let tile = {
        id,
        box,
        cam,
        msg: el(box, "div"),
        label: el(box, "b", name),
        time: el(box, "i"),
        badge: el(box, "strong"),
      };
      tile.msg.className = "message";
      tile.label.hidden = c.names === false;
      tile.time.hidden = c.clock === false;
      box.tabIndex = 0;
      box.setAttribute("role", "button");
      box.setAttribute("aria-label", name);
      const back = el(box, "button", this.t("Tilbage", "Back"));
      back.className = "back";
      box.onclick = (e) => {
        if (
          e
            .composedPath()
            .some(
              (x) =>
                x !== back &&
                x.matches?.(
                  "button,input,select,a,ha-icon-button,[role=slider],.fullscreen,.screenshot,.pictureinpicture,.volume,.controls",
                ),
            )
        )
          return;
        this.focusTile(id);
      };
      box.onkeydown = (e) => {
        if (e.target === box && ["Enter", " ", "Escape"].includes(e.key)) {
          e.preventDefault();
          this.focusTile(e.key === "Escape" ? -1 : id);
        }
      };
      this.tiles.push(tile);
    }
    this.update();
    this.clock();
    if (!customElements.get("webrtc-camera"))
      customElements.whenDefined("webrtc-camera").then(() => {
        if (this.wall === wall && this.isConnected) this.update();
      });
  }
  focusTile(id) {
    this.zoom = this.zoom === id ? -1 : id;
    this.wall.classList.toggle("zoom", this.zoom >= 0);
    for (let t of this.tiles) {
      t.box.hidden = this.zoom >= 0 && this.zoom !== t.id;
      t.box.classList.toggle("zoomed", this.zoom === t.id);
      t.box.setAttribute("aria-expanded", String(this.zoom === t.id));
      t.player?.style.setProperty(
        "--cp-fit",
        this.zoom >= 0 ? "contain" : this.config.fit || "cover",
      );
    }
    if (this.info) this.info.box.hidden = this.zoom >= 0;
  }
  clock() {
    let now = new Date().toTimeString().slice(0, 8);
    if (this.info && (!this.info.channels || this.config.clock !== false))
      setText(this.info.time, now.slice(0, 5));
    for (let t of this.tiles) if (!t.time.hidden) setText(t.time, now);
  }
  playback() {
    const counts = [0, 0, 0, 0];
    for (let t of this.tiles) {
      let p = t.player,
        v = p?.shadowRoot?.querySelector("video") || p?.querySelector("video");
      const running = !t.blocked && !!v && !v.paused && !v.ended && !v.error && v.readyState >= 2;
      t.box.classList.toggle("playing", running);
      const state = t.blocked || (running ? 0 : 3);
      counts[state]++;
      const channel = this.info?.channels?.[t.id];
      if (channel && channel.dataset.state !== String(state)) {
        channel.dataset.state = state;
        channel.title = t.label.textContent + " · " + this.info.labels[state];
        channel.setAttribute("aria-label", channel.title);
      }
    }
    this.info?.counts.forEach((node, i) =>
      setText(node, this.info.channels ? String(counts[i]).padStart(2, "0")
        : counts[i] + "/" + this.tiles.length),
    );
  }
  update() {
    if (!this.h || !this.isConnected) return;
    let state = (id) => this.h.states[id]?.state,
      summary = "";
    for (let t of this.tiles) {
      const { cam, box } = t,
        camera = this.h.states[cam.entity],
        status = state(cam.status_entity)?.trim().toLowerCase(),
        privacyId = privacySwitch(cam, this.h),
        privacy = privacyId
          ? state(privacyId)
          : ["private", "privat", "privacy", "privacy mode", "privacy mode is on"].includes(status)
            ? "on"
            : "off";
      const off = camera?.state === "off" || ["off", "slukket"].includes(status);
      const unavailable = ["unknown", "unavailable"].includes(camera?.state);
      t.blocked = privacy === "on" ? 1 : privacy !== "off" || unavailable ? 3 : off ? 2 : 0;
      let reason =
        privacy === "on"
          ? this.t("Privat", "Private")
          : privacy !== "off"
            ? this.t("Ukendt privatstatus", "Privacy unknown")
            : !cam.url && !cam.entity
              ? this.t("Angiv stream", "Enter stream")
              : !customElements.get("webrtc-camera")
                ? this.t("Indlæs WebRTC Camera", "Load WebRTC Camera")
                : "";
      box.classList.toggle("privacy", privacy !== "off");
      let badge = cam.power_entity
        ? remaining(
            state(cam.power_entity),
            state(cam.remaining_entity),
            this.en,
          )
        : cam.status_entity
          ? (state(cam.status_entity) ?? "—")
          : "";
      if (cam.power_entity && badge) summary = "3D-printer · " + badge;
      setText(t.badge, badge);
      t.badge.hidden = !badge;
      box.classList.toggle("printer", !!badge);
      if (reason) {
        t.player?.remove();
        t.player = null;
        t.error = null;
        box.classList.remove("playing");
      } else if (!t.player && !t.error) {
        try {
          const p = document.createElement("webrtc-camera");
          p.style.setProperty(
            "--cp-fit",
            this.zoom === t.id ? "contain" : this.config.fit || "cover",
          );
          p.setConfig({
            type: "custom:webrtc-camera",
            ...(cam.entity ? { entity: cam.entity } : { url: cam.url }),
            ui: cam.ui ?? true,
            digital_ptz: cam.digital_ptz ?? false,
            muted: cam.muted ?? true,
            mode: cam.mode || "webrtc",
            media_players: cam.media_players ?? this.config.media_players ?? [],
            style:
              ":host,ha-card,.container,video{height:100%!important;width:100%!important;max-height:none!important}video{object-fit:var(--cp-fit,cover)!important;aspect-ratio:auto!important}.mode{display:none}",
          });
          p.hass = this.h;
          box.prepend(p);
          t.player = p;
        } catch {
          t.error = this.t("Kontrollér stream", "Check stream");
        }
      } else if (t.player) {
        t.player.hass = this.h;
      }
      setText(t.msg, reason || t.error || "");
      t.msg.hidden = !t.msg.textContent;
    }
    if (this.info?.print) {
      if (this.info.channels && summary) {
        const footer = this.info.print;
        if (!footer.firstChild) {
          el(footer, "div", "3D-printer");
          el(footer, "output");
        }
        setText(footer.lastChild, summary.slice("3D-printer · ".length));
        footer.classList.toggle("powered", this.tiles.some(t =>
          t.cam.power_entity && state(t.cam.power_entity) === "on"));
      } else setText(this.info.print, summary);
    }
    this.playback();
  }
}
if (!customElements.get("camerapulse-card")) {
  customElements.define("camerapulse-card", CameraPulse);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "camerapulse-card",
    name: "CameraPulse",
    description: "WebRTC camera wall · adaptive layouts",
    preview: true,
  });
}
