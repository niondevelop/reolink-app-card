# Troubleshooting

[← README](../README.md) · [Features](features.md) · [Configuration](configuration.md) · [Examples](examples.md) · [Camera compatibility](camera-compatibility.md) · [Notifications](notifications.md) · [Blueprints](blueprints.md) · [Troubleshooting](troubleshooting.md) · [Gallery](gallery.md) · [Development](development.md)

- [Common questions](#common-questions)
- [Setup notes](#setup-notes)
- [Known limitations](#known-limitations)

## Common questions

**The card doesn't show up after installing.** Reload the browser; in the Companion app use *Settings → Reset frontend cache*. Check that the resource `/local/community/reolink-app-card/reolink-app-card.js` is listed under *Settings → Dashboards → Resources*.

**A button, setting or quality level is missing.** The card hides what the camera doesn't have or what is disabled in Home Assistant. Many Reolink entities are disabled by default; see [Setup notes](#setup-notes).

**The handset (two-way audio) is greyed out.** Tap it: the card tells you what is missing. *Check two-way audio* at the end of the camera settings lists every requirement at once.

**The playback tab is missing.** Home Assistant offers no recordings for this camera (e.g. cameras from other makers, or battery cameras connected without a hub). Cameras from other makers can play recordings from a folder with `media_folder` ([Camera options](configuration.md#camera-options)).

**Recordings in high resolution don't play.** They are usually H.265, which Chrome and Firefox often can't play. Use the low resolution.

**No download button in playback, or `playback_preload` changes nothing.** Since Home Assistant 2026.12 the Reolink integration serves recordings as HLS (for directly connected cameras already before) (a playlist of short pieces instead of one video file). The card then plays them with Home Assistant's own HLS player, which also works on iPhone and iPad without preloading. There is no single file to download, so the download button is hidden. Clips from `media_folder` still come as files and keep the button.

## Setup notes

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

- **Tested by the developer:** Reolink Home Hub with Argus and Lumus cameras, Android Companion app. Other Reolink models and an NVR are used by others: see [Cameras in use](camera-compatibility.md#cameras-in-use).
- **Cameras from other makers:** users reported Kuna, Yi, Ring and Wyze cameras ([Cameras in use](camera-compatibility.md#cameras-in-use)). Tapo, UniFi Protect and Hikvision haven't been reported yet. Their support builds on Home Assistant's own camera player, which the card uses for every camera. Reports are welcome.
- **Only tested in a simulated Home Assistant, not with real devices:** the second lens of TrackMix and Duo cameras, the doorbell call blueprint, recordings that Home Assistant streams as HLS, the doorbell screen in the card, pan & tilt (PTZ), French or renamed entity IDs, the iPhone app, and the Companion app sending the microphone over plain HTTP.
- **Fisheye cameras:** tested with a Reolink FE-W only (contributed by [@ohadmen](https://github.com/ohadmen); feel free to mention @ohadmen in a fisheye issue). Lenses that don't spread the angle evenly from the centre to the edge leave straight lines slightly bent.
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

Found a problem? Please [open an issue](https://github.com/niondevelop/reolink-app-card/issues/new/choose) with your camera model, Home Assistant version and what happened.
