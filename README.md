# CameraPulse

A Home Assistant dashboard card for one or more WebRTC feeds. Choose from 15 layouts, reorder cameras and adjust spacing in the Danish or English visual editor.

![CameraPulse and its visual editor, using a simulated woodland feed](assets/camerapulse.jpg)

## Installation

1. Install and configure [WebRTC Camera](https://github.com/AlexxIT/WebRTC). Check that its dashboard card plays your stream.
2. Add `direhawks/camerapulse` as a custom **Dashboard** repository in HACS, install CameraPulse and reload the browser.
3. Add **CameraPulse** to a dashboard. Enter a go2rtc stream name or select a camera entity. An entity takes priority over a stream name. Keep credentials out of dashboard YAML.

```yaml
type: custom:camerapulse-card
design: Pulse
language: en
cameras:
  - name: Woodland trail
    url: forest_demo
```

The first ten designs use their original arrangement with seven cameras, the last five with four. Other counts use adaptive rows. Set columns to Auto for presets or specify a count to override the arrangement. Tap a feed to enlarge it within the card and tap Back to return. Use **Contain** to avoid cropping.

Each camera accepts `url` or `entity`, optional `name`, `mode`, `ui`, `muted`, `digital_ptz` and `media_players`. Defaults are WebRTC, controls on, muted, digital zoom off. A global media player list is inherited. A green dot indicates playback when video state is detectable.

- `privacy_entity` permits playback only in the off state. This is a display safeguard, not access control.
- The summary checks an explicit privacy switch first, then an exact `switch.<camera_object_id_or_stream_name>_privacy_mode` match. Set the switch explicitly for other names. Without a switch, a status sensor reporting Private, Privat or Privacy Mode also indicates privacy. Video text is not analyzed. Camera off or status Off/Slukket counts as off. Unconfirmed playback counts as unavailable.
- `status_entity` shows a state badge. For print time, use `power_entity` and `remaining_entity` (decimal hours) instead.
- No card-mod dependency. Keep WebRTC Camera installed.

## Development

Run `npm ci`, `npm run build`, `npm test` and `CHROME_PATH=/path/to/chrome npm run test:browser`. Browser tests simulate the child player. Verify real streams on the target installation.
