# Reolink App Card

[English](README.md) · **Deutsch** · [Français](README.fr.md)

[![HACS Default](https://img.shields.io/badge/HACS-Default-41BDF5.svg)](https://github.com/hacs/default)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-support-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/nion_zh)

Eine Lovelace-Karte für Home Assistant, die sich wie die offizielle Reolink-App anfühlt: Livebild, Gegensprechen, Steuerung, Einstellungen und Wiedergabe der SD-Karten-Aufnahmen in einer Karte. Gebaut für Reolink-Kameras an einem **Reolink Home Hub** (z. B. die akkubetriebene Argus-Serie) oder **direkt in Home Assistant**, über die offizielle [Reolink-Integration](https://www.home-assistant.io/integrations/reolink/). **Kameras anderer Hersteller** (z. B. Tapo, UniFi, Hikvision, ONVIF) gehen auch: Livebild, Schnappschuss, Zoom, Bild im Bild, Gegensprechen, wenn Home Assistant es für die Kamera kann, eigene Steuerknöpfe und Aufnahmen aus einem Medienordner.

> [!NOTE]
> ⚠️ Diese Karte ist noch in Arbeit. Es kann unfertige Funktionen oder Fehler geben. Wenn dir ein Problem auffällt, [erstelle bitte ein Issue](https://github.com/niondevelop/reolink-app-card/issues) auf GitHub. 🐛

> [!IMPORTANT]
> **Alle Funktionen mit der Reolink-Integration.** Einstellungen, Sirene, Licht, Erkennungen, Schnellantworten und die Wiedergabe der SD-Karte brauchen Kameras, die über die offizielle Reolink-Integration in Home Assistant eingebunden sind: über einen **Reolink Home Hub** (oder Home Hub Pro) oder **direkt**, ohne Hub. Jede andere `camera.*`-Entität lässt sich mit `entity:` hinzufügen und bekommt das Livebild und die allgemeinen Funktionen; Reolink-Funktionen sind dann ausgeblendet. Kameras, die nur von einem anderen Home Assistant übernommen werden, zeigen das Livebild, aber keine Aufnahmen (siehe [Bekannte Einschränkungen](#bekannte-einschränkungen)).

<p>
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/live.png" width="260" alt="Live-Ansicht">
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/playback.png" width="260" alt="Wiedergabe">
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/settings.png" width="260" alt="Einstellungen">
</p>

<sub>Screenshots mit einem gerenderten Demo-Bild statt einer echten Kamera.</sub>

## Inhalt

- [Funktionen](#funktionen)
- [Installation](#installation)
  - [Über den Marketplace bzw. HACS](#über-den-marketplace-bzw-hacs)
  - [Manuelle Installation](#manuelle-installation)
- [Konfiguration](#konfiguration)
  - [Karten-Optionen](#karten-optionen)
  - [Kamera-Optionen](#kamera-optionen)
  - [Aus einer Mitteilung öffnen](#aus-einer-mitteilung-öffnen)
  - [Kamera-Modus und Blueprints](#kamera-modus-und-blueprints)
  - [Farbe anpassen](#farbe-anpassen)
- [Hinweise](#hinweise)
- [Bekannte Einschränkungen](#bekannte-einschränkungen)
- [Entwicklung](#entwicklung)
- [Unterstützen](#unterstützen)
- [Lizenz](#lizenz)

## Funktionen

- **Echtes Livebild:** startet automatisch, sobald die Karte sichtbar ist, und pausiert nach 5 Minuten (einstellbar) oder sofort, wenn du wegscrollst oder die App verlässt. Das rote **LIVE** steht nur, solange das Video wirklich läuft: Vor dem ersten Bild steht „Verbinde …“, bleibt das Bild stehen, steht „Stockt“ (antippen verbindet neu), im Raster auf jeder Kachel.
- **Schonende Vorschau:** Im pausierten Zustand zeigt die Karte das letzte Bild als Standbild, statt die Akkukamera ständig neu abzufragen.
- **Ton:** Der Lautsprecher-Button im Bild schaltet den Ton der Kamera ein und aus. Mit `audio: auto` ist der Ton an, sobald das Livebild läuft.
- **Gegensprechen:** direkt aus der Karte durch die Kamera sprechen, mit Hörer-Button und Gesprächsansicht wie in der Reolink-App (Labs-Funktion von Home Assistant, siehe Hinweise).
- **Klingel:** für eine Reolink-Klingel oder eine Kamera, die du als Klingel nutzt: Beim Klingeln erscheint eine Anrufansicht mit Ablehnen und Annehmen. Annehmen startet das Gegensprechen. **Schnellantwort** spielt eine der in der Klingel gespeicherten Ansagen (die aus der Reolink-App) über ihren Lautsprecher ab, ohne abzunehmen; dieselbe Liste gibt es als Knopf im Bedienpanel.
- **Schwenken & Neigen (PTZ):** Steuerkreuz, Zoom und gespeicherte Positionen für schwenkbare Kameras. Bei einer TrackMix ohne Zoom-Tasten steuern + und − die Entität für den optischen Zoom.
- **Zwei Objektive:** Bei TrackMix, Duo und anderen Kameras mit zwei Objektiven (z. B. OMVI) ist das zweite Objektiv (Tele) eine zusätzliche Stufe im Qualitätsmenü und in der Wiedergabe. Der Pfeil im Bild wechselt mit einem Tipp zum anderen Objektiv. Wer jedes Objektiv als eigene Kamera möchte, trägt die Kamera zweimal ein, das zweite Mal mit `entity: camera.<…>_objektiv_1` (oder `lens: 1`): Diese Kamera zeigt dann Livebild und Aufnahmen des zweiten Objektivs. Das geht auch bei einer TrackMix an Hub/NVR. Sparsamer ist die Stufe im Qualitätsmenü: Mit zwei Kacheln laufen im Raster zwei Livestreams des Geräts über Home Assistant (nicht gewählte Kacheln in „Flüssig“).
- **Breite Bildschirme:** Bei einer breiten Karte läuft das Livebild links weiter, daneben steht ein Panel (rechts oder links, Option `layout`; oder alles unten). Im Panel stehen die **Ereignisse** – antippen spielt die Aufnahme im Bild ab. Die **Einstellungen** öffnen sich als eigenes Panel nur auf Wunsch. Das Panel lässt sich zuklappen und über den Griff am Bildrand wieder öffnen; die Wahl merkt sich das Gerät. Die Knöpfe sitzen kompakt unter dem Bild.
- **Öffnen aus einer Mitteilung:** Ein Link in deiner Push-Mitteilung öffnet die richtige Kamera live oder spielt die passende Aufnahme ab.
- **Steuerleiste wie in der Reolink-App:** Sprechen, Ton-Alarm, Spotlight, Aufnahme, Schnappschuss und Qualität (Flüssig, Balanciert, Klar). Die gewählte Qualität merkt sich jedes Gerät.
- **Kameras anderer Hersteller:** jede andere Kamera-Entität (z. B. Tapo, Unifi) lässt sich mit `entity:` hinzufügen. Sie zeigt Livebild, Schnappschuss, Zoom, Gegensprechen (wenn die Kamera es kann) und die eigenen Knöpfe des Bedienpanels; reine Reolink-Funktionen sind ausgeblendet.
- **Eigenes Bedienpanel:** eingebaute Knöpfe ein- und ausblenden, beliebig anordnen und eigene Knöpfe ergänzen, z. B. einen Türöffner oder das Terrassenlicht. Für die ganze Karte oder pro Kamera, im visuellen Editor (siehe [Bedienpanel](#bedienpanel)).
- **Modus-Auswahl oben:** entweder der Reolink-Szenenmodus des Hubs (Deaktiviert / Zuhause / Abwesend) oder ein eigener Modus aus Home Assistant (`mode_entity`), etwa für Push-Benachrichtigungen. Dazu die Belegung der SD-Karte: der gewählten Kamera, wenn sie eine eigene hat, sonst die des Hubs, mit Warnung, wenn sie fast voll ist.
- **Automatischer Sprung bei Erkennung:** Erkennt eine Kamera eine Person, ein Fahrzeug oder ein Tier, wechselt die Karte dorthin und zeigt die Erkennung im Bild an. Ein Hinweis erscheint nur für eine Kamera, die gerade nicht im Bild ist. Das gilt auch für Zonen und Linien der smarten Erkennung (Grenzlinie, Eindringen, Herumlungern …); der Hinweis nennt dann die Zone, z. B. „Person-Grenzlinie Garten erkannt“. Mit `detections` legst du fest, welche Erkennungen zählen, z. B. beim Eingang nur Personen: Fahrzeuge dort geben dann keinen Hinweis, keinen Sprung und erscheinen nicht in seiner Ereignisliste.
- **Alle Kameras gleichzeitig:** Rasteransicht mit allen Livebildern. Ein Tipp wählt eine Kamera (blauer Rahmen); die Steuerleiste, Schwenken & Neigen und die Qualität gelten dann für sie. Ein weiterer Tipp öffnet sie gross. Eine Erkennung markiert ihre Kachel rot, ändert die Auswahl aber nicht.
- **Digitaler Zoom:** mit zwei Fingern zoomen, doppeltippen zum Vergrössern, mit dem Mausrad bei gedrückter Ctrl-Taste. Pro Kamera lässt sich ein Start-Ausschnitt einstellen (`zoom`), z. B. bei einem Fischaugen-Objektiv.
- **Bild im Bild:** Der Knopf unten im Livebild öffnet die Kamera in einem kleinen schwebenden Fenster, so behältst du die Haustür im Blick, während du anderes machst. Ab Home Assistant 2026.12 für alle Streams (auch MJPEG); dort schaltet die Karte zudem den Ton ohne Neuaufbau der Verbindung ein, was Ton und Gegensprechen schneller macht.
- **Einstellungen in Gruppen:** Allgemein, Erkennung (PIR- und KI-Empfindlichkeit), Bild (Helligkeit, Kontrast, Sättigung, Schärfe), Flutlicht, Ton & Aufnahme – mit Reglern und Auswahllisten.
- **Wiedergabe:** Tagesauswahl, Filter nach Ereignistyp (Person, Fahrzeug, Tier, Bewegung, dazu Klingeln, Paket, Gesicht und Smart-Ereignisse, wenn sie vorkommen), farbige 24-Stunden-Zeitleiste (mit Mausrad oder zwei Fingern vom ganzen Tag bis auf Minuten zoomen, Ziehen verschiebt; Tippen auf eine Lücke springt zum nächsten Clip; am PC: Leertaste = Pause, ←/→ = vorheriger/nächster Clip, Umschalt + ←/→ = 10 s), Geschwindigkeit (0,5× bis 4×), nächster Clip automatisch, Clip herunterladen und ein Umschalter **Niedrig / Hoch** für die Auflösung, der auf jedem Gerät gespeichert wird (unabhängig von der Livebild-Qualität).
- **Privatsphäre-Modus:** Hat eine Kamera einen Privatsphäre-Modus (z. B. E1), schaltet ihn ein Knopf im Bedienpanel ein und aus. Ist er an, lädt die Karte weder Livebild noch Standbild, sondern zeigt einen Hinweis mit **Ausschalten**; danach startet das Livebild von selbst wieder.
- **Akku-Warnung:** Hinweis bei schwachem Akku und bei zu hoher oder zu tiefer Batterietemperatur. Ein Tipp auf den Ladestand im Bild öffnet seinen Verlauf.
- **Visueller Editor:** Kameras werden automatisch erkannt und lassen sich per Klick hinzufügen.
- **Kartenvorschläge:** Bei *Zum Dashboard hinzufügen* an einer Reolink-Kamera (oder am Hub) erscheint die Karte unter den Community-Vorschlägen, fertig eingerichtet.
- **Englisch, Deutsch, Französisch, Kroatisch, Polnisch und Slowenisch,** passend zur Sprache von Home Assistant.

Einträge für Entitäten, die es nicht gibt oder die deaktiviert sind, blendet die Karte automatisch aus.

<p>
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/grid.png" width="300" alt="Rasteransicht">
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/doorbell.png" width="300" alt="Klingel">
</p>
<p>
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/landscape.png" width="606" alt="Breite Ansicht mit Seitenleiste">
</p>

## Installation

[![Im Marketplace öffnen](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=niondevelop&repository=reolink-app-card&category=plugin)

### Über den Marketplace bzw. HACS

1. **Einstellungen → Marketplace** öffnen (ab Home Assistant 2026.11; davor in **HACS**)
2. Nach „Reolink App Card“ suchen und **Installieren**
3. Browser neu laden (in der Companion-App: Einstellungen → *Frontend-Cache zurücksetzen*)

Die Karte ist im Standard-Katalog von Marketplace bzw. HACS, ein benutzerdefiniertes Repository ist nicht nötig. Wer sie früher als benutzerdefiniertes Repository hinzugefügt hat, kann diesen Eintrag entfernen; die installierte Karte bleibt.

Der Marketplace legt die Dashboard-Ressource selbst an (`/local/community/reolink-app-card/reolink-app-card.js`). Wer die Ressourcen in YAML pflegt, trägt sie dort selbst ein.

### Manuelle Installation

`dist/reolink-app-card.js` nach `/config/www/` kopieren und unter **Einstellungen → Dashboards → Ressourcen** als JavaScript-Modul mit der URL `/local/reolink-app-card.js` hinzufügen.

## Konfiguration

Am einfachsten über den visuellen Editor: Karte hinzufügen → „Reolink App Card“. Oder in YAML:

```yaml
type: custom:reolink-app-card
cameras:
  - name: Eingang
    entity: camera.kamera_eingang_standardauflosung
  - name: Garten
    entity: camera.kamera_garten_standardauflosung
```

### Karten-Optionen

| Option                    | Standard      | Beschreibung |
| ------------------------- | ------------- | ------------ |
| `cameras`                 | –             | **Pflicht.** Liste der Kameras (siehe unten) |
| `audio`                   | `manual`      | Audioausgabe: `manual` (Livebild startet stumm, Ton über den Lautsprecher-Button) oder `auto` (Ton an, sobald das Livebild läuft; Browser erlauben das erst, nachdem du einmal auf die Seite getippt hast) |
| `default_quality`         | `fluent`      | Startqualität: `fluent` (Flüssig), `balanced` (Balanciert) oder `clear` (Klar). Die gewählte Qualität merkt sich jedes Gerät pro Kamera. Fehlt einer Kamera die Stufe (in Home Assistant ist der Reolink-Stream „Klar“ standardmässig deaktiviert), läuft die nächst niedrigere, ohne dass die Wahl verloren geht |
| `live_timeout`            | `300`         | Sekunden, nach denen das Livebild pausiert. `0` = kein Limit. Auch pro Kamera möglich, im Raster gilt das kürzeste |
| `talk_mode`               | `ptt`         | Gegensprechen: `ptt` (gedrückt halten zum Sprechen, der Ton der Kamera ist dabei stumm) oder `open` (Mikrofon das ganze Gespräch offen) |
| `auto_live`               | `true`        | Livebild automatisch starten, sobald die Karte sichtbar ist |
| `auto_switch`             | `true`        | Bei einer Erkennung automatisch zur betroffenen Kamera springen |
| `alert_seconds`           | `8`           | Wie lange der Erkennungs-Hinweis sichtbar bleibt |
| `alert_other_only`        | `false`       | Auch im Raster keinen Erkennungs-Hinweis (dort sind alle Kameras im Bild). In der Einzelansicht gibt es für die Kamera im Bild nie einen Hinweis, das zeigen schon ihre Erkennungs-Chips |
| `playback_preload`        | automatisch   | Aufnahmen vor dem Abspielen ganz laden. Standard: nur auf iPhone/iPad, weil iOS die Wiedergabe-URL der Reolink-Integration sonst nicht abspielt (sie unterstützt keine Range-Anfragen). `true`/`false` erzwingt es |
| `autoplay_next`           | `true`        | Nach dem Ende eines Clips den nächsten abspielen |
| `playback_order`          | `newest_first` | Welcher Clip der nächste ist (Knopf und `autoplay_next`): `newest_first` spielt den älteren, `oldest_first` den neueren, so laufen Ereignisse in der Reihenfolge ab, in der sie passiert sind. Die Pfeiltasten ←/→ gehen immer zum älteren/neueren Clip. Auch pro Kamera |
| `playback_start`          | `detection`   | Wo ein Clip startet: `detection` springt 3 s vor die erste Erkennung im Clip (aus dem Verlauf der Sensoren Person/Fahrzeug/Tier/Besucher/Bewegung in Home Assistant, wie in der Reolink-App); ohne passenden Eintrag und bei Daueraufnahmen ab Anfang. `beginning` startet immer am Anfang |
| `playback_badge`          | `true`        | Uhrzeit des Clips oben im Bild während der Wiedergabe. `false` blendet sie aus, z. B. wenn die Kamera die Uhrzeit schon ins Video brennt. Auch pro Kamera |
| `detections`              | alle          | Erkennungen, auf die die Karte reagiert: Hinweis, rote Markierung, Sprung zur Kamera, Erkennungs-Chips und Ereignisliste. Liste aus `person`, `vehicle`, `animal`, `motion`, `smart` (Zonen und Linien), `doorbell`, `package`, `face`, `crying`. Clips ohne Erkennung (z. B. Daueraufnahme) bleiben immer in der Liste. Auch pro Kamera |
| `ptz_speed`               | Integration   | Geschwindigkeit für Schwenken, Neigen und Zoomen, `1` (sehr langsam) bis `64` (schnell). Die Karte bewegt dann mit `reolink.ptz_move`. Die Geschwindigkeit aus der Reolink-App ist in Home Assistant nicht verfügbar. Auch pro Kamera |
| `battery_warning`         | `20`          | Akku-Warnung ab diesem Ladestand (%). `0` = aus |
| `temperature_warning`     | `45`          | Warnung bei Batterietemperatur ab (°C, auch wenn Home Assistant °F anzeigt: der Wert wird umgerechnet). `false` = aus |
| `temperature_low_warning` | `-10`         | Warnung bei Batterietemperatur bis (°C). `false` = aus |
| `mode_entity`             | –             | Eigene Modus-Auswahl oben in der Karte, z. B. ein `input_select` mit „Abwesend / Zuhause / Nacht / Aus“ für deine Benachrichtigungs-Automation. Ersetzt dort den Reolink-Szenenmodus |
| `mode_icons`              | –             | Eigene Symbole je Option, z. B. `{ Nacht: mdi:weather-night }`. Ohne Angabe wählt die Karte passende Symbole für typische Namen |
| `show_scene`              | `true`        | Reolink-Szenenmodus des Hubs anzeigen. Mit `mode_entity` erscheint nur die eigene Modus-Zeile, es gibt also höchstens eine Modus-Zeile |
| `show_sd`                 | `true`        | SD-Belegung anzeigen (der gewählten Kamera, sonst des Hubs) und Warnung, wenn sie fast voll ist |
| `show_hub`                | `true`        | Ältere Option: `false` blendet Szenenmodus und SD-Belegung zusammen aus |
| `show_camera_tabs`        | `true`        | Kameraauswahl oben anzeigen |
| `show_live_playback`      | `true`        | Umschalter Live / Wiedergabe anzeigen |
| `show_controls`           | `true`        | Bedienpanel und Steuerkreuz unter dem Bild anzeigen |
| `show_settings`           | `true`        | Einstellungen der Kamera anzeigen |
| `start_view`              | `single`      | Startansicht: `single` (eine Kamera) oder `grid` (alle Kameras im Raster) |
| `thumbnails`              | `true`        | Vorschaubilder der Aufnahmen in der Ereignisliste (ab Home Assistant 2026.12); das farbige Ereignissymbol steht dann klein unten rechts im Bild. `false` zeigt nur die Symbole |
| `grid_focus`              | `false`       | Raster: die gewählte Kamera oben in voller Breite, die übrigen klein darunter |
| `aspect_ratio`            | `16:9`        | Bildformat der Karte: `16:9`, `auto` (aus dem Bild der Kamera, z. B. 4:3-Kameras ohne schwarze Ränder) oder fest wie `4:3`. Auch pro Kamera möglich; im Raster gilt es für die grosse Kachel mit `grid_focus` |
| `grid_columns`            | automatisch   | Spalten in der Rasteransicht (`1`–`4`). Automatisch: 2, bei mehr als vier Kameras 3 |
| `show_mode`               | `true`        | Modus-Zeile anzeigen (eigene `mode_entity` oder Reolink-Szenenmodus). Die SD-Belegung bleibt |
| `talk_prepare`            | `false`       | Gegensprechen vorbereiten: Das Livebild öffnet mit einem stummen Sprechkanal, Sprechen startet dann sofort statt nach einem Neuaufbau der Verbindung. Der Kanal ist nur offen, solange das Livebild läuft; das Mikrofon wird erst beim Sprechen benutzt. Auch pro Kamera möglich |
| `buttons`                 | alle          | Knöpfe des Bedienpanels und ihre Reihenfolge, siehe [Bedienpanel](#bedienpanel). Auch pro Kamera möglich |
| `hub_prefix`              | automatisch   | Gemeinsamer Teil der Hub-Entity-IDs. Nur nötig, wenn der Hub nicht automatisch gefunden wird |
| `hub_entities`            | –             | Hub-Entitäten einzeln setzen: `scene`, `storage` |
| `language`                | `auto`        | `auto`, `en`, `de`, `fr`, `hr`, `pl` oder `sl` |
| `layout`                  | `auto`        | Anordnung bei breiter Karte (ab etwa 760 px): `auto` (Seitenleiste rechts), `right`, `left` oder `bottom`. Schmale Karten und Handys zeigen immer alles untereinander |
| `panel`                   | `events`      | Seitenleiste beim ersten Öffnen: `events` (Ereignisse), `settings` (Einstellungen) oder `none` (zugeklappt). Danach gilt die zuletzt auf dem Gerät gewählte |
| `playback`                | `true`        | `false` blendet den Reiter „Wiedergabe“ aus. Bei Kameras, für die Home Assistant keine Aufnahmen anbietet, geschieht das automatisch |
| `doorbell_timeout`        | `30`          | Wie lange die Anrufansicht der Klingel bleibt (Sekunden) |
| `doorbell_sound`          | `true`        | Beim Klingeln einen kurzen Klingelton auf dem Gerät abspielen |
| `doorbell_fit`            | `contain`     | Bild beim Klingeln: `contain` zeigt das ganze Bild, `cover` füllt die Fläche und schneidet die Ränder ab, wie die Anrufansicht der Reolink-App. Auch pro Kamera |
| `talk_url`                | –             | Optional: Link, den der Sprechen-Button öffnet (z. B. die Reolink-App), wenn Gegensprechen nicht verfügbar ist. Auch pro Kamera möglich |

### Kamera-Optionen

| Option       | Beschreibung |
| ------------ | ------------ |
| `entity`     | **Pflicht** (oder `prefix`). Ein beliebiger Stream der Kamera, z. B. `camera.kamera_eingang_standardauflosung`. Daraus findet die Karte alle weiteren Entitäten der Kamera |
| `prefix`     | Alternative zu `entity`: der gemeinsame Teil der Entity-IDs, z. B. `kamera_eingang` für `camera.kamera_eingang_standardauflosung` |
| `name`       | Angezeigter Name |
| `media_name` | Name der Kamera in der Reolink-Medienquelle (Medien → Reolink). Nötig für die Wiedergabe, wenn er vom Gerätenamen abweicht |
| `live_timeout` | Live-Limit dieser Kamera in Sekunden (`0` = kein Limit), z. B. kurz für Akku-Kameras |
| `aspect_ratio` | Bildformat dieser Kamera: `16:9`, `auto` oder z. B. `4:3` |
| `detections` | Erkennungen dieser Kamera, auf die die Karte reagiert, z. B. `[person]` (siehe oben) |
| `ptz_speed` | Geschwindigkeit für Schwenken und Neigen dieser Kamera, `1` bis `64` (siehe oben) |
| `playback_badge` | `false`: keine Uhrzeit des Clips im Bild während der Wiedergabe dieser Kamera |
| `playback_order` | `oldest_first`: Clips dieser Kamera in zeitlicher Reihenfolge abspielen (siehe oben) |
| `grid`       | `false`: Kamera erscheint nicht in der Rasteransicht und startet dort keinen Stream (z. B. Akku- oder Solarkameras); in der Kameraliste bleibt sie |
| `talk_app`   | `true`: Der Hörer öffnet bei dieser Kamera immer die Reolink-App (Link aus `talk_url`, sonst automatisch auf Android). Sinnvoll, wenn Home Assistant Zwei-Wege-Audio meldet, der Ton aber nicht an der Kamera ankommt (siehe Hinweise). Auch für die ganze Karte möglich |
| `talk_prepare` | Gegensprechen für diese Kamera vorbereiten (siehe oben), z. B. nur bei der Klingel |
| `talk_url`   | Link für den Sprechen-Button dieser Kamera, wenn Gegensprechen nicht verfügbar ist |
| `doorbell`   | Was bei dieser Kamera klingelt: ein beliebiger Binärsensor, Taster, Schalter, Helfer oder ein Ereignis. Ohne Angabe wird der Besucher-Sensor einer Reolink-Klingel genommen, falls vorhanden. `false` schaltet es ab |
| `doorbell_fit` | `cover`: Bild füllt beim Klingeln dieser Kamera die Fläche (siehe oben) |
| `lens`       | Nur bei Kameras mit zwei Objektiven: `1` startet mit Livebild und Aufnahmen des zweiten Objektivs; der Pfeil im Bild wechselt zum ersten und zurück. Ergibt sich von selbst, wenn `entity` ein Stream des zweiten Objektivs ist (`…_objektiv_1`, `…_lens_1`). Bei einer TrackMix an Hub/NVR ist das zweite Objektiv das Tele (Tele-Stream und Tele-Aufnahmen); der hochauflösende Tele-Stream wird nur genutzt, wenn er in Home Assistant aktiviert ist |
| `entities`   | Einzelne Entitäten überschreiben, z. B. `entities: { light: light.mein_flutlicht }` |
| `playback`   | `false` blendet den Reiter „Wiedergabe“ für diese Kamera aus |
| `media_folder` | Aufnahmen aus einem eigenen Ordner abspielen, z. B. `/media/kuna/vorne` (unter *Medien → Meine Medien*). Geht auch bei Kameras anderer Hersteller. Datum und Uhrzeit kommen aus dem Dateinamen (z. B. `2026-12-01_14-30-05.mp4`, `20261201_143005.mp4` oder Unix-Zeit) oder aus Tagesordnern (`2026-12-01/…` oder `2026/12/01/…`, dann reicht die Uhrzeit im Namen, z. B. `14-30-05.mp4` oder `143005.mp4`); Clips ohne Datum stehen unter „Ohne Datum“ |
| `buttons`    | Eigenes Bedienpanel für diese Kamera, siehe [Bedienpanel](#bedienpanel) |
| `zoom`       | Mit diesem Bildausschnitt starten, z. B. `1.5` bei einem Fischaugen-Objektiv (1 bis 4). Herauszoomen zeigt das ganze Bild |
| `zoom_x`, `zoom_y` | Mitte des Ausschnitts in % der Bildbreite bzw. -höhe (Standard `50`) |

Die Karte findet die Entitäten selbst über das Geräteregister, also in jeder Sprache und auch bei umbenannten Entitäten. Geht das nicht, sucht sie über deutsche und englische Entity-IDs (z. B. `camera.<prefix>_standardauflosung` oder `camera.<prefix>_fluent`). Mit `entities` lässt sich jede einzeln setzen. Die Schlüssel sind: `cam_sd`, `cam_bal`, `cam_hd`, `snap`, `light`, `siren`, `manual_rec`, `privacy`, `rec`, `pir`, `push`, `daynight`, `battery`, `battery_state`, `battery_temp`, `wifi`, `sleep`, `det_person`, `det_vehicle`, `det_animal`, `det_motion` sowie die Einstellungen `pir_sens`, `ai_person`, `ai_vehicle`, `ai_animal`, `img_bright`, `img_contrast`, `img_sat`, `img_sharp`, `anti_flicker`, `ir_bright`, `fl_mode`, `fl_bright`, `volume`, `post_rec` u. a.

### Bedienpanel

`buttons` listet die Knöpfe des Bedienpanels unter dem Bild in der gewünschten Reihenfolge. Eingebaute Knöpfe: `talk`, `reply` (Schnellantwort), `siren`, `light`, `rec`, `privacy`, `snap`, `ptz`, `q`. Ein eingebauter Knopf, der fehlt, ist ausgeblendet; er erscheint ohnehin nur, wenn die Kamera die Funktion hat. Der Hörer steht immer in der Mitte, die übrigen Knöpfe verteilen sich in der gewählten Reihenfolge gleichmässig links und rechts davon.

Eigene Knöpfe funktionieren mit beliebigen Entitäten:

| Schlüssel | Beschreibung |
| --------- | ------------ |
| `entity`  | **Pflicht.** Licht, Schalter, Schloss, Abdeckung, Ventilator, Taster, Skript, Szene oder Automation |
| `name`    | Bezeichnung (Tooltip). Standard: Name der Entität |
| `icon`    | Symbol. Standard: Symbol der Entität |
| `service` | Dienst statt des Standards, z. B. `lock.open` für einen Türöffner |
| `confirm` | Vor dem Ausführen nachfragen. Standard: beim Entriegeln eines Schlosses an |

Standardmässig schaltet ein Knopf Lichter, Schalter, Ventilatoren und Abdeckungen um, drückt Taster, startet Skripte und Szenen und ver- bzw. entriegelt Schlösser. Er leuchtet, solange die Entität an bzw. entriegelt ist.

```yaml
type: custom:reolink-app-card
buttons: [talk, siren, light, snap, q, { entity: light.terrasse, icon: mdi:outdoor-lamp }]
cameras:
  - entity: camera.haustur_standardauflosung
    buttons:
      - siren
      - talk
      - entity: lock.haustuer
        name: Türöffner
        service: lock.open
        confirm: true
      - snap
  - entity: camera.garten_standardauflosung
```

Im visuellen Editor: *Bedienpanel* unter den allgemeinen Karteneinstellungen für die ganze Karte und *Eigenes Bedienpanel für diese Kamera* in jeder Kamera.

### Aus einer Mitteilung öffnen

Diese Angaben an den Dashboard-Link deiner Mitteilung hängen:

| Angabe | Bedeutung |
| ------ | --------- |
| `rac=live` | Kamera wählen und das Livebild starten |
| `rac=event` | Die Aufnahme zum Zeitpunkt der Mitteilung abspielen |
| `rac=talk` | Livebild starten und gleich das Gegensprechen einschalten, z. B. für einen Knopf **Annehmen** |
| `rac_cam` | Die Kamera: ihre Entität, `prefix` oder ihr Name |
| `rac_t` | Zeitpunkt als Unix-Zeitstempel (für `rac=event`; Standard: jetzt) |

Wird die Karte über einen solchen Link geöffnet, löst sie das Ereignis `reolink_app_card` mit `action` (`live`, `event` oder `talk`) und `camera` (dem Präfix) aus. Eine Automation kann darauf warten, z. B. damit eine Anruf-Mitteilung aufhört zu klingeln, sobald du angenommen hast (nur für Home-Assistant-Benutzer mit Administratorrechten).

Speichert die Kamera die Aufnahme noch, versucht es die Karte einige Minuten lang erneut. Beispiel für die Android-Companion-App, mit zwei Knöpfen:

```yaml
action: notify.mobile_app_mein_handy
data:
  title: Person beim Eingang
  message: "{{ now().strftime('%H:%M') }}"
  data:
    image: /api/camera_proxy/camera.kamera_eingang_schnappschusse_in_standardauflosung
    clickAction: "/dashboard-kameras/0?rac=live&rac_cam=camera.kamera_eingang_standardauflosung"
    actions:
      - action: URI
        title: Live
        uri: "/dashboard-kameras/0?rac=live&rac_cam=camera.kamera_eingang_standardauflosung"
      - action: URI
        title: Aufnahme
        uri: "/dashboard-kameras/0?rac=event&rac_cam=camera.kamera_eingang_standardauflosung&rac_t={{ as_timestamp(now()) | int }}"
```

Auf iPhones statt `clickAction` die Angabe `url` verwenden; die `actions` funktionieren gleich.

#### Vollständiges Beispiel: Alarm-Mitteilung mit Kamerabildern

Löst die Alarmanlage aus, schickt jede Kamera eine eigene Mitteilung mit aktuellem Bild und den Knöpfen **Live** und **Aufnahme**. Ein Tipp auf die Mitteilung selbst öffnet die Kamera live. Entity-IDs, die Mitteilungs-Aktion deines Handys und den Dashboard-Pfad (hier `/dashboard-kameras/kameras`) durch deine eigenen ersetzen; für ein zweites Handy die beiden Aktionen kopieren und die Mitteilungs-Aktion anpassen.

```yaml
alias: Alarm-Mitteilung mit Kamerabildern
description: Schickt pro Kamera eine Mitteilung mit Bild und Knöpfen für Livebild und Aufnahme.
triggers:
  - trigger: state
    entity_id: alarm_control_panel.alarmanlage
    to: triggered
actions:
  - action: notify.mobile_app_mein_handy
    data:
      title: "🚨 Alarm ausgelöst"
      message: "Eingang · {{ now().strftime('%H:%M') }}"
      data:
        image: /api/camera_proxy/camera.kamera_eingang_schnappschusse_in_standardauflosung
        clickAction: "/dashboard-kameras/kameras?rac=live&rac_cam=kamera_eingang"
        tag: alarm-eingang
        group: alarm
        channel: Alarm
        importance: max
        priority: high
        ttl: 0
        actions:
          - action: URI
            title: Live
            uri: "/dashboard-kameras/kameras?rac=live&rac_cam=kamera_eingang"
          - action: URI
            title: Aufnahme
            uri: "/dashboard-kameras/kameras?rac=event&rac_cam=kamera_eingang&rac_t={{ as_timestamp(now()) | int }}"
  - action: notify.mobile_app_mein_handy
    data:
      title: "🚨 Alarm ausgelöst"
      message: "Garten · {{ now().strftime('%H:%M') }}"
      data:
        image: /api/camera_proxy/camera.kamera_garten_schnappschusse_in_standardauflosung
        clickAction: "/dashboard-kameras/kameras?rac=live&rac_cam=kamera_garten"
        tag: alarm-garten
        group: alarm
        channel: Alarm
        importance: max
        priority: high
        ttl: 0
        actions:
          - action: URI
            title: Live
            uri: "/dashboard-kameras/kameras?rac=live&rac_cam=kamera_garten"
          - action: URI
            title: Aufnahme
            uri: "/dashboard-kameras/kameras?rac=event&rac_cam=kamera_garten&rac_t={{ as_timestamp(now()) | int }}"
mode: single
max_exceeded: silent
```

Hinweise:
- `rac_cam` nimmt den `prefix` der Kamera wie in der Kartenkonfiguration (hier `kamera_eingang` und `kamera_garten`), eine Kamera-Entität oder den Kameranamen.
- Ein eigener `tag` pro Kamera sorgt dafür, dass beide Mitteilungen bleiben, statt sich gegenseitig zu ersetzen; mit `channel: Alarm` und `importance: max` lässt sich Alarm-Mitteilungen unter Android ein eigener Ton geben.
- Die Schnappschuss-Entität (`..._schnappschusse_in_standardauflosung`) ist in der Reolink-Integration ab Werk deaktiviert; auf der Geräteseite aktivieren oder stattdessen die Stream-Entität nehmen.

### Kamera-Modus und Blueprints

Die Karte kann oben einen eigenen Modus zeigen, z. B. **Abwesend / Zuhause / Nacht / Aus**, und deine Automationen entscheiden, was in welchem Modus passiert. Zwei Blueprints machen das Einrichten einfach:

1. **Modus-Helfer anlegen:** *Einstellungen → Geräte & Dienste → Helfer → Helfer erstellen → Dropdown*, Name z. B. „Kamera-Modus“, Optionen `Abwesend`, `Zuhause`, `Nacht`, `Aus`.
2. **In der Karte anzeigen:** im Karten-Editor unter *Allgemeine Karteneinstellungen → Szenenmodus & SD-Karte → Modus-Auswahl oben*, oder `mode_entity: input_select.kamera_modus` in YAML. Für diese Namen wählt die Karte passende Symbole; eigene lassen sich mit `mode_icons` setzen.
3. **Blueprints importieren** und daraus je eine Automation erstellen:

| Blueprint | Was er macht | |
| --------- | ------------ | - |
| Kamera-Benachrichtigung nach Modus | Erkennt eine Kamera etwas (z. B. eine Person), kommt eine Mitteilung mit Bild und den Knöpfen **Live** und **Aufnahme**, aber nur in den gewählten Modi, z. B. Abwesend und Nacht. Eine Automation pro Kamera | [![Blueprint Kamera-Benachrichtigung importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fniondevelop%2Freolink-app-card%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Freolink_app_card%2Fcamera_notification_by_mode.yaml) |
| Kamera-Modus automatisch | **Abwesend**, wenn alle weg sind, **Zuhause** oder **Nacht** beim Heimkommen, und Zuhause ↔ Nacht zu den eingestellten Nachtzeiten | [![Blueprint Kamera-Modus importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fniondevelop%2Freolink-app-card%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Freolink_app_card%2Fcamera_mode_automatic.yaml) |
| Klingel-Anruf | Wenn es klingelt, kommt auf die Telefone eine Mitteilung wie ein Anruf, die sich wiederholt, bis jemand annimmt oder ablehnt. **Annehmen** öffnet die Karte mit eingeschaltetem Gegensprechen; sobald jemand annimmt, hört es auf allen Telefonen auf | [![Blueprint Klingel-Anruf importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fniondevelop%2Freolink-app-card%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Freolink_app_card%2Fdoorbell_call.yaml) |

Beide brauchen Home Assistant 2026.7 oder neuer. Die Blueprints sind auf Englisch voreingestellt (*Away / Home / Night*); bei einem deutschen Helfer im Blueprint die Namen `Abwesend`, `Zuhause` und `Nacht` eintragen und bei den Knöpfen z. B. „Aufnahme“ statt „Recording“. Der Modus **Aus** wird nie automatisch gesetzt; ihn wählst du in der Karte, wenn du keine Mitteilungen willst.

### Farbe anpassen

Die Akzentfarbe kommt aus der CSS-Variable `--reolink-accent` (Standard `#1e8bff`) und lässt sich im Theme setzen.

## Hinweise

- **Entitäten aktivieren:** Viele Reolink-Entitäten sind ab Werk deaktiviert, z. B. die Qualitätsstufen „Ausgewogen“ und „Hochauflösung“, die Bildeinstellungen und der SD-Sensor des Hubs. Unter *Einstellungen → Geräte & Dienste → Reolink → Gerät* lassen sie sich aktivieren; danach erscheinen sie in der Karte.
- **Akku:** Jede Minute Livebild kostet Akku. Wer sparen will, verkürzt `live_timeout` oder setzt `auto_live: false`.
- **Gegensprechen:** nutzt das Zwei-Wege-Audio von Home Assistant (ab 2026.11). Voraussetzungen:
  - Unter *Einstellungen → System → Labs → Zwei-Wege-Audio* aktivieren.
  - Die Kamera muss Gegensprechen können, und Home Assistant muss sie über RTSP streamen (Optionen der Reolink-Integration).
  - Home Assistant über **HTTPS** öffnen (z. B. von extern über Nabu Casa oder eine eigene Domain). Browser erlauben das Mikrofon nur über HTTPS. Über reines HTTP ist der Button ausgegraut, ausser die Companion-App kann das Mikrofon selbst senden.
  - Den Zugriff aufs Mikrofon erlauben, wenn Browser oder App fragen.

  Auf den Hörer tippen startet das Gespräch: Das Livebild startet bei Bedarf, der Ton der Kamera geht an und bleibt bis zum Auflegen an. Der Hörer wird dabei zum **blauen Sprechknopf**: gedrückt halten zum Sprechen (oder Leertaste); solange du sprichst, ist der Ton der Kamera stumm, so gibt es keine Rückkopplung. Loslassen zum Zuhören. Aufgelegt wird mit dem **roten Knopf rechts daneben**. Mit `talk_mode: open` ist das Mikrofon stattdessen das ganze Gespräch offen wie beim Telefonieren, und der Hörer legt mit einem Tipp auf. **Das Handy beim Gegensprechen nicht ans Ohr halten**, eine Rückkopplung kann sehr laut werden. Bei manchen Kameras meldet Home Assistant Zwei-Wege-Audio, der Ton kommt aber nicht an der Kamera an, z. B. bei Akku-Kameras am Home Hub, deren RTSP-Strom keinen Rückkanal hat (siehe [home-assistant/core#190564](https://github.com/home-assistant/core/issues/190564)). Dann hilft `talk_app: true`: Der Hörer öffnet die Reolink-App. Hat die gewählte Qualität kein Zwei-Wege-Audio, ein anderer Stream der Kamera aber schon (oft nur *Flüssig*), wechselt die Karte für das Gespräch dorthin und beim Auflegen zurück. Fehlt eine Voraussetzung, ist der Button ausgegraut, und ein Tipp darauf zeigt den Grund. **Gegensprechen prüfen** am Ende der Kamera-Einstellungen zeigt alles auf einmal: HTTPS, Mikrofon-Berechtigung und für jeden Stream, ob er Zwei-Wege-Audio und WebRTC kann. Mit `talk_url` öffnet der Button stattdessen diesen Link, wenn Gegensprechen nicht verfügbar ist, z. B. `app://com.mcu.reolink` für die Reolink-App in der Android-Companion-App.
- **Wiedergabe:** nutzt die Medienquelle der Reolink-Integration. Sie startet mit der niedrigen Auflösung, weil das schneller geht und Akku spart; im Bereich Wiedergabe lässt sich auf **Hoch** umschalten. Die Wahl wird im Browser gespeichert und bleibt nach dem Neuladen der Karte oder einem Neustart von Home Assistant erhalten. Der Umschalter erscheint nur, wenn die Kamera beide Auflösungen anbietet.

## Bekannte Einschränkungen

Was wie getestet ist:

- **Mit echter Hardware nur bei einer Installation getestet:** Reolink Home Hub mit zwei Argus-Akkukameras, Android-Companion-App, Home Assistant 2026.11. Andere Modelle, ein NVR oder mehrere Hubs sind nicht getestet.
- **Nur in einem nachgebauten Home Assistant getestet, nicht mit echten Geräten:** das zweite Objektiv von TrackMix und Duo, der Blueprint Klingel-Anruf, Aufnahmen, die Home Assistant als HLS-Stream liefert, die Klingel-Ansicht in der Karte, Schwenken & Neigen (PTZ), französische oder umbenannte Entity-IDs, die iPhone-App und das Senden des Mikrofons durch die Companion-App über reines HTTP.
- **Akku-Kameras ohne Hub:** Die Reolink-Integration gibt manchen (z. B. einer Akku-Video-Doorbell) nur Schnappschuss-Entitäten und keinen Video-Stream. Die Karte zeigt das Livebild dann als Bildfolge, ohne Ton und Gegensprechen. Aufnahmen bietet Home Assistant für sie nicht an, darum ist der Reiter „Wiedergabe“ ausgeblendet.
- **TrackMix / Duo ohne Hub:** Zeigt eine Kamera mit zwei Objektiven, die mit einer älteren Version eingerichtet wurde, kein Bild, die Karte aktualisieren; `entity: camera.<…>_objektiv_0` bzw. `…_lens_0` in YAML funktioniert in jeder Version.
- **Kameras aus einem anderen Home Assistant:** Die Aufnahmen kommen aus der Medienquelle der Reolink-Integration, und die gibt es nur auf dem Home Assistant, auf dem die Kamera eingebunden ist. Eine Kamera, die nur von einer anderen Instanz übernommen wird (z. B. mit *Remote Home-Assistant* oder go2rtc), zeigt das Livebild, die Steuerung nur, wenn deren Entitäten mit übernommen werden (mit `entities:` zuordnen), aber keine Aufnahmen. Dann die Karte auf der anderen Instanz nutzen oder die Kamera direkt in diesem Home Assistant einbinden (die Reolink-Integration erreicht Kameras an anderen Orten auch über ein VPN wie Tailscale).
- **Aufnahmen in hoher Auflösung** sind meist H.265, das Chrome und Firefox oft nicht abspielen; die niedrige Auflösung (H.264) läuft überall.
- **Gegensprechen** ist eine Labs-Funktion (Vorschau) von Home Assistant. Bei manchen Reolink-Modellen gibt es bekannte Probleme damit (kein Ton bei der Kamera oder ein Echo). Im Browser braucht es HTTPS.
- **Ton im Livebild:** Beim Einschalten verbindet sich der Stream kurz neu. Hat der WebRTC-Stream der Kamera keine Tonspur, gibt es keinen Ton.
- **Blueprints:** Vorlagen und Bedingungen sind an einem echten Home Assistant geprüft, als vollständige Automation sind sie aber noch nicht gelaufen.
- **Links und Knöpfe in Mitteilungen** sind mit der Android-Companion-App getestet, iPhones nicht.
- **Home-Assistant-Updates:** Die Karte baut auf Teilen des Home-Assistant-Frontends auf (dem Kamera-Player). Ein Update von Home Assistant kann Livebild, Ton oder Gegensprechen stören, bis die Karte angepasst ist.
- **Akku:** Livebild, Ton und Gegensprechen wecken Akkukameras und kosten Akku.

Ein Problem gefunden? [Eröffne gern ein Issue](https://github.com/niondevelop/reolink-app-card/issues) mit Kameramodell, Home-Assistant-Version und was passiert ist.

## Entwicklung

Der Quellcode liegt in `src/` und wird mit esbuild nach `dist/` gebündelt; dazu gibt es Unit- und Browsertests. Siehe [CONTRIBUTING.md](CONTRIBUTING.md) (Englisch).

**Beim Testen helfen:** Zu jedem Pull Request gibt es eine fertige Testdatei, die sich im eigenen Home Assistant neben der stabilen Version ausprobieren lässt; zurück geht es mit einem Tipp. Siehe [TESTING.de.md](TESTING.de.md).

## Unterstützen

Wenn dir die Karte gefällt, kannst du mir einen Kaffee spendieren. Danke!

<a href="https://buymeacoffee.com/nion_zh"><img src="https://img.buymeacoffee.com/button-api/?text=Buy%20me%20a%20coffee&emoji=%E2%98%95&slug=nion_zh&button_colour=FFDD00&font_colour=000000&font_family=Inter&outline_colour=000000&coffee_colour=ffffff" height="40" alt="Buy me a coffee"></a>

## Lizenz

MIT

