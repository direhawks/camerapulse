import designs from "./designs.json" with { type: "json" };
export { designs };
export const indexOfDesign = (c) =>
  Math.max(
    0,
    designs.findIndex((d) => d.name === c.design),
  );
export function layout(n, k, columns = 0) {
  if (!n) return [];
  const rows = designs[k].layout.split("/");
  if (!columns && n === (k < 10 ? 7 : 4)) {
    return [...new Set(rows.join(""))].map((ch) => {
      const y = rows.findIndex((r) => r.includes(ch)),
        r = rows[y];
      return {
        id: ch === "h" ? -1 : ch.charCodeAt(0) - 97,
        area: [
          1 + y,
          1 + r.indexOf(ch),
          1 + y + rows.filter((x) => x.includes(ch)).length,
          2 + r.lastIndexOf(ch),
        ],
      };
    });
  }
  let ids = Array.from({ length: n }, (_, i) => i),
    out = [];
  if (!columns && n > 1 && [1, 6].includes(k))
    ids.splice(k === 1 ? n : Math.floor(n / 2), 0, -1);
  const count = ids.length,
    cols = Math.min(
      count,
      Math.max(1, Math.floor(+columns || Math.ceil(Math.sqrt(count)))),
    ),
    height = Math.ceil(count / cols);
  let sizes = Array.from(
    { length: height },
    (_, i) => Math.floor(count / height) + (i < count % height ? 1 : 0),
  );
  if (!columns) {
    if ([3, 8].includes(k)) sizes.reverse();
    if ([2, 4, 5, 7, 9, 12, 14].includes(k) && n > 1) {
      if ([4, 9].includes(k)) ids.unshift(ids.pop());
      const lead = k === 5 && n >= 4 ? 2 : 1,
        rest = n - lead;
      const lines = Math.ceil(rest / Math.max(3, cols));
      sizes = [
        lead,
        ...Array.from(
          { length: lines },
          (_, i) => Math.floor(rest / lines) + (i < rest % lines ? 1 : 0),
        ),
      ];
    }
  } else sizes = sizes.map((_, i) => Math.min(cols, count - i * cols));
  const width = [...new Set(sizes)].reduce((a, b) => a * b, 1);
  let y = 1;
  sizes.forEach((size, row) => {
    const end =
      y + (row === 0 && size === 1 && sizes[1] > 1 && !columns ? 2 : 1);
    for (let x = 0; x < size; x++)
      out.push({
        id: ids.shift(),
        area: [y, 1 + (x * width) / size, end, 1 + ((x + 1) * width) / size],
      });
    y = end;
  });
  return out;
}
export function remaining(power, value, en = false) {
  if (power === "off") return en ? "Off" : "Slukket";
  if (
    power !== "on" ||
    value == null ||
    value === "" ||
    !Number.isFinite(+value) ||
    +value < 0
  )
    return en ? "Unavailable" : "Utilgængelig";
  if (+value === 0) return en ? "Idle / Done" : "Inaktiv / Færdig";
  const m = Math.max(1, Math.round(value * 60));
  return en
    ? Math.floor(m / 60) + "h " + (m % 60) + "m remaining"
    : Math.floor(m / 60) + " t " + (m % 60) + " min tilbage";
}

export const panels = [
  ["instrument", "01 · Instrumentpanel"],
  ["nixie", "02 · Nixie Retro"],
  ["neon", "03 · Glass Neon"],
  ["matrix", "04 · Matrix Tech"],
  ["blueprint", "05 · Blueprint"],
  ["glass", "06 · Minimal Glass"],
  ["split_flap", "07 · Retro Split-Flap"],
  ["hud", "08 · Cyber HUD"],
  ["nordic", "09 · Dansk Design"],
  ["future", "10 · Futuristisk 3D"],
];
