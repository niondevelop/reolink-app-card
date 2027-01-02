# Pull Requests in Home Assistant testen

Damit lässt sich ein Pull Request mit echten Kameras ausprobieren, bevor er gemergt oder als Version veröffentlicht wird. Die Installation aus HACS bzw. dem Marketplace bleibt dabei unverändert. [English](TESTING.md)

## So funktioniert es

- Bei jedem Pull Request baut GitHub die Karte, führt alle Tests aus und legt danach die fertige Datei bereit. Bei jedem neuen Commit passiert das erneut.
- **Nur mit dem Label `test-file`:** Die Testdatei und der Kommentar kommen nur, wenn der Pull Request das Label `test-file` hat (setzt der Betreuer). Wird es später gesetzt, entsteht die Datei dann.
- Im Pull Request erscheint ein Kommentar **🧪 Test file for PR #…** (auf Englisch) mit einem Befehl zum Kopieren. Der Kommentar wird bei jedem Commit aktualisiert. Dieselben Angaben stehen auch in GitHub unter **Actions** → Lauf **Validate** → **Summary**. Bei Pull Requests aus einem Fork gibt es keinen Kommentar, nur diese Summary.
- Die Testdatei liegt immer an derselben Stelle: `/config/www/reolink-test/reolink-app-card.js` (im Browser `/local/reolink-test/reolink-app-card.js`).
- **Keine zweite Ressource.** Stabile Version und Testversion heissen beide `reolink-app-card` und dürfen nicht gleichzeitig geladen werden. Darum bleibt die Ressource aus HACS die einzige. Ist in einem Browser die Testversion eingeschaltet, lädt die stabile Karte stattdessen die Testdatei und registriert sich selbst nicht.
- **Pro Gerät:** Die Umschaltung gilt nur für den Browser bzw. die App, in der sie eingeschaltet wurde. Alle anderen Geräte im Haushalt laufen weiter mit der stabilen Version.
- **Immer sichtbar:** Solange die Testversion läuft, zeigt die Karte oben einen lila Balken **Testversion …**. Fehlt die Testdatei, ist der Balken rot und die stabile Version läuft.
- **Cache:** Die Testdatei wird bei jedem Laden mit neuem Zeitstempel geholt (`?v=…`). Nach dem Austauschen genügt deshalb ein normales Neuladen des Dashboards.

## Nur vertrauenswürdige Testdateien

Die Testdatei läuft im Browser mit der eigenen Anmeldung bei Home Assistant. Mit einem Administrator-Konto kann sie alles, was dieses Konto darf: Geräte schalten, Einstellungen ändern, Zugangsschlüssel anlegen und Daten nach aussen schicken. Die SHA-256-Prüfung zeigt nur, dass die Datei zum Pull Request gehört, nicht dass sie harmlos ist.

- Nur Pull Requests testen, deren Änderungen man vertraut, und nach neuen Commits erneut hinsehen: Jeder neue Commit baut eine neue Testdatei.
- Den Befehl nur aus dem Kommentar von **github-actions[bot]** kopieren (oder aus **Actions → Validate → Summary**). Jeder kann einen gleich aussehenden Kommentar mit einem anderen Befehl schreiben.
- Nach dem Test die Testversion wieder ausschalten ([Zurück zur stabilen Version](#zurück-zur-stabilen-version)) und die Testdatei löschen (`rm -r /config/www/reolink-test`).

## Einmalig einrichten

Voraussetzung ist die Karte ab Version 0.2.0 aus HACS bzw. dem Marketplace. Sonst nichts zu installieren: Es reichen die App **Terminal & SSH** (oder **Studio Code Server** / **File editor**) und ein Administrator-Konto.

Der Ordner `/config/www` existiert bereits (dort liegen auch die HACS-Dateien unter `community/`), ein Neustart von Home Assistant ist also nicht nötig.

## Einen Pull Request testen

1. **Datei holen:** Im Pull Request den Befehl aus dem Kommentar **🧪 Test file** kopieren, in Home Assistant **Terminal** öffnen, einfügen und ausführen. Am Ende muss `reolink-app-card.js: OK` stehen; damit ist die Datei geprüft und identisch mit der im Pull Request.
2. **Testversion einschalten** (nur beim ersten Mal pro Gerät, danach bleibt sie eingeschaltet):
   - **Browser:** Das Dashboard mit der Karte öffnen und an die Adresse `?rac_channel=test` anhängen, z. B. `https://…/dashboard-kameras/0?rac_channel=test`. Die Seite lädt neu.
   - **Companion-App:** Im Dashboard vorübergehend eine Schaltfläche mit der Aktion **Navigieren** zu `/dashboard-kameras/0?rac_channel=test` anlegen (Pfad des eigenen Dashboards) und antippen.
3. **Prüfen:** Oben in der Karte steht der lila Balken **Testversion**. Jetzt mit den echten Kameras testen.
4. **Neuer Commit im PR:** Schritt 1 wiederholen und das Dashboard neu laden (Browser: F5, App: nach unten ziehen). Schritt 2 entfällt.

## Zurück zur stabilen Version

- In der Karte auf den lila Balken **Testversion** tippen und **Zurück** wählen. Die Seite lädt neu; fertig.
- Startet die Testversion gar nicht: im Browser `?rac_channel=stable` an die Adresse anhängen. Das wirkt schon beim Laden der stabilen Datei.

Die Testdatei darf liegen bleiben; sie wird nur geladen, solange die Testversion eingeschaltet ist. Wer aufräumen möchte: `rm -r /config/www/reolink-test`.

## Rückmeldung

Bitte im Pull Request kommentieren: Kameramodell(e), ob direkt oder über Hub/NVR eingebunden, Browser bzw. App und was funktioniert hat und was nicht. Spielt eine Aufnahme nicht, prüfen, ob derselbe Clip in Home Assistant unter **Medien → Reolink** läuft, und im Protokoll von Home Assistant nach Fehlern mit `reolink` suchen.

## Danach

1. Funktioniert alles: Pull Request mergen.
2. Erst dann bei Bedarf eine neue Version veröffentlichen (Tag `vX.Y.Z`). Die veröffentlichte Datei ist dieselbe wie die getestete, wenn nach dem Test nichts mehr geändert wurde (SHA-256 im Kommentar vergleichen).

## Hinweise

- Die Testdatei ist die normale gebaute Datei `dist/reolink-app-card.js` aus dem Pull Request. GitHub prüft, dass sie aus `src/` gebaut ist, und stellt sie erst bereit, wenn Unit- und Browser-Tests grün sind.
- Die Version im Balken ist die Versionsnummer im Code (z. B. 0.2.0). Welcher Commit getestet wird, zeigt der Kommentar im Pull Request.
- Es wird nichts automatisch veröffentlicht oder gemergt.
