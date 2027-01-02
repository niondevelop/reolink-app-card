# Open the card from a notification

[← README](../README.md) · [Features](features.md) · [Configuration](configuration.md) · [Examples](examples.md) · [Camera compatibility](camera-compatibility.md) · [Notifications](notifications.md) · [Blueprints](blueprints.md) · [Troubleshooting](troubleshooting.md) · [Gallery](gallery.md) · [Development](development.md)

Add these parameters to the dashboard link of your notification:

| Parameter | Meaning |
| --------- | ------- |
| `rac=live` | Select the camera and start the live view |
| `rac=event` | Play the recording at the time of the notification |
| `rac=talk` | Start the live view and turn on two-way audio right away, e.g. for an **Answer** button |
| `rac_cam` | The camera: its entity, `prefix` or name. For a camera with two lenses shown as two tiles, an entity of the second lens (e.g. `…_lens_1`, `…_objektiv_1` or the telephoto stream of a TrackMix on a Hub/NVR) opens the tile of the second lens. A tile name wins over entity and prefix |
| `rac_t` | Time of the event as Unix timestamp (for `rac=event`; default: now) |

When the card is opened through such a link, it fires the event `reolink_app_card` with `action` (`live`, `event` or `talk`) and `camera` (the prefix), plus `lens: 1` when the tile shows the second lens of a camera. An automation can wait for it, e.g. to stop a call-like notification from ringing once you answered (only for Home Assistant users with admin rights).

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

## Full example: alarm notification with camera images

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

The blueprints in [Blueprints](blueprints.md) build these notifications for you.
