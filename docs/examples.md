# Examples

[← README](../README.md) · [Features](features.md) · [Configuration](configuration.md) · [Examples](examples.md) · [Camera compatibility](camera-compatibility.md) · [Notifications](notifications.md) · [Blueprints](blueprints.md) · [Troubleshooting](troubleshooting.md) · [Gallery](gallery.md) · [Development](development.md)

Replace the entity IDs with your own. The visual editor writes the same YAML for you.

- [Reolink only](#reolink-only)
- [Without Reolink](#without-reolink)
- [Mixed setup](#mixed-setup)
- [Doorbell from another maker](#doorbell-from-another-maker)
- [Recordings from a folder](#recordings-from-a-folder)
- [Wall tablet](#wall-tablet)
- [Own buttons and colours](#own-buttons-and-colours)

## Reolink only

Cameras added with the Reolink integration, through a Home Hub or directly. The card finds all entities of each camera from one stream entity.

```yaml
type: custom:reolink-app-card
cameras:
  - name: Front door
    entity: camera.front_door_fluent
  - name: Garden
    entity: camera.garden_fluent
    live_timeout: 120      # battery camera: shorter live view
  - name: Driveway
    entity: camera.driveway_fluent
```

## Camera with two lenses as two tiles

For the TrackMix, Duo, OMVI and other cameras with two lenses, each lens can get its own tile. Both tiles belong to the same device: a detection makes the card jump to the device only once, and if one of its tiles is already selected, it stays selected. The arrow in the image switches between the two tiles. This example uses German entity IDs (Home Assistant in German names the streams `…_standardauflosung_objektiv_0` / `…_objektiv_1`, depending on the version also `…_fliessend_objektiv_0`); in English they end in `…_fluent_lens_0` / `…_fluent_lens_1`.

```yaml
type: custom:reolink-app-card
cameras:
  - name: Einfahrt weit
    entity: camera.einfahrt_standardauflosung_objektiv_0
  - name: Einfahrt Tele
    entity: camera.einfahrt_standardauflosung_objektiv_1   # or the lens 0 entity with lens: 1
```

A notification link opens a specific tile by its name, e.g. `?rac=live&rac_cam=Einfahrt%20Tele` (a space is `%20`). A link with the prefix (`rac_cam=einfahrt`) opens the wide tile. One tile is the lighter option: then the second lens is a quality level of that tile (see [Features](features.md)).

## Without Reolink

Any `camera.*` entity. You get the live view, grid, zoom, snapshot, picture in picture, your own buttons and, if Home Assistant reports it for the camera, two-way audio.

```yaml
type: custom:reolink-app-card
show_scene: false
cameras:
  - name: Terrace
    entity: camera.terrace_hd_stream                     # Tapo
  - name: Garage
    entity: camera.garage_high_resolution_channel        # UniFi Protect
  - name: Driveway
    entity: camera.driveway_mainstream                   # ONVIF / Hikvision
    entities:
      det_person: binary_sensor.driveway_person_detection
      det_vehicle: binary_sensor.driveway_vehicle_detection
      light: light.driveway_floodlight
buttons: [talk, snap, q, { entity: cover.garage_door, icon: mdi:garage }]
```

With `entities:` the card shows detection notices and jumps to the camera like with Reolink cameras, and the spotlight button appears.

## Mixed setup

Reolink cameras keep all their features, the others show what they can.

```yaml
type: custom:reolink-app-card
cameras:
  - name: Front door
    entity: camera.front_door_fluent                     # Reolink doorbell
  - name: Garden
    entity: camera.garden_fluent                         # Reolink
  - name: Terrace
    entity: camera.terrace_hd_stream                     # Tapo
  - name: Garage
    entity: camera.garage_high_resolution_channel        # UniFi Protect
    grid: false                                          # not in the grid view
```

## Doorbell from another maker

Any entity that turns on, is pressed or fires can ring: a binary sensor, button, input or event entity.

```yaml
type: custom:reolink-app-card
doorbell_timeout: 45
cameras:
  - name: Front door
    entity: camera.doorbell_fluent
    doorbell: event.doorbell_ring
    doorbell_fit: cover
```

## Recordings from a folder

For cameras whose recordings land in a folder under *Media → My media* (e.g. copied by an automation or an NVR export). Date and time come from the file name or from day folders.

```yaml
type: custom:reolink-app-card
cameras:
  - name: Terrace
    entity: camera.terrace_hd_stream
    media_folder: /media/tapo/terrace
```

## Wall tablet

Grid with the selected camera on top, events in a sidebar, live view without time limit.

```yaml
type: custom:reolink-app-card
start_view: grid
grid_focus: true
layout: right
live_timeout: 0
auto_switch: true
cameras:
  - entity: camera.front_door_fluent
  - entity: camera.garden_fluent
  - entity: camera.driveway_fluent
```

## Own buttons and colours

A door opener next to the handset, the control panel in the colours of your theme, and the control panel right below the picture.

```yaml
type: custom:reolink-app-card
controls_style: theme
order: [tabs, camera, controls, switch, mode]
buttons:
  - siren
  - light
  - talk
  - entity: lock.front_door
    name: Door opener
    service: lock.open
    confirm: true
    icon: mdi:door-open
  - snap
cameras:
  - entity: camera.front_door_fluent
```
