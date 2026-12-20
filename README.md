# Reolink App Card

**English** · [Deutsch](README.de.md) · [Français](README.fr.md)

[![HACS Default](https://img.shields.io/badge/HACS-Default-41BDF5.svg)](https://github.com/hacs/default)
[![Release](https://img.shields.io/github/v/release/niondevelop/reolink-app-card)](https://github.com/niondevelop/reolink-app-card/releases)
[![Validate](https://github.com/niondevelop/reolink-app-card/actions/workflows/validate.yml/badge.svg)](https://github.com/niondevelop/reolink-app-card/actions/workflows/validate.yml)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-support-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/nion_zh)

A Lovelace card for Home Assistant that feels like the official Reolink app: live view, two-way audio, controls, settings and playback of SD card recordings in a single card. Built for Reolink cameras connected to a **Reolink Home Hub** (e.g. the battery-powered Argus series) or **directly to Home Assistant**, using the official [Reolink integration](https://www.home-assistant.io/integrations/reolink/). **Cameras from other makers** (e.g. Tapo, UniFi, Hikvision, ONVIF) work too: live view, snapshot, zoom, picture in picture, two-way audio if Home Assistant supports it for the camera, your own control buttons and recordings from a media folder.

> [!NOTE]
> ⚠️ This card is still a work in progress. You may encounter unfinished features or bugs. If you come across any issues, please [open an issue](https://github.com/niondevelop/reolink-app-card/issues) on GitHub. 🐛

> [!IMPORTANT]
> **All features with the Reolink integration.** Settings, siren, spotlight, detections, quick replies and SD card playback need cameras added to Home Assistant with the official Reolink integration: through a **Reolink Home Hub** (or Home Hub Pro) or **directly**, without a hub. Any other `camera.*` entity can be added with `entity:` and gets the live view and the general features; Reolink-only features are hidden. Cameras that only reach this Home Assistant from another Home Assistant instance show the live view, but no recordings (see [Known limitations](#known-limitations)).

<p>
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/live.png" width="260" alt="Live view">
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/playback.png" width="260" alt="Playback">
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/settings.png" width="260" alt="Settings">
</p>

<sub>Screenshots use a rendered demo image instead of a real camera.</sub>

## Contents

- [Features](#features)
- [Installation](#installation)
  - [Marketplace / HACS](#marketplace--hacs)
  - [Manual installation](#manual-installation)
- [Configuration](#configuration)
  - [Card options](#card-options)
  - [Camera options](#camera-options)
  - [Open from a notification](#open-from-a-notification)
  - [Camera mode and blueprints](#camera-mode-and-blueprints)
  - [Accent colour](#accent-colour)
- [Notes](#notes)
- [Known limitations](#known-limitations)
- [Development](#development)
- [Support](#support)
- [License](#license)

## Features

- **Real live view:** starts automatically when the card becomes visible and pauses after 5 minutes (configurable), or as soon as you scroll away or leave the app. The red **LIVE** only shows while the video is actually running: before the first frame it says “Connecting …”, and if the picture freezes it says “Stalled” (tap to reconnect), in the grid on each tile.
- **Battery-friendly preview:** while paused, the card shows the last image as a still instead of polling the battery camera all the time.
- **Sound:** the speaker button on the video turns the camera's sound on and off. With `audio: auto` the sound is on as soon as the live view runs.
- **Two-way audio:** talk through the camera right from the card, with a handset button and a call screen like in the Reolink app (Home Assistant Labs feature, see notes).
- **Doorbell:** for a Reolink doorbell or any camera you use as one: when the bell is pressed, a call screen with Decline and Answer appears. Answer starts two-way audio. **Quick reply** plays one of the doorbell's stored messages (the ones from the Reolink app) through its speaker without answering; the same list is a button in the control panel.
- **Pan & tilt (PTZ):** direction pad, zoom and saved positions for cameras that can move. On a TrackMix without zoom buttons, + and − use the optical zoom entity.
- **Two lenses:** for the TrackMix, Duo and other cameras with two lenses (e.g. OMVI), the second lens (telephoto) is an extra quality level in the quality menu and in playback. The arrow in the image switches to the other lens with one tap. To show each lens as a camera of its own, add the camera twice, the second time with `entity: camera.<…>_lens_1` (or `lens: 1`): that camera then shows the live view and recordings of the second lens. This also works for a TrackMix on a Hub/NVR. The quality level is the lighter option: with two tiles the grid runs two live streams of the device through Home Assistant (unselected tiles in “fluent”).
- **Wide screens:** on a wide card the live view keeps running and a side panel sits next to it (right or left, option `layout`; or everything below). The panel shows the **events** – tap one to play it in the image. **Settings** open as their own panel only when you want them. The panel can be collapsed and reopened with the handle at the image edge; the device remembers the choice. The control buttons sit compact under the image.
- **Open from a notification:** a link in your push notification opens the right camera live or plays the matching recording.
- **Control bar like the Reolink app:** talk, siren, spotlight, record, snapshot and quality (fluent, balanced, clear). The chosen quality is remembered per device.
- **Cameras from other makers:** any other camera entity (e.g. Tapo, Unifi) can be added with `entity:`. It shows the live view, snapshot, zoom, two-way audio if the camera supports it, and your own control panel buttons; Reolink-only features are hidden.
- **Your own control panel:** show or hide the built-in buttons, put them in any order, and add your own buttons, e.g. a door opener or the patio light. For the whole card or per camera, in the visual editor (see [Control panel](#control-panel)).
- **Mode selector on top:** either the Reolink scene mode of the hub (disarmed / home / away) or your own mode from Home Assistant (`mode_entity`), e.g. for push notifications. Plus the SD card usage: of the selected camera if it has its own SD card, otherwise of the hub, with a warning when it is almost full.
- **Jump on detection:** when a camera detects a person, vehicle or animal, the card switches to it and shows the detection in the image. A notice appears only for a camera that is not on screen. This includes the zones and lines of smart detection (line crossing, intrusion, loitering …); the notice then names the zone, e.g. “Person crossline Garden detected”. With `detections` you choose which detections count, e.g. only people at the entrance: then vehicles there trigger no notice, no jump, and don’t show up in its event list.
- **All cameras at once:** grid view with every live stream. Tap a camera to select it (blue frame); the control bar, pan & tilt and the quality then apply to it. Tap it again to open it. A detection marks its tile red but doesn’t change the selection.
- **Digital zoom:** pinch with two fingers, double-tap to zoom in, or ctrl + mouse wheel. Per camera you can also set a starting crop (`zoom`), e.g. for a fisheye lens.
- **Picture in picture:** the button at the bottom of the live view opens the camera in a small floating window, so you can keep an eye on the front door while doing something else. From Home Assistant 2026.12 for every stream type (also MJPEG); there the card also turns the sound on without reconnecting, which makes sound and two-way audio faster.
- **Grouped settings:** general, detection (PIR and AI sensitivity), image (brightness, contrast, saturation, sharpness), floodlight, audio & recording – with sliders and dropdowns.
- **Playback:** day picker, event type filter (person, vehicle, animal, motion, plus doorbell, package, face and smart events when they occur), coloured 24-hour timeline (zoom from the whole day down to minutes with the mouse wheel or two fingers, drag to move; tap an empty spot to jump to the next clip; on a PC: space = pause, ←/→ = previous/next clip, shift + ←/→ = 10 s), speed (0.5× to 4×), autoplay next clip, clip download, and a **Low / High** resolution switch that is remembered on each device (independent of the live view quality).
- **Privacy mode:** if a camera has a privacy mode (e.g. E1), a button in the control panel turns it on and off. While it is on, the card loads neither live view nor snapshot and shows a hint with **Turn off**; afterwards the live view starts again on its own.
- **Battery warnings** for low charge and for battery temperature that is too high or too low. Tap the battery level in the image to open its history.
- **Visual editor:** cameras are detected automatically and can be added with one click.
- **Card suggestions:** under *Add to dashboard* on a Reolink camera (or the hub), the card shows up under the community suggestions, ready configured.
- **English, German, French, Croatian, Polish and Slovenian,** following the Home Assistant language.

Entries for entities that don't exist or are disabled are hidden automatically.

<p>
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/grid.png" width="300" alt="Grid view">
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/doorbell.png" width="300" alt="Doorbell">
</p>
<p>
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/landscape.png" width="606" alt="Wide layout with sidebar">
</p>

## Installation

[![Open in the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=niondevelop&repository=reolink-app-card&category=plugin)

### Marketplace / HACS

1. Open **Settings → Marketplace** (Home Assistant 2026.11 and later; on older versions open **HACS**)
2. Search for “Reolink App Card” and select **Install**
3. Reload your browser (in the Companion app: Settings → *Reset frontend cache*)

The card is part of the default Marketplace / HACS catalog, so no custom repository is needed. If you added it as a custom repository before, you can remove that entry; the installed card stays.

The Marketplace adds the dashboard resource for you (`/local/community/reolink-app-card/reolink-app-card.js`). If you manage resources in YAML, add it there yourself.

### Manual installation

Copy `dist/reolink-app-card.js` to `/config/www/` and add it under **Settings → Dashboards → Resources** as a JavaScript module with the URL `/local/reolink-app-card.js`.

## Configuration

The easiest way is the visual editor: add card → “Reolink App Card”. Or in YAML:

```yaml
type: custom:reolink-app-card
cameras:
  - name: Front door
    entity: camera.front_door_fluent
  - name: Garden
    entity: camera.garden_fluent
```

### Card options

| Option                    | Default       | Description |
| ------------------------- | ------------- | ----------- |
| `cameras`                 | –             | **Required.** List of cameras (see below) |
| `audio`                   | `manual`      | Audio output: `manual` (live view starts muted, sound with the speaker button) or `auto` (sound on as soon as the live view runs; browsers only allow this after you tapped the page once) |
| `default_quality`         | `fluent`      | Start quality: `fluent`, `balanced` or `clear`. The quality you pick is remembered per camera on each device. If a camera lacks the level (in Home Assistant the Reolink “Clear” stream is disabled by default), the next lower one runs without losing your choice |
| `live_timeout`            | `300`         | Seconds after which the live view pauses. `0` = no limit. Can also be set per camera; in the grid the shortest applies |
| `talk_mode`               | `ptt`         | Two-way audio: `ptt` (press and hold to talk, the camera sound is muted meanwhile) or `open` (microphone open for the whole call) |
| `auto_live`               | `true`        | Start the live view automatically when the card becomes visible |
| `auto_switch`             | `true`        | Jump to the camera that detected something |
| `alert_seconds`           | `8`           | How long the detection notice stays visible |
| `alert_other_only`        | `false`       | Also no detection notice in the grid view (all cameras are on screen there). In the single view the card never shows a notice for the camera on screen, its detection chips already show it |
| `playback_preload`        | automatic     | Download recordings completely before playing. Default: only on iPhone/iPad, because iOS can't play the Reolink integration's playback URL otherwise (it doesn't support range requests). `true`/`false` forces it |
| `autoplay_next`           | `true`        | Play the next clip when a clip ends |
| `playback_order`          | `newest_first` | Which clip is the next one (button and `autoplay_next`): `newest_first` plays the older one, `oldest_first` the newer one, so events play in the order they happened. The arrow keys ←/→ always go to the older/newer clip. Can also be set per camera |
| `playback_start`          | `detection`   | Where a clip starts: `detection` jumps to 3 s before the first detection in the clip (from the history of the camera's person/vehicle/animal/visitor/motion sensor in Home Assistant, like the Reolink app); without a matching entry, and for continuous recordings, it starts at the beginning. `beginning` always starts at the beginning |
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
| `aspect_ratio`            | `16:9`        | Image format of the card: `16:9`, `auto` (taken from the camera image, e.g. 4:3 cameras without black bars) or a fixed format like `4:3`. Can also be set per camera; in the grid it applies to the large tile with `grid_focus` |
| `grid_columns`            | auto          | Columns in the grid view (`1`–`4`). Automatic: 2, or 3 with more than four cameras |
| `show_mode`               | `true`        | Show the mode row (your own `mode_entity` or the Reolink scene mode). The SD card usage stays |
| `talk_prepare`            | `false`       | Prepare two-way audio: the live view opens with a silent talk channel, so talking starts at once instead of after a new connection. The channel is only open while the live view runs; the microphone is not used until you talk. Can also be set per camera |
| `buttons`                 | all           | Buttons of the control panel and their order, see [Control panel](#control-panel). Can also be set per camera |
| `hub_prefix`              | automatic     | Common part of the hub entity IDs. Only needed if the hub is not found automatically |
| `hub_entities`            | –             | Set hub entities individually: `scene`, `storage` |
| `language`                | `auto`        | `auto`, `en`, `de`, `fr`, `hr`, `pl` or `sl` |
| `layout`                  | `auto`        | Arrangement on a wide card (from about 760 px): `auto` (sidebar right), `right`, `left` or `bottom`. Narrow cards and phones always stack everything |
| `panel`                   | `events`      | Side panel on first open: `events`, `settings` or `none` (collapsed). After that the choice last made on the device applies |
| `playback`                | `true`        | `false` hides the playback tab. It is hidden automatically for cameras that Home Assistant offers no recordings for |
| `doorbell_timeout`        | `30`          | How long the doorbell call screen stays (seconds) |
| `doorbell_sound`          | `true`        | Play a short ring tone on the device when the bell rings |
| `doorbell_fit`            | `contain`     | Picture while the bell rings: `contain` shows the whole picture, `cover` fills the area and crops the edges, like the Reolink app's call screen. Can also be set per camera |
| `talk_url`                | –             | Optional: open this link (e.g. the Reolink app) with the talk button when two-way audio is not available. Can also be set per camera |

### Camera options

| Option       | Description |
| ------------ | ----------- |
| `entity`     | **Required** (or `prefix`). Any camera stream of the camera, e.g. `camera.front_door_fluent`. The card finds all other entities of the camera from it |
| `prefix`     | Alternative to `entity`: the common part of the entity IDs, e.g. `front_door` for `camera.front_door_fluent` |
| `name`       | Display name |
| `media_name` | Name of the camera in the Reolink media source (Media → Reolink). Needed for playback if it differs from the device name |
| `live_timeout` | Live limit of this camera in seconds (`0` = no limit), e.g. short for battery cameras |
| `aspect_ratio` | Image format of this camera: `16:9`, `auto` or e.g. `4:3` |
| `detections` | Detections of this camera the card reacts to, e.g. `[person]` (see above) |
| `ptz_speed` | Pan/tilt speed of this camera, `1` to `64` (see above) |
| `playback_badge` | `false`: no clip time in the image during playback for this camera |
| `playback_order` | `oldest_first`: play the clips of this camera in chronological order (see above) |
| `grid`       | `false`: the camera is left out of the grid view and starts no stream there (e.g. battery or solar cameras); it stays in the camera list |
| `talk_app`   | `true`: the handset always opens the Reolink app for this camera (link from `talk_url`, otherwise automatic on Android). Useful when Home Assistant reports two-way audio but no sound reaches the camera (see notes). Can also be set for the whole card |
| `talk_prepare` | Prepare two-way audio for this camera (see above), e.g. only for the doorbell |
| `talk_url`   | Link for the talk button of this camera when two-way audio is not available |
| `doorbell`   | What rings the bell for this camera: any binary sensor, button, switch, input or event entity. Without it, the visitor sensor of a Reolink doorbell is used if there is one. `false` turns it off |
| `doorbell_fit` | `cover`: the picture fills the area while this camera rings (see above) |
| `lens`       | Cameras with two lenses only: `1` starts with the live view and recordings of the second lens; the arrow in the image switches to the first lens and back. Set automatically when `entity` is a stream of the second lens (`…_lens_1`, `…_objektiv_1`). For a TrackMix on a Hub/NVR the second lens is the telephoto (telephoto stream and recordings); the high-resolution telephoto stream is only used if it is enabled in Home Assistant |
| `entities`   | Override single entities, e.g. `entities: { light: light.my_floodlight }` |
| `playback`   | `false` hides the playback tab for this camera |
| `media_folder` | Play recordings from a folder of your own, e.g. `/media/kuna/front` (under *Media → My media*). Also works for cameras from other makers. Date and time come from the file name (e.g. `2026-12-01_14-30-05.mp4`, `20261201_143005.mp4` or Unix time) or from day folders (`2026-12-01/…` or `2026/12/01/…`, then the time in the name is enough, e.g. `14-30-05.mp4` or `143005.mp4`); clips without a date are listed under “No date” |
| `buttons`    | Own control panel for this camera, see [Control panel](#control-panel) |
| `zoom`       | Start with this crop of the image, e.g. `1.5` for a fisheye lens (1 to 4). Zooming out shows the whole image |
| `zoom_x`, `zoom_y` | Centre of the crop in % of the image width and height (default `50`) |

The card finds the entities on its own through the device registry, so it works in any language and with renamed entities. If that's not possible, it falls back to English and German entity IDs (e.g. `camera.<prefix>_fluent` or `camera.<prefix>_standardauflosung`). Each one can be set with `entities`. The keys are: `cam_sd`, `cam_bal`, `cam_hd`, `snap`, `light`, `siren`, `manual_rec`, `privacy`, `rec`, `pir`, `push`, `daynight`, `battery`, `battery_state`, `battery_temp`, `wifi`, `sleep`, `det_person`, `det_vehicle`, `det_animal`, `det_motion` and the settings `pir_sens`, `ai_person`, `ai_vehicle`, `ai_animal`, `img_bright`, `img_contrast`, `img_sat`, `img_sharp`, `anti_flicker`, `ir_bright`, `fl_mode`, `fl_bright`, `volume`, `post_rec` and more.

### Control panel

`buttons` lists the buttons of the control panel under the image in the order you want. Built-in buttons: `talk`, `reply` (quick reply), `siren`, `light`, `rec`, `privacy`, `snap`, `ptz`, `q`. A built-in button you leave out is hidden; it only appears if the camera has the feature. The talk button always sits in the middle, the other buttons are spread evenly to its left and right in the listed order.

Your own buttons take any entity:

| Key       | Description |
| --------- | ----------- |
| `entity`  | **Required.** Light, switch, lock, cover, fan, button, script, scene or automation |
| `name`    | Label (tooltip). Default: name of the entity |
| `icon`    | Icon. Default: icon of the entity |
| `service` | Service to call instead of the default, e.g. `lock.open` for a door opener |
| `confirm` | Ask before running. Default: on for unlocking a lock |

By default a button toggles lights, switches, fans and covers, presses buttons, runs scripts and scenes, and locks or unlocks locks. It lights up while the entity is on or unlocked.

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

### Open from a notification

Add these parameters to the dashboard link of your notification:

| Parameter | Meaning |
| --------- | ------- |
| `rac=live` | Select the camera and start the live view |
| `rac=event` | Play the recording at the time of the notification |
| `rac=talk` | Start the live view and turn on two-way audio right away, e.g. for an **Answer** button |
| `rac_cam` | The camera: its entity, `prefix` or name |
| `rac_t` | Time of the event as Unix timestamp (for `rac=event`; default: now) |

When the card is opened through such a link, it fires the event `reolink_app_card` with `action` (`live`, `event` or `talk`) and `camera` (the prefix). An automation can wait for it, e.g. to stop a call-like notification from ringing once you answered (only for Home Assistant users with admin rights).

If the camera is still saving the recording, the card tries again for a few minutes. Example for the Android Companion app, with two buttons:

```yaml
action: notify.mobile_app_my_phone
data:
  title: Person at the front door
  message: "{{ now().strftime('%H:%M') }}"
  data:
    image: /api/camera_proxy/camera.front_door_snapshots_fluent
    clickAction: "/dashboard-cameras/0?rac=live&rac_cam=camera.front_door_fluent"
    actions:
      - action: URI
        title: Live
        uri: "/dashboard-cameras/0?rac=live&rac_cam=camera.front_door_fluent"
      - action: URI
        title: Recording
        uri: "/dashboard-cameras/0?rac=event&rac_cam=camera.front_door_fluent&rac_t={{ as_timestamp(now()) | int }}"
```

On iPhones use `url` instead of `clickAction`; the `actions` work the same way.

#### Full example: alarm notification with camera images

When the alarm goes off, every camera sends its own notification with a current snapshot and the buttons **Live** and **Recording**. Tapping the notification itself opens the camera live. Replace the entity IDs, the notify action of your phone and the dashboard path (here `/dashboard-cameras/cameras`) with your own; for a second phone, copy the two actions and change the notify action.

```yaml
alias: Alarm notification with camera images
description: Sends one notification per camera with a snapshot and buttons for live view and recording.
triggers:
  - trigger: state
    entity_id: alarm_control_panel.home_alarm
    to: triggered
actions:
  - action: notify.mobile_app_my_phone
    data:
      title: "🚨 Alarm triggered"
      message: "Front door · {{ now().strftime('%H:%M') }}"
      data:
        image: /api/camera_proxy/camera.front_door_snapshots_fluent
        clickAction: "/dashboard-cameras/cameras?rac=live&rac_cam=front_door"
        tag: alarm-front-door
        group: alarm
        channel: Alarm
        importance: max
        priority: high
        ttl: 0
        actions:
          - action: URI
            title: Live
            uri: "/dashboard-cameras/cameras?rac=live&rac_cam=front_door"
          - action: URI
            title: Recording
            uri: "/dashboard-cameras/cameras?rac=event&rac_cam=front_door&rac_t={{ as_timestamp(now()) | int }}"
  - action: notify.mobile_app_my_phone
    data:
      title: "🚨 Alarm triggered"
      message: "Garden · {{ now().strftime('%H:%M') }}"
      data:
        image: /api/camera_proxy/camera.garden_snapshots_fluent
        clickAction: "/dashboard-cameras/cameras?rac=live&rac_cam=garden"
        tag: alarm-garden
        group: alarm
        channel: Alarm
        importance: max
        priority: high
        ttl: 0
        actions:
          - action: URI
            title: Live
            uri: "/dashboard-cameras/cameras?rac=live&rac_cam=garden"
          - action: URI
            title: Recording
            uri: "/dashboard-cameras/cameras?rac=event&rac_cam=garden&rac_t={{ as_timestamp(now()) | int }}"
mode: single
max_exceeded: silent
```

Notes:
- `rac_cam` takes the camera's `prefix` as in the card config (here `front_door` and `garden`), a camera entity or the camera name.
- A separate `tag` per camera keeps both notifications instead of replacing one with the other; `channel: Alarm` with `importance: max` lets you give alarm notifications their own sound on Android.
- The snapshot entity (`..._snapshots_fluent`) is disabled by default in the Reolink integration; enable it on the device page, or use the stream entity instead.

### Camera mode and blueprints

The card can show your own mode at the top, e.g. **Away / Home / Night / Off**, and your automations decide what happens in each mode. Two blueprints make this easy to set up:

1. **Create the mode helper:** *Settings → Devices & services → Helpers → Create helper → Dropdown*, name it e.g. "Camera mode", options `Away`, `Home`, `Night`, `Off`.
2. **Show it in the card:** in the card editor under *General card settings → Scene mode & SD card → Mode selector on top*, or `mode_entity: input_select.camera_mode` in YAML. The card picks fitting icons for these names; set your own with `mode_icons`.
3. **Import the blueprints** and create an automation from each:

| Blueprint | What it does | |
| --------- | ------------ | - |
| Camera notification by mode | When a camera detects something (e.g. a person), it sends a notification with a snapshot and the buttons **Live** and **Recording**, but only in the modes you choose, e.g. Away and Night. One automation per camera | [![Import camera notification blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fniondevelop%2Freolink-app-card%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Freolink_app_card%2Fcamera_notification_by_mode.yaml) |
| Camera mode automatic | **Away** when everybody has left, **Home** or **Night** when somebody comes home, and Home ↔ Night at the night times you set | [![Import camera mode blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fniondevelop%2Freolink-app-card%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Freolink_app_card%2Fcamera_mode_automatic.yaml) |
| Doorbell call | When the doorbell rings, your phones get a call-like notification that repeats until somebody answers or declines. **Answer** opens the card with two-way audio on; once somebody answers, it stops on all phones | [![Import doorbell call blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fniondevelop%2Freolink-app-card%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Freolink_app_card%2Fdoorbell_call.yaml) |

Both need Home Assistant 2026.7 or later. If your helper uses other names (e.g. German *Abwesend / Zuhause / Nacht*), enter them in the blueprint. The mode **Off** is never set automatically; choose it in the card when you want no notifications.

### Accent colour

The accent colour comes from the CSS variable `--reolink-accent` (default `#1e8bff`) and can be set in your theme.

## Notes

- **Enable entities:** many Reolink entities are disabled by default, e.g. the “balanced” and “clear” streams, the image settings and the SD sensor of the hub. Enable them under *Settings → Devices & services → Reolink → device*; they then appear in the card.
- **Battery:** every minute of live view costs battery. To save power, shorten `live_timeout` or set `auto_live: false`.
- **Two-way audio (talk):** uses the two-way audio of Home Assistant (2026.11 and later). Requirements:
  - Enable it under *Settings → System → Labs → Two-way audio*.
  - The camera must support two-way audio and Home Assistant must stream it over RTSP (Reolink integration options).
  - Open Home Assistant over **HTTPS** (e.g. from outside via Nabu Casa or your own domain). Browsers only allow the microphone on HTTPS. Over plain HTTP the button is greyed out, unless your Companion app can send the microphone itself.
  - Allow microphone access when your browser or app asks.

  Tap the handset to start the call: the live view starts if needed and the camera sound turns on until you hang up. The handset turns into a **blue talk button**: press and hold it to speak (or the space bar); while you speak the camera sound is muted, so there is no feedback. Release to listen. Hang up with the **red button to its right**. With `talk_mode: open` the microphone stays open for the whole call like a phone call instead, and the handset hangs up with one tap. **Don't hold the phone to your ear while talking**, feedback can get very loud. Some cameras report two-way audio in Home Assistant but no sound reaches them, e.g. battery cameras on a Home Hub whose RTSP stream has no backchannel (see [home-assistant/core#190564](https://github.com/home-assistant/core/issues/190564)). Then use `talk_app: true` to open the Reolink app from the handset. If the chosen quality has no two-way audio but another stream of the camera does (often only *Fluent*), the card switches to that stream for the call and back to your quality when you hang up. If a requirement is missing, the button is greyed out and tapping it tells you why. **Check two-way audio** at the end of the camera settings lists everything at once: HTTPS, microphone permission and, for each stream, whether it supports two-way audio and WebRTC. With `talk_url`, the button opens that link instead whenever two-way audio is not available, e.g. `app://com.mcu.reolink` to open the Reolink app in the Android Companion app.
- **Playback:** uses the media source of the Reolink integration. It starts with the low resolution, because it loads faster and saves battery; switch to **High** in the playback tab. The choice is stored in the browser and kept after reloading the card or restarting Home Assistant. The switch only appears if the camera offers both resolutions.
- **Recording thumbnails:** when Home Assistant provides them (2026.12 or later), the event list loads thumbnails for visible clips. Clips without thumbnails keep their event icon.

## Known limitations

What has been tested, and how:

- **Tested on real hardware with one setup only:** Reolink Home Hub with two Argus battery cameras, Android Companion app, Home Assistant 2026.11. Other models, an NVR or several hubs have not been tested.
- **Only tested in a simulated Home Assistant, not with real devices:** the second lens of TrackMix and Duo cameras, the doorbell call blueprint, recordings that Home Assistant streams as HLS, the doorbell screen in the card, pan & tilt (PTZ), French or renamed entity IDs, the iPhone app, and the Companion app sending the microphone over plain HTTP.
- **Battery cameras connected directly (no hub):** the Reolink integration gives some of them (e.g. a battery Video Doorbell) only snapshot entities and no video stream. The card then shows the live view as a sequence of images, without sound and two-way audio. Home Assistant offers no recordings for them, so the playback tab is hidden.
- **TrackMix / Duo connected directly:** if a camera with two lenses was set up in an older version and shows no picture, update the card; `entity: camera.<…>_fluent_lens_0` in YAML works in any version.
- **Cameras from another Home Assistant:** recordings come from the media source of the Reolink integration, which only exists on the Home Assistant instance where the camera is added. A camera that only reaches this Home Assistant from another instance (e.g. via *Remote Home-Assistant* or go2rtc) shows the live view, and controls only if their entities are shared too (map them with `entities:`), but no recordings. Use the card on the other instance, or add the camera to this Home Assistant directly (the Reolink integration also reaches cameras at other places through a VPN such as Tailscale).
- **High resolution recordings** are usually H.265, which Chrome and Firefox often can't play; the low resolution (H.264) plays everywhere.
- **Two-way audio** is a Labs (preview) feature of Home Assistant. Some Reolink models have known problems with it (no sound arriving at the camera, or an echo). In a browser it needs HTTPS.
- **Sound in the live view:** turning it on reconnects the stream for a moment. If the camera's WebRTC stream has no audio track, there is no sound.
- **Blueprints:** their templates and conditions were checked against a real Home Assistant, but they have not yet run as complete automations.
- **Notification links and buttons** were tested with the Android Companion app; iPhones are untested.
- **Home Assistant updates:** the card builds on parts of the Home Assistant frontend (its camera stream player). A Home Assistant update can break the live view, sound or two-way audio until the card is updated.
- **Battery:** live view, sound and two-way audio wake battery cameras and cost battery.

Found a problem? Please [open an issue](https://github.com/niondevelop/reolink-app-card/issues) with your camera model, Home Assistant version and what happened.

## Development

The source code lives in `src/` and is bundled into `dist/` with esbuild; there are unit and browser tests. See [CONTRIBUTING.md](CONTRIBUTING.md).

**Help testing:** every pull request comes with a ready-to-use test file that you can try in your own Home Assistant next to the stable version, and switch back with one tap. See [TESTING.md](TESTING.md).

## Support

If you like the card, you can buy me a coffee. Thank you!

<a href="https://buymeacoffee.com/nion_zh"><img src="https://img.buymeacoffee.com/button-api/?text=Buy%20me%20a%20coffee&emoji=%E2%98%95&slug=nion_zh&button_colour=FFDD00&font_colour=000000&font_family=Inter&outline_colour=000000&coffee_colour=ffffff" height="40" alt="Buy me a coffee"></a>

## License

MIT
