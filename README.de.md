<p align="center"><img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/logo.png" width="128" alt="Reolink App Card logo"></p>

# Reolink App Card

**Reolink, Tapo, UniFi & mehr. Ein App-Erlebnis. In Home Assistant.**

[English](README.md) · **Deutsch**

[![HACS Default](https://img.shields.io/badge/HACS-Default-41BDF5.svg)](https://github.com/hacs/default)
[![Release](https://img.shields.io/github/v/release/niondevelop/reolink-app-card)](https://github.com/niondevelop/reolink-app-card/releases)
[![Downloads](https://img.shields.io/github/downloads/niondevelop/reolink-app-card/total?label=downloads)](https://github.com/niondevelop/reolink-app-card/releases)
[![Stars](https://img.shields.io/github/stars/niondevelop/reolink-app-card?style=flat)](https://github.com/niondevelop/reolink-app-card/stargazers)
[![License: MIT](https://img.shields.io/github/license/niondevelop/reolink-app-card)](LICENSE)
[![Validate](https://github.com/niondevelop/reolink-app-card/actions/workflows/validate.yml/badge.svg)](https://github.com/niondevelop/reolink-app-card/actions/workflows/validate.yml)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-support-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/nion_zh)

<img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/hero.webp" alt="Reolink App Card auf einem Desktop-Dashboard und auf dem Handy" width="100%">

Eine moderne Kamera-Karte für Home Assistant, alles in einem. Kameras ansehen, Aufnahmen durchsuchen, die Türklingel annehmen und Geräte steuern – in einer übersichtlichen Oberfläche.

**Gegensprechen** mit Kameras und Türklingeln: im Browser, in der Companion-App und auf Wandtablets (Fully Kiosk, Kiosk Satellite). Was es braucht: [Gegensprechen](#gegensprechen).

Ursprünglich von der Reolink-App inspiriert, gemacht für jede Kamera-Entität in Home Assistant. **Eine Reolink-Kamera ist nicht nötig.**

[![Im Marketplace öffnen](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=niondevelop&repository=reolink-app-card&category=plugin)

> [!NOTE]
> Die Karte ist noch in Arbeit. Wenn etwas nicht funktioniert, bitte [ein Issue eröffnen](https://github.com/niondevelop/reolink-app-card/issues/new/choose). 🐛

## Eine Karte. Kameras verschiedener Hersteller.

**Reolink** · **Tapo** · **UniFi Protect** · **Hikvision** · **ONVIF** · **jede Kamera in Home Assistant**

- **Jede Kamera in Home Assistant:** Livebild, Raster, Zoom, Schnappschuss, Bild im Bild, eigene Knöpfe, Aufnahmen aus einem Medienordner; Gegensprechen, wo Home Assistant es unterstützt.
- **Reolink-Kameras zusätzlich:** Kamera-Einstellungen, SD-Karten-Wiedergabe mit Ereignissen, Erkennungen, Schwenken, Neigen & Zoomen, Sirene, Scheinwerfer, Schnellantworten.
- **Kameras im Einsatz:** viele Reolink-Modelle, dazu von Nutzern gemeldete Kameras von Kuna, Yi, Ring und Wyze. Liste, Details und was sich mit `entities:` ergänzen lässt: **[Kamera-Kompatibilität](docs/camera-compatibility.md)** (Englisch).

<img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/demo/overview.gif" width="320" alt="Livebild, Kamerawechsel und Rasteransicht"> <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/multi-brand.webp" width="320" alt="Reolink-, Tapo- und UniFi-Protect-Kameras in einer Karte">

## Warum diese Karte?

Die Standard-Kamerakarte von Home Assistant zeigt ein Bild. Diese Karte ist eine ganze Kamera-App:

- **Livebild, das Akku spart:** startet, wenn die Karte sichtbar ist, pausiert nach 5 Minuten oder wenn du weggehst; das rote **LIVE** steht nur da, wenn das Video wirklich läuft.
- **Aufnahmen mit Zeitleiste:** Tagesauswahl, Filter für Person, Fahrzeug, Tier und mehr, zoombare 24-Stunden-Zeitleiste, Vorschaubilder, Geschwindigkeit und Download.
- **Schwenken, Neigen & Zoomen:** Pfeile, Zoom und gespeicherte Positionen für PTZ-Kameras, direkt unter dem Bild.
- **Türklingel wie ein Telefonanruf:** Ablehnen, Schnellantwort oder Annehmen – Annehmen startet gleich das Gegensprechen.
- **Intelligente Erkennung:** sieht eine Kamera eine Person, ein Fahrzeug oder ein Tier, springt die Karte zu ihr.
- **Alle Kameras auf einmal:** Rasteransicht; auf breiten Bildschirmen eine Seitenleiste mit Ereignissen und Einstellungen.
- **Fischauge und Breitbild:** Fischaugenbild entzerren und sich darin umsehen, oder ein 32:9-Bild in zwei Hälften übereinander teilen.
- **Dein eigenes Bedienpanel:** eingebaute Knöpfe in beliebiger Reihenfolge, dazu dein Türöffner oder das Terrassenlicht; Farben aus deinem Design oder eigene.
- **In einer Minute eingerichtet:** der visuelle Editor findet deine Kameras; YAML ist nicht nötig.
- **Sieben Sprachen:** Englisch, Deutsch, Französisch, Kroatisch, Polnisch, Russisch und Slowenisch.

Alle Funktionen: **[docs/features.md](docs/features.md)** (Englisch)

<p align="center">
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/live.webp" width="32%" alt="Schwenken, Neigen und Zoomen mit gespeicherten Positionen">
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/playback.webp" width="32%" alt="Wiedergabe mit Zeitleiste">
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/doorbell.webp" width="32%" alt="Klingel-Anrufbildschirm">
  <br>
  <b>Schwenken, Neigen & Zoomen</b> · <b>Wiedergabe</b> · <b>Türklingel</b>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/light.webp" width="32%" alt="Helles Design">
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/dark.webp" width="32%" alt="Dunkles Design">
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/grid.webp" width="32%" alt="Rasteransicht">
  <br>
  <b>Helles Design</b> · <b>Dunkles Design</b> · <b>Raster</b>
</p>

**Handy, Tablet und Desktop:** schmale Karten zeigen alles untereinander, breite Karten bekommen eine Seitenleiste.

<img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/landscape.webp" width="100%" alt="Breite Karte mit Seitenleiste">

Weitere Bilder und alle Animationen (Wiedergabe, Türklingel, Erkennung, Anpassen, Layout auf allen Geräten): **[Galerie](docs/gallery.md)**

<sub>Die Screenshots zeigen die echte Karte in einem nachgebildeten Home Assistant mit Demo-Fotos.</sub>

## Installation

### Marketplace / HACS

[![Im Marketplace öffnen](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=niondevelop&repository=reolink-app-card&category=plugin)

1. **Einstellungen → Marketplace** öffnen (ab Home Assistant 2026.11; in älteren Versionen **HACS**)
2. Nach „Reolink App Card“ suchen und **Installieren** wählen
3. Browser neu laden (in der Companion-App: Einstellungen → *Frontend-Cache zurücksetzen*)

Die Karte ist im Standard-Katalog des Marketplace / HACS, ein benutzerdefiniertes Repository ist nicht nötig. Wer sie früher als benutzerdefiniertes Repository hinzugefügt hat, kann diesen Eintrag entfernen; die installierte Karte bleibt.

Der Marketplace trägt die Dashboard-Ressource selbst ein (`/local/community/reolink-app-card/reolink-app-card.js`). Wer Ressourcen in YAML verwaltet, trägt sie dort selbst ein.

### Manuelle Installation

`dist/reolink-app-card.js` nach `/config/www/` kopieren und unter **Einstellungen → Dashboards → Ressourcen** als JavaScript-Modul mit der URL `/local/reolink-app-card.js` hinzufügen.

## Konfiguration

Die Karte mit **Karte hinzufügen → Reolink App Card** einfügen und im visuellen Editor die Kameras wählen. Oder in YAML:

```yaml
type: custom:reolink-app-card
cameras:
  - name: Haustür
    entity: camera.haustur_standardauflosung   # Reolink
  - name: Terrasse
    entity: camera.terrasse_hd_stream          # Tapo, UniFi Protect, ONVIF … gehen genauso
```

Unter *Zum Dashboard hinzufügen* bei einer Reolink-Kamera wird die Karte auch fertig eingerichtet vorgeschlagen.

## Gegensprechen

1. **Labs-Funktion einschalten** (einmal, gilt für alle Geräte): ab Home Assistant 2026.11 unter *Einstellungen → System → Labs → Zwei-Wege-Audio* (Admin-Konto). Ohne sie meldet Home Assistant bei keiner Kamera Zwei-Wege-Audio, und der Hörer bleibt ausgegraut.
2. **Der Kamera-Stream** muss Zwei-Wege-Audio melden und über **WebRTC** laufen.
3. **Home Assistant so öffnen**, wie es die Tabelle zeigt.

Nicht nötig mit `talk_app: true` (der Hörer öffnet die Reolink-App) oder `talk_url` (eigener Link).

| Geöffnet in | HTTPS | HTTP |
| --- | :-: | :-: |
| Browser (PC, Handy) | ✅ | ❌ |
| Companion-App | ✅ | ✅ ¹ |
| Fully Kiosk Browser | ✅ ² | ❌ |
| Kiosk Satellite | ✅ ³ | ❌ |
| Unterwegs | ✅ ⁴ | – |

- **HTTPS** (Nabu Casa, Reverse Proxy, eigenes Zertifikat): Der Browser bzw. die Seite in der App stellt das Mikrofon über den WebRTC-Player von Home Assistant und fragt einmal nach der Berechtigung. Halten zum Sprechen (Standard) oder `talk_mode: open`.
- **HTTP** (z. B. `http://homeassistant.local:8123`): Browser sperren das Mikrofon ohne HTTPS.
- ¹ Neuere Companion-Apps senden das Mikrofon selbst. Auf den Hörer tippen zum Anrufen, nochmals tippen zum Auflegen.
- ² In Fully *Web Content Settings → Enable Microphone Access* einschalten und Fully in Android das Mikrofon erlauben.
- ³ *Enable microphone access* an (Standard) und der App in Android das Mikrofon erlauben. Die Wake-Word-Erkennung pausiert während des Gesprächs.
- ⁴ Meist HTTPS über Nabu Casa; geht, wenn WebRTC verbindet.

**Gegensprechen prüfen** am Ende der Kamera-Einstellungen zeigt, was auf dem gerade benutzten Gerät gilt: HTTPS oder HTTP mit der Companion-App, Mikrofon-Berechtigung sowie Zwei-Wege-Audio und WebRTC je Stream. Details: [Setup notes](docs/troubleshooting.md#setup-notes) (Englisch).

## Dokumentation

Die ausführliche Dokumentation ist auf Englisch.

| | |
| - | - |
| [Funktionen](docs/features.md) | Alles, was die Karte kann |
| [Konfiguration](docs/configuration.md) | Alle Optionen für Karte und Kameras, Entitäten, Bedienpanel, Farben |
| [Beispiele](docs/examples.md) | Nur Reolink, ohne Reolink, gemischt, Türklingel, Medienordner, Wandtablet |
| [Kamera-Kompatibilität](docs/camera-compatibility.md) | Funktionsmatrix, Kameras im Einsatz, Home-Assistant-Versionen |
| [Benachrichtigungen](docs/notifications.md) | Karte aus einer Push-Benachrichtigung öffnen (Live, Aufnahme, Annehmen) |
| [Blueprints](docs/blueprints.md) | Kameramodus, Benachrichtigung je nach Modus, Klingel-Anruf |
| [Fehlerbehebung](docs/troubleshooting.md) | Häufige Fragen, Hinweise zur Einrichtung, bekannte Einschränkungen |
| [Galerie](docs/gallery.md) | Alle Screenshots und Animationen |
| [Entwicklung](docs/development.md) | Bauen, Tests, Screenshots, Statistiken |

## Bekannte Einschränkungen

- Der Entwickler testet mit einem Reolink Home Hub, Argus- und Lumus-Kameras und der Android-Companion-App. Andere Kameras testen Nutzer: siehe [Kameras im Einsatz](docs/camera-compatibility.md#cameras-in-use).
- Gegensprechen ist eine Vorschau-Funktion (Labs) von Home Assistant und braucht im Browser HTTPS.
- Aufnahmen in hoher Auflösung sind oft H.265, das Chrome und Firefox nicht immer abspielen.
- Ein Update von Home Assistant kann Teile des Livebilds stören, bis die Karte angepasst ist.

Alle Details: [Known limitations](docs/troubleshooting.md#known-limitations)

## Community und Feedback

**Nutzt du die Karte mit Tapo, UniFi Protect, Hikvision, ONVIF oder einer anderen Kamera?** Erzähl uns, was funktioniert: [Kompatibilitätsmeldung](https://github.com/niondevelop/reolink-app-card/issues/new?template=camera_compatibility.yml). Jede Meldung hilft, eine geprüfte Kompatibilitätsliste aufzubauen.

- Einen Fehler gefunden? [Fehlermeldung](https://github.com/niondevelop/reolink-app-card/issues/new?template=bug_report.yml)
- Eine Idee? [Funktionswunsch](https://github.com/niondevelop/reolink-app-card/issues/new?template=feature_request.yml)
- Neue Versionen vor der Veröffentlichung testen: [TESTING.de.md](TESTING.de.md)
- Am Code mitarbeiten: [CONTRIBUTING.md](CONTRIBUTING.md)

## Danke

Danke an alle, die an der Karte mitgebaut haben:

- [@BeGiBue](https://github.com/BeGiBue) – zweites Objektiv als eigene Kamera, Kameraauswahl im Raster, Vollbild auf dem iPhone, Zonen und Linien der smarten Erkennung, Einstellungsgruppen, Korrekturen der Wiedergabe
- [@ohadmen](https://github.com/ohadmen) – Fischauge-Ansicht mit virtuellem Schwenken, Neigen und Zoomen
- [@szbotms](https://github.com/szbotms) – Vorschaubilder der Aufnahmen in der Ereignisliste, Start in der Rasteransicht
- [@Barma-lej](https://github.com/Barma-lej) – russische Übersetzung und Ideen für eigene Knöpfe und das Raster
- [@Krzysztonek](https://github.com/Krzysztonek) – polnische Übersetzung
- [@sinkovcm-jpg](https://github.com/sinkovcm-jpg) – slowenische Übersetzung
- [@tomoo777](https://github.com/tomoo777) – kroatische Übersetzung

Und an alle, die im Forum und auf GitHub Fehler, Ideen und ihre Kameras melden.

## Unterstützung

Wenn dir die Karte gefällt, kannst du mir einen Kaffee spendieren. Danke!

<a href="https://buymeacoffee.com/nion_zh"><img src="https://img.buymeacoffee.com/button-api/?text=Buy%20me%20a%20coffee&emoji=%E2%98%95&slug=nion_zh&button_colour=FFDD00&font_colour=000000&font_family=Inter&outline_colour=000000&coffee_colour=ffffff" height="40" alt="Buy me a coffee"></a>

## Lizenz

[MIT](LICENSE)
