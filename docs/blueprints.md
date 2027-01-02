# Camera mode and blueprints

[← README](../README.md) · [Features](features.md) · [Configuration](configuration.md) · [Examples](examples.md) · [Camera compatibility](camera-compatibility.md) · [Notifications](notifications.md) · [Blueprints](blueprints.md) · [Troubleshooting](troubleshooting.md) · [Gallery](gallery.md) · [Development](development.md)

The card can show your own mode at the top, e.g. **Away / Home / Night / Off**, and your automations decide what happens in each mode. Three blueprints make this easy to set up (*Doorbell call* also works without the mode):

1. **Create the mode helper:** *Settings → Devices & services → Helpers → Create helper → Dropdown*, name it e.g. "Camera mode", options `Away`, `Home`, `Night`, `Off`.
2. **Show it in the card:** in the card editor under *General card settings → Scene mode & SD card → Mode selector on top*, or `mode_entity: input_select.camera_mode` in YAML. The card picks fitting icons for these names; set your own with `mode_icons`.
3. **Import the blueprints** and create an automation from each:

| Blueprint | What it does | |
| --------- | ------------ | - |
| Camera notification by mode | When a camera detects something (e.g. a person), it sends a notification with a snapshot and the buttons **Live** and **Recording**, but only in the modes you choose, e.g. Away and Night. One automation per camera | [![Import camera notification blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fniondevelop%2Freolink-app-card%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Freolink_app_card%2Fcamera_notification_by_mode.yaml) |
| Camera mode automatic | **Away** when everybody has left, **Home** or **Night** when somebody comes home, and Home ↔ Night at the night times you set | [![Import camera mode blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fniondevelop%2Freolink-app-card%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Freolink_app_card%2Fcamera_mode_automatic.yaml) |
| Doorbell call | When the doorbell rings, your phones get a call-like notification that repeats until somebody answers or declines. **Answer** opens the card with two-way audio on; once somebody answers, it stops on all phones | [![Import doorbell call blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fniondevelop%2Freolink-app-card%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Freolink_app_card%2Fdoorbell_call.yaml) |

All three need Home Assistant 2026.7 or later. If your helper uses other names (e.g. German *Abwesend / Zuhause / Nacht*), enter them in the blueprint. The mode **Off** is never set automatically; choose it in the card when you want no notifications.
