# Camera compatibility

[← README](../README.md) · [Features](features.md) · [Configuration](configuration.md) · [Examples](examples.md) · [Camera compatibility](camera-compatibility.md) · [Notifications](notifications.md) · [Blueprints](blueprints.md) · [Troubleshooting](troubleshooting.md) · [Gallery](gallery.md) · [Development](development.md)

The card works with **any camera entity in Home Assistant**. It plays the live view through Home Assistant's own camera player, so every camera that Home Assistant can show also works in the card: Reolink, Tapo, UniFi Protect, Hikvision, ONVIF, generic RTSP cameras and others.

Cameras added with the official **Reolink integration** get extra features on top: settings, siren, spotlight, detections, quick replies, pan & tilt and playback of the SD card recordings. The card finds these entities on its own. For other cameras you can map single entities with `entities:` (see [Entities](configuration.md#entities)).

- [Feature matrix](#feature-matrix)
- [Cameras in use](#cameras-in-use)
- [Home Assistant versions](#home-assistant-versions)
- [Report your camera](#report-your-camera)

## Feature matrix

| Symbol | Meaning |
| :----: | ------- |
| ✅ | Supported |
| 🔶 | Depends on the camera and the integration, or needs an entity mapped with `entities:` |
| 🧪 | Experimental (relies on a preview feature of Home Assistant) |
| ❌ | Not supported |

| Feature | Reolink integration | Other cameras (Tapo, UniFi Protect, Hikvision, ONVIF, generic) | Notes |
| ------- | :-----------------: | :------------------------------------------------------------: | ----- |
| Live view | ✅ | ✅ | WebRTC, HLS or MJPEG, whatever Home Assistant offers for the camera |
| Grid view | ✅ | ✅ | All cameras at once; `grid: false` leaves a camera out |
| Digital zoom | ✅ | ✅ | Pinch, double-tap or ctrl + mouse wheel; start crop with `zoom` |
| Snapshot | ✅ | ✅ | Saves the current image from Home Assistant's camera proxy |
| Picture in picture | ✅ | ✅ | Depends on the browser; for every stream type from Home Assistant 2026.12 |
| Custom buttons | ✅ | ✅ | Lights, switches, locks, covers, scripts, scenes … ([Control panel](configuration.md#control-panel)) |
| Two-way audio | 🧪 | 🧪 | Home Assistant Labs feature (2026.11+); the camera must report two-way audio; HTTPS needed in a browser |
| Doorbell call screen | ✅ | 🔶 | Reolink doorbells are found automatically; any other camera with `doorbell:` and any entity that rings |
| Quick replies | ✅ | ❌ | Stored messages of Reolink doorbells |
| Playback of SD card recordings | ✅ | ❌ | Media source of the Reolink integration |
| Playback from a media folder | ✅ | ✅ | `media_folder`: clips with date and time in the file or folder name |
| Event list and timeline | ✅ | 🔶 | Reolink: from the recordings. Other cameras: only with `media_folder`, without detection types |
| Pan & tilt (PTZ) | ✅ | 🔶 | Reolink PTZ cameras automatically; ONVIF cameras with `ptz: onvif`; others by mapping their PTZ buttons (`ptz_left`, `ptz_right` …) with `entities:`. `ptz_speed` works with Reolink and `ptz: onvif` |
| Camera settings | ✅ | ❌ | Detection, image, floodlight, audio and recording settings of the Reolink integration |
| Detection events | ✅ | 🔶 | Notice, red mark and jump to the camera. Other cameras: map binary sensors, e.g. `det_person: binary_sensor.terrace_person` |
| Siren, spotlight, manual recording | ✅ | 🔶 | Other cameras: map `siren`, `light`, `manual_rec` with `entities:`, or add custom buttons |
| Battery level and warnings | ✅ | 🔶 | Other cameras: map `battery` (and `battery_temp`) with `entities:` |
| Privacy mode | ✅ | 🔶 | Reolink cameras with privacy mode; others by mapping `privacy` |
| Scene mode and SD card usage | ✅ | 🔶 | Reolink Home Hub; any `input_select` / `select` as `mode_entity` |
| Second lens (TrackMix, Duo) | ✅ | ❌ | |
| Notification links (`rac=live`, `rac=event`, `rac=talk`) | ✅ | 🔶 | `rac=event` needs recordings (Reolink or `media_folder`) |

## Cameras in use

Cameras that people use with the card and reported in the forum or on GitHub. "What works" lists what was reported; other features may work too. A dash means the connection wasn't mentioned.

### Reolink

| Model | Connection | What works / notes |
| ----- | ---------- | ------------------ |
| Home Hub | – | Live view, recordings, scene mode, SD card usage, detections |
| Home Hub Pro | – | Recordings; continuous recording is split into single events |
| Argus B350 | Home Hub | Battery, live view, recordings, detections, controls |
| Argus PT Ultra | Home Hub | Live view, grid view |
| Argus (other models) | Home Hub | Found automatically: battery, SD card, controls, playback |
| Lumus E450 | Home Hub / direct | Live view, recordings. Two-way audio works reliably only when the camera is added directly, not through the hub |
| Lumus, Solar, Wide, Pan & Tilt PoE Outdoor | – | Grid view, battery temperature |
| E1 Zoom | direct | Live view, grid view, privacy mode |
| E1 Pro | – | Siren |
| E1 Outdoor Pro | – | Controls in fullscreen |
| RLC-510WA | direct | Live view, grid view |
| RLC-823S1 (PTZ) | – | Pan & tilt, privacy mask |
| TrackMix PoE | Home Hub | Live view, second lens |
| TrackFlex | – | Live view, second lens |
| Duo 3 WiFi | direct | Live view; the 32:9 image can be split into two halves (`aspect_ratio: split`) |
| OMVI 3i PoE | direct / Home Hub | Live view, recordings (also on iPad and iPhone) |
| FE-W (fisheye) | – | Flattened fisheye view (`fisheye: ceiling`) |
| Video Doorbell WiFi (D340W) | – | Doorbell call screen, settings, two-way audio over the low quality stream |
| Video Doorbell PoE (D340P) | – | Playback |
| NVR (model not named) | NVR / direct | Recordings. Two-way audio only when the camera is added directly, not through the NVR |

### Other makers

| Maker and model | Integration | What works / notes |
| --------------- | ----------- | ------------------ |
| Kuna KNA-CP04-BK-01 | [Kuna](https://github.com/kevin-david/kuna) (custom integration) | Live view, grid view, sound, snapshot, recordings from a media folder, light as a custom button, motion with `entities:` |
| Yi Flood Light L850Y-US | [yi-hack](https://github.com/roleoroleo/yi-hack_ha_integration) (custom firmware and integration) | Live view, grid view, sound, recordings from a media folder, person detection with `entities:` |
| Ring Battery Doorbell Gen 1 | Ring (official) | Live view, grid view, sound, doorbell call screen, recordings from a media folder. Ring's own recordings need a Ring subscription |
| Wyze Cam Pan Lite (WYZECPANL) | [docker-wyze-bridge](https://github.com/IDisposable/docker-wyze-bridge) (ONVIF and MQTT) | Live view, grid view, sound, snapshot, pan & tilt with `ptz: onvif` or by mapping its buttons with `entities:` |

None of the cameras from other makers reported two-way audio so far.

Every change runs about 300 automated tests (unit and browser tests in a simulated Home Assistant); the CI also builds a test file that can be tried in your own Home Assistant ([TESTING.md](../TESTING.md)). See [Known limitations](troubleshooting.md#known-limitations) for details.

## Home Assistant versions

| Feature | Needs |
| ------- | ----- |
| The card in general | 2024.8 (declared minimum in `hacs.json`; current development and testing use 2026.11 and later) |
| Blueprints | 2026.7 |
| Two-way audio | 2026.11, enabled under *Settings → System → Labs* |
| “Marketplace” instead of “HACS” in the menu | 2026.11 |
| Recording thumbnails, picture in picture for every stream type | 2026.12 |

Older versions hide what they don't support.

## Report your camera

The goal is a verified list of cameras and integrations. If you use the card with a camera that is not listed as tested, please tell us what works and what doesn't: [Camera compatibility report](https://github.com/niondevelop/reolink-app-card/issues/new?template=camera_compatibility.yml). Five minutes help everybody with the same camera.
