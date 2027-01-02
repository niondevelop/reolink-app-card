# Configuration

[← README](../README.md) · [Features](features.md) · [Configuration](configuration.md) · [Examples](examples.md) · [Camera compatibility](camera-compatibility.md) · [Notifications](notifications.md) · [Blueprints](blueprints.md) · [Troubleshooting](troubleshooting.md) · [Gallery](gallery.md) · [Development](development.md)

The easiest way is the visual editor: add card → “Reolink App Card”. Everything the editor sets can also be written in YAML. Ready-made setups are in [Examples](examples.md).

- [Minimal example](#minimal-example)
- [Card options](#card-options)
- [Camera options](#camera-options)
- [Entities](#entities)
- [Control panel](#control-panel)
- [Colours](#colours)

## Minimal example

```yaml
type: custom:reolink-app-card
cameras:
  - name: Front door
    entity: camera.front_door_fluent
  - name: Garden
    entity: camera.garden_fluent
```

Any other `camera.*` entity works the same way, e.g. `entity: camera.terrace_hd_stream` for a Tapo camera. See [Camera compatibility](camera-compatibility.md) for what such cameras can do.

## Card options

| Option                    | Default       | Description |
| ------------------------- | ------------- | ----------- |
| `cameras`                 | –             | **Required.** List of cameras (see below) |
| `audio`                   | `manual`      | Audio output: `manual` (live view starts muted, sound with the speaker button) or `auto` (sound on as soon as the live view runs; browsers only allow this after you tapped the page once) |
| `default_quality`         | `fluent`      | Start quality: `fluent`, `balanced` or `clear`. The quality you pick is remembered per camera on each device. If a camera lacks the level (in Home Assistant the Reolink “Clear” stream is disabled by default), the next lower one runs without losing your choice |
| `live_timeout`            | `300`         | Seconds after which the live view pauses. `0` = no limit. Can also be set per camera; in the grid the shortest applies |
| `live_timeout_mode`       | `fixed`       | When the live limit starts counting: `fixed` = from the start of the live view; `idle` = from the last tap, click, key, scroll or zoom in the card, so the live view only pauses when nobody uses it. In `idle` mode, two-way audio keeps the live view open for the live limit instead of 60 s |
| `talk_mode`               | `ptt`         | Two-way audio: `ptt` (press and hold to talk, the camera sound is muted meanwhile) or `open` (microphone open for the whole call) |
| `auto_live`               | `true`        | Start the live view automatically when the card becomes visible |
| `auto_switch`             | `true`        | Jump to the camera that detected something. Can also be set per camera |
| `detection_badge`         | `true`        | Show the detection (person, vehicle …) at the top of the image while the camera sees it. `false` hides it; events, timeline and recordings stay. Can also be set per camera |
| `alert_seconds`           | `8`           | How long the detection notice stays visible |
| `alert_other_only`        | `false`       | Also no detection notice in the grid view (all cameras are on screen there). In the single view the card never shows a notice for the camera on screen, its detection chips already show it |
| `playback_preload`        | automatic     | Download recordings completely before playing. Default: only on iPhone/iPad, because iOS can't play the Reolink integration's playback URL otherwise (it doesn't support range requests). `true`/`false` forces it. Only for clips that come as a video file (e.g. Reolink through a Hub/NVR before Home Assistant 2026.12, `media_folder`): recordings that Home Assistant serves as HLS always play through Home Assistant's HLS player, and this option has no effect there. Since Home Assistant 2026.12 that is all Reolink recordings (see [Troubleshooting](troubleshooting.md#common-questions)) |
| `autoplay_next`           | `true`        | Play the next clip when a clip ends |
| `playback_order`          | `newest_first` | Which clip is the next one (button and `autoplay_next`): `newest_first` plays the older one, `oldest_first` the newer one, so events play in the order they happened. The arrow keys ←/→ always go to the older/newer clip. Can also be set per camera |
| `playback_start`          | `detection`   | Where a clip starts: `detection` jumps to 3 s before the first detection in the clip (from the history of the camera's person/vehicle/animal/visitor/motion sensor in Home Assistant, like the Reolink app); without a matching entry, and for continuous recordings, it starts at the beginning. `beginning` always starts at the beginning |
| `split_recordings`        | `true`        | Splits long recordings (10 minutes or more, e.g. continuous recording on a Home Hub Pro or NVR) into single events: time, type and length come from the history of the camera's detection sensors in Home Assistant; a tap jumps 3 s before the detection, the timeline marks the detections on top of the faint recording. Works for Reolink cameras and for other cameras with `media_folder` and detection sensors mapped with `entities:`. Without matching sensors or history (older than the recorder keeps), a recording stays one entry. `false` = one entry per recording |
| `playback_badge`          | `true`        | Show the time of the clip at the top of the image during playback. `false` hides it, e.g. when the camera already burns the time into the video. Can also be set per camera |
| `detections`              | all           | Detections the card reacts to: notice, red mark, jump to the camera, detection chips and event list. A list of `person`, `vehicle`, `animal`, `motion`, `smart` (zones and lines), `doorbell`, `package`, `face`, `crying`. Clips without any detection (e.g. continuous recording) always stay in the list. Can also be set per camera |
| `ptz_speed`               | integration   | Speed of pan, tilt and zoom, `1` (very slow) to `64` (fast). The card then moves with `reolink.ptz_move`. The speed set in the Reolink app isn't available in Home Assistant. Can also be set per camera |
| `battery_warning`         | `20`          | Battery warning at or below this charge (%). `0` = off |
| `temperature_warning`     | `45`          | Warning at or above this battery temperature (°C, also when Home Assistant shows °F: the value is converted). `false` = off |
| `temperature_low_warning` | `-10`         | Warning at or below this battery temperature (°C). `false` = off |
| `mode_entity`             | –             | Your own mode selector on top of the card, e.g. an `input_select` with “Away / Home / Night / Off” for your notification automation. Replaces the Reolink scene mode there |
| `mode_icons`              | –             | Custom icons per option, e.g. `{ Night: mdi:weather-night }`. Without it, the card picks fitting icons for common names |
| `show_scene`              | `true`        | Show the Reolink scene mode of the hub. With `mode_entity` only your own mode row is shown, so there is always one mode row at most |
| `show_sd`                 | `true`        | Show the SD card usage (of the selected camera, otherwise of the hub) and the warning when it is almost full |
| `show_hub`                | `true`        | Older option: `false` hides both the scene mode and the SD card usage |
| `show_camera_tabs`        | `true`        | Show the camera selection at the top |
| `show_live_playback`      | `true`        | Show the Live / Playback switch |
| `show_controls`           | `true`        | Show the control panel and PTZ pad under the image |
| `show_settings`           | `true`        | Show the camera settings |
| `start_view`              | `single`      | Start view: `single` (one camera) or `grid` (all cameras in the grid) |
| `thumbnails`              | `true`        | Recording thumbnails in the event list (Home Assistant 2026.12 and later); the coloured event icon then sits small in the bottom right corner. `false` shows icons only |
| `grid_focus`              | `false`       | Grid: the selected camera on top at full width, the others small below |
| `grid_focus_position`     | `bottom`      | With `grid_focus`: the small cameras `bottom` (below), `right` or `left` of the large one. Beside it they form a column as tall as the large picture (from five small cameras several columns); on narrow cards they stay below |
| `aspect_ratio`            | `16:9`        | Image format of the card: `16:9`, `auto` (taken from the camera image, e.g. 4:3 cameras without black bars) or a fixed format like `4:3`, or `split`: a very wide image (e.g. 32:9 of a Duo) cut in two, the left half on top and the right half below, each 16:9 (snapshot and picture in picture show the whole image). Can also be set per camera; in the grid it applies to the large tile with `grid_focus`. Very wide formats (e.g. 32:9) keep a minimum height of 160 px (250 px while the doorbell rings) so the overlays and call buttons fit; the picture then gets black bars |
| `grid_columns`            | auto          | Columns in the grid view (`1`–`4`). Automatic: 2, or 3 with more than four cameras |
| `show_mode`               | `true`        | Show the mode row (your own `mode_entity` or the Reolink scene mode). The SD card usage stays |
| `talk_prepare`            | `false`       | Prepare two-way audio: the live view opens with a silent talk channel, so talking starts at once instead of after a new connection. The channel is only open while the live view runs; the microphone is not used until you talk. Can also be set per camera |
| `buttons`                 | all           | Buttons of the control panel and their order, see [Control panel](#control-panel). Can also be set per camera |
| `hub_prefix`              | automatic     | Common part of the hub entity IDs. Only needed if the hub is not found automatically |
| `hub_entities`            | –             | Set hub entities individually: `scene`, `storage` |
| `language`                | `auto`        | `auto`, `en`, `de`, `fr`, `hr`, `pl`, `ru` or `sl` |
| `layout`                  | `auto`        | Arrangement on a wide card (from about 760 px): `auto` (sidebar right), `right`, `left` or `bottom`. Narrow cards and phones always stack everything |
| `controls_style`          | `dark`        | Colours of the control panel (button bar, PTZ pad, menus): `dark`, `theme` (follows the Home Assistant theme, light or dark) or `custom` with `controls_color` (background) and `controls_icon_color` (icons), as a colour name, `#hex` or `[r, g, b]`. Also per camera. Active buttons keep the accent colour, warnings stay red. In a theme you can also set `reolink-controls-background` and `reolink-controls-icon` |
| `order`                   | `[tabs, mode, camera, switch, controls]` | Order of the areas from top to bottom: `tabs` (camera selection), `mode` (scene mode and SD card), `camera` (picture with warnings), `switch` (Live / Playback), `controls` (control panel with PTZ). Missing areas are added at the end; settings and recordings always stay at the bottom. With a sidebar the order applies to the picture column. In the editor under **Order** |
| `panel`                   | `events`      | Side panel on first open: `events`, `settings` or `none` (collapsed). After that the choice last made on the device applies |
| `playback`                | `true`        | `false` hides the playback tab. It is hidden automatically for cameras that Home Assistant offers no recordings for |
| `doorbell_timeout`        | `30`          | How long the doorbell call screen stays (seconds) |
| `doorbell_sound`          | `true`        | Play a short ring tone on the device when the bell rings |
| `doorbell_fit`            | `contain`     | Picture while the bell rings: `contain` shows the whole picture, `cover` fills the area and crops the edges, like the Reolink app's call screen. Can also be set per camera |
| `talk_app`                | `false`       | `true`: the handset always opens the Reolink app (link from `talk_url`, otherwise automatic on Android). Can also be set per camera |
| `talk_url`                | –             | Optional: open this link (e.g. the Reolink app) with the talk button when two-way audio is not available. Can also be set per camera |

## Camera options

| Option       | Description |
| ------------ | ----------- |
| `entity`     | **Required** (or `prefix`). Any camera stream of the camera, e.g. `camera.front_door_fluent`. The card finds all other entities of the camera from it |
| `prefix`     | Alternative to `entity`: the common part of the entity IDs, e.g. `front_door` for `camera.front_door_fluent` |
| `name`       | Display name |
| `media_name` | Name of the camera in the Reolink media source (Media → Reolink). Needed for playback if it differs from the device name |
| `live_timeout` | Live limit of this camera in seconds (`0` = no limit), e.g. short for battery cameras |
| `aspect_ratio` | Image format of this camera: `16:9`, `auto`, e.g. `4:3`, or `split` (see above) |
| `detections` | Detections of this camera the card reacts to, e.g. `[person]` (see above) |
| `ptz_speed` | Pan/tilt speed of this camera, `1` to `64` (see above) |
| `ptz`        | `onvif`: the pan & tilt pad moves the camera with the Home Assistant action `onvif.ptz` (hold to move, release to stop; zoom buttons too). For cameras added with the ONVIF integration; the editor shows this field only for them. Without it (default) the card uses the buttons of the integration – Reolink cameras are not affected. `ptz_speed` 1–64 becomes the ONVIF speed 0–1 |
| `playback_badge` | `false`: no clip time in the image during playback for this camera |
| `auto_switch` | `false`: the card doesn't jump to this camera on a detection (a notice appears instead); `true` jumps even if the card setting is off |
| `detection_badge` | `false`: no detection at the top of the image for this camera |
| `playback_order` | `oldest_first`: play the clips of this camera in chronological order (see above) |
| `grid`       | `false`: the camera is left out of the grid view and starts no stream there (e.g. battery or solar cameras); it stays in the camera list |
| `talk_app`   | `true`: the handset always opens the Reolink app for this camera (link from `talk_url`, otherwise automatic on Android). Useful when Home Assistant reports two-way audio but no sound reaches the camera (see notes). Can also be set for the whole card |
| `talk_prepare` | Prepare two-way audio for this camera (see above), e.g. only for the doorbell |
| `talk_url`   | Link for the talk button of this camera when two-way audio is not available |
| `controls_style`, `controls_color`, `controls_icon_color` | Colours of the control panel for this camera, as in the [card options](#card-options) |
| `doorbell`   | What rings the bell for this camera: any binary sensor, button, switch, input or event entity. Without it, the visitor sensor of a Reolink doorbell is used if there is one. `false` turns it off |
| `doorbell_fit` | `cover`: the picture fills the area while this camera rings (see above) |
| `lens`       | Cameras with two lenses only: `1` starts with the live view and recordings of the second lens; the arrow in the image switches to the first lens and back. Set automatically when `entity` is a stream of the second lens (`…_lens_1`, `…_objektiv_1`). For a TrackMix on a Hub/NVR the second lens is the telephoto (telephoto stream and recordings); the high-resolution telephoto stream is only used if it is enabled in Home Assistant |
| `entities`   | Override single entities, e.g. `entities: { light: light.my_floodlight }` |
| `playback`   | `false` hides the playback tab for this camera |
| `media_folder` | Play recordings from a folder of your own, e.g. `/media/kuna/front` (under *Media → My media*). Also works for cameras from other makers. Date and time come from the file name (e.g. `2026-12-01_14-30-05.mp4`, `20261201_143005.mp4` or Unix time) or from day folders (`2026-12-01/…` or `2026/12/01/…`, then the time in the name is enough, e.g. `14-30-05.mp4` or `143005.mp4`); clips without a date are listed under “No date” |
| `buttons`    | Own control panel for this camera, see [Control panel](#control-panel) |
| `zoom`       | Start with this crop of the image, e.g. `1.5` for a fisheye lens (1 to 4). Zooming out shows the whole image |
| `zoom_x`, `zoom_y` | Centre of the crop in % of the image width and height (default `50`) |
| `fisheye`    | Flatten the image of a fisheye camera mounted on the `ceiling`, `wall` or `desk`, see [Fisheye cameras](#fisheye-cameras) |

## Fisheye cameras

For cameras that send one round image, such as the Reolink FE-W. The card flattens a section of it, which you can pan, tilt and zoom. The camera itself doesn't move, so every device has its own view.

```yaml
cameras:
  - entity: camera.living_room_clear
    fisheye: ceiling
```

| Option | Description |
| ------ | ----------- |
| `fisheye` | Mounting: `ceiling` (looking down), `wall` or `desk` (looking up) |
| `fisheye_pan`, `fisheye_tilt` | Start view in degrees. Pan: `0` is the top edge of the round image (ceiling, desk) or straight ahead (wall), positive is right. Tilt: `0` is the horizon, `-90` straight down, `90` straight up. Default tilt: `-45` ceiling, `0` wall, `45` desk |
| `fisheye_zoom` | Start zoom, `0.6` to `8`. `1` (default) shows 90° across the longer side |
| `fisheye_fov` | Angle of the lens in degrees (default `180`) |
| `fisheye_x`, `fisheye_y` | Centre of the round image in % of the image width and height (default `50`) |
| `fisheye_radius` | Size of the round image in % (default `100`: it touches the shorter sides of the image) |

- **Moving the view:** drag the image, pinch, or use the mouse wheel (from the start view with ctrl) or the pan & tilt pad. Double-tap zooms in on a spot, another double-tap goes back to the start view. On touch screens, dragging over the image no longer scrolls the page.
- **Original image:** the round button in the image switches between the flattened and the original image.
- **Several views:** add the camera more than once with different start views. Each visible one runs its own stream.
- **Blurry:** use the quality *Clear*, if your browser plays it (it is often H.265).
- **Bent lines or black edges:** adjust `fisheye_fov`, `fisheye_radius` and the centre.
- Snapshot and picture in picture show the original round image.

## Entities

The card finds the entities on its own through the device registry, so it works in any language and with renamed entities. If that's not possible, it falls back to English and German entity IDs (e.g. `camera.<prefix>_fluent`, `camera.<prefix>_standardauflosung` or `camera.<prefix>_fliessend`; for cameras with two lenses, the IDs end in `_lens_N`, `_objektiv_N` or `_linse_N`). Each one can be set with `entities`. The keys are: `cam_sd`, `cam_bal`, `cam_hd`, `snap`, `light`, `siren`, `manual_rec`, `privacy`, `rec`, `pir`, `push`, `daynight`, `battery`, `battery_state`, `battery_temp`, `wifi`, `sleep`, `det_person`, `det_vehicle`, `det_animal`, `det_motion` and the settings `pir_sens`, `ai_person`, `ai_vehicle`, `ai_animal`, `img_bright`, `img_contrast`, `img_sat`, `img_sharp`, `anti_flicker`, `ir_bright`, `fl_mode`, `fl_bright`, `volume`, `post_rec` and more.

Cameras from other makers have none of these entities automatically. Each one can still be mapped with `entities:`, e.g. `entities: { det_person: binary_sensor.terrace_person, light: light.terrace }` – then the matching feature appears (detection notices, spotlight button and so on).

## Control panel

`buttons` lists the buttons of the control panel under the image in the order you want. Built-in buttons: `talk`, `reply` (quick reply), `siren`, `light`, `rec`, `privacy`, `snap`, `ptz`, `q`. A built-in button you leave out is hidden; it only appears if the camera has the feature. The talk button always sits in the middle, the other buttons are spread evenly to its left and right in the listed order.

Your own buttons take an entity or a Home Assistant action:

| Key       | Description |
| --------- | ----------- |
| `entity`  | Light, switch, lock, cover, fan, button, script, scene or automation. **Required** without `tap_action` |
| `name`    | Label (tooltip). Default: name of the entity |
| `icon`    | Icon. Default: icon of the entity |
| `service` | Service to call instead of the default, e.g. `lock.open` for a door opener |
| `tap_action` | A standard Home Assistant action, as in the built-in cards: `url`, `navigate`, `perform-action`, `more-info`, `toggle`, `assist` … Home Assistant runs it itself. Takes precedence over `service` |
| `confirm` | Ask before running. Default: on for unlocking a lock |

By default a button toggles lights, switches, fans and covers, presses buttons, runs scripts and scenes, and locks or unlocks locks. It lights up while the entity is on or unlocked.

With `tap_action` a button can open a web page, switch to another view or run an action – no entity needed:

```yaml
buttons:
  - talk
  - snap
  - name: Camera web UI
    icon: mdi:web
    tap_action: { action: url, url_path: https://192.168.1.50/ }
  - name: Home
    icon: mdi:home
    tap_action: { action: navigate, navigation_path: /lovelace/0 }
  - name: Night mode
    icon: mdi:weather-night
    confirm: true
    tap_action: { action: perform-action, perform_action: script.camera_night_mode }
```

```yaml
type: custom:reolink-app-card
buttons: [talk, siren, light, snap, q, { entity: light.patio, icon: mdi:outdoor-lamp }]
cameras:
  - entity: camera.front_door_fluent
    buttons:
      - siren
      - talk
      - entity: lock.front_door
        name: Door opener
        service: lock.open
        confirm: true
      - snap
  - entity: camera.garden_fluent
```

In the visual editor: *Control panel* below the general card settings for the whole card, and *Own control panel for this camera* inside each camera.

## Colours

- **Accent colour:** The accent colour comes from the CSS variable `--reolink-accent` (default `#1e8bff`) and can be set in your theme.
- **Control panel:** `controls_style` (see [Card options](#card-options)) chooses between `dark`, `theme` and `custom`. In a theme you can also set `reolink-controls-background` and `reolink-controls-icon`, e.g.:

```yaml
my_theme:
  reolink-accent: "#ff9500"
  reolink-controls-background: "#ffffff"
  reolink-controls-icon: "#1c1c1e"
```
