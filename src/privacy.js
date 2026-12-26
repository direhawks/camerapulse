// Home Assistant replaces its registry maps independently of live state updates.
const indexes = new WeakMap();
const slug = (name) => typeof name === "string" && name.trim().toLowerCase().replace(/[ -]+/g, "_");
const privacyName = /(?:^|_)(?:privacy(?:_mode|_switch)?|private_mode|privatliv(?:stilstand|smodus)?|privattilstand|privat_tilstand|privat_funktion|privat)$/;
function indexFor(entities, devices) {
  const cached = indexes.get(entities);
  if (cached && cached.devices === devices) return cached;
  const aliases = new Map(), switches = new Map();
  for (const [id, entry] of Object.entries(entities)) {
    const device = entry?.device_id;
    if (!device || entry.disabled_by) continue;
    if (id.startsWith("camera.")) {
      const info = devices?.[device];
      for (const name of [info?.name_by_user, info?.name]) {
        const key = slug(name);
        if (!key) continue;
        if (!aliases.has(key)) aliases.set(key, new Set());
        aliases.get(key).add(device);
      }
    } else if (id.startsWith("switch.")) {
      if (!switches.has(device)) switches.set(device, []);
      switches.get(device).push(id);
    }
  }
  const index = { aliases, switches, devices };
  indexes.set(entities, index);
  return index;
}

export function privacySwitch(cam, hass) {
  if (cam.privacy_entity) return cam.privacy_entity;
  if (!hass) return null;
  const alias = cam.entity ? cam.entity.split(".")[1] : slug(cam.url);
  const simple = /^[a-z0-9_]+$/.test(alias || "");
  const legacy = simple && "switch." + alias + "_privacy_mode";
  const entities = hass.entities;
  if (entities) {
    const { aliases, switches } = indexFor(entities, hass.devices);
    const camera = cam.entity || (simple && "camera." + alias);
    let device = entities[camera]?.device_id;
    if (!device && !cam.entity && simple) {
      const matches = aliases.get(alias);
      if (matches?.size > 1) return null;
      device = matches?.values().next().value;
    }
    if (device) {
      const candidates = (switches.get(device) || []).filter(id => {
        const entry = entities[id];
        return [id.slice(7), entry.translation_key, entry.original_name,
          entry.name, hass.states[id]?.attributes?.friendly_name]
          .some(name => name && privacyName.test(slug(name)));
      });
      if (candidates.length === 1) return candidates[0];
      if (candidates.length > 1) return null;
      if (entities[legacy]?.device_id && entities[legacy].device_id !== device)
        return null;
    }
  }
  return legacy && hass.states[legacy] ? legacy : null;
}
