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
- Leave the privacy field blank for automatic matching. The editor shows the detected switch. CameraPulse looks for a single privacy switch on the camera’s Home Assistant device. Stream names can match a camera object ID or a unique camera device name. Arbitrary URLs cannot identify a device.
- The previous exact switch-name fallback still works without a registry match. For ambiguous names or shared devices, select the switch manually. Manual settings take priority. Video text is not analyzed.
- `status_entity` shows a state badge. For print time, use `power_entity` and `remaining_entity` (decimal hours) instead.
- No card-mod dependency. Keep WebRTC Camera installed.

## Development

Run `npm ci`, `npm run build`, `npm test` and `CHROME_PATH=/path/to/chrome npm run test:browser`. Browser tests simulate the child player. Verify real streams on the target installation.

Choose **Layout and spacing → Status panel** in Kompakt or Kontrolrum with automatic columns. Kommandobro (`bridge`) and Båndstation (`tape`) support printer status. Grafit (`graphite`) and Vakuum (`vacuum`) omit it. Tap a channel to enlarge it. Retired `status_design` values fall back to Classic.
