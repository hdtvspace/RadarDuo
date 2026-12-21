# RadarDuo 2.1.1

Zwei ADS-B-Empfänger mit eigenständigem Radar, Diagnose und gemeinsamer Minutenübersicht. Das HTML enthält sämtliche Styles und Skripte. Es nutzt keine Kartendienste. Ein Python-Dienst erfasst die Historie lokal auf jedem Pi.

## Einrichtung je Pi

Vorausgesetzt werden Raspberry Pi OS mit systemd, Benutzer pi, Python 3.9 oder neuer mit SQLite und Zeitzonendaten, readsb unter /run/readsb und ein bestehender Webserver für /var/www/html mit erlaubten Symlinks. Der Webserver muss bereits auf das vertrauenswürdige Netz begrenzt sein. Keine eingebaute Anmeldung. Die HTML-Seite enthält Koordinaten und die Adresse des zweiten Pi. Keine Portfreigaben ins Internet einrichten.

Kopiere example.json nach config.json. Trage Namen, Host, Region, Pi-Modell, Breitengrad, Längengrad, IANA-Zeitzone, Name und HTTP-Basisadresse der Gegenstation ein. Beide Geräte müssen sich per HTTP erreichen können. Ohne Gegenstation bleibt die lokale Ansicht nutzbar.

    python3 build.py config.json preview.html
    sudo bash install.sh config.json

Öffne /radar2/index.html auf dem Webserver. Ein Doppelklick auf preview.html bietet Demo und JSON-Import. Für den Livebetrieb ist HTTP erforderlich. Der Dienst liest die CLI wingbits status oder übernimmt einen frischen Status von Version 1.2. Ohne CLI, Rechte auf das Journal oder vorhandene Programme wie ss und vcgencmd können einzelne Felder leer bleiben.

## Betrieb

    systemctl status radar2 --no-pager
    journalctl -u radar2 -n 25 --no-pager
    sudo systemctl disable --now radar2 radar2-tracks

Die letzte Zeile beendet die Aufzeichnung. Bestehende Dateien bleiben erhalten. Die Datenbank liegt unter /var/lib/radar2/history.sqlite außerhalb des Webverzeichnisses. Die Seite bleibt bis zur Entfernung des Webverzeichnisses erreichbar. Ein erneuter Installationslauf aktualisiert die Software. Vor einem Standortwechsel die Datenbank bei gestopptem Dienst separat sichern und verschieben.

## Interpretation

* Live folgt der Flugzeugdatei und zeigt die letzten 60 Sekunden. Im Verlauf entspricht jede Zeile einem Minutenabruf. Erfassung beginnt ab Installation. SQLite hält sieben Tage Messwerte und 24 Stunden Positionsstichproben vor. CSV verwendet Semikolon und Unixzeit. Datenlücken sind keine Nullwerte.
* Lokale Rate ist die Summe der lokalen accepted-Werte geteilt durch die Fensterdauer. Die Rate je Ziel teilt durch die Zahl aktueller Ziele mit Position. Das ist eine Näherung. Signal minus Noise ist eine Differenz der readsb-Mittelwerte. Starke Meldungen sind kein Beweis für Clipping.
* Die Reichweite erfasst Momentaufnahmen mit Position. Minima sind gemeldete Höhen in Metern, keine Höhe über Gelände. Beim Sektorvergleich können Netzwerkdaten enthalten sein. Bekannte MLAT-, ADS-R- und TIS-B-Quellen werden dort herausgefiltert. Rufzeichenpräfixe sind keine verifizierten Airlines. Folgen zählen aufeinanderfolgende Minuten mit derselben Kennung. Tagesrekorde gelten seit lokaler Mitternacht innerhalb der verfügbaren 24 Stunden.
* Stationen vergleicht Minutenwerte. Der jeweils andere Pi liefert nur summary.json. Die Historie zeigt den letzten erfolgreichen Abrufzeitpunkt. Journalauswertungen können durch Logrotation oder Leserechte unvollständig sein. Ein lokaler Wingbits-Status belegt keine Gutschrift.

## 2.1 · Karte und Flugspuren

Die zwei regionalen Offline-Karten decken Norddeutschland und Umgebung sowie die Kanaren und Teile Nordwestafrikas ab. Die Auswahl erfolgt anhand der Breite (über 40° Nord bzw. südlich davon). Außerhalb dieser Ausschnitte ist keine Basiskarte enthalten. Die lokale Projektion mit konstanter Längenskalierung ist bei großen Distanzen angenähert. Keine Navigationskarte. Lizenzen siehe DATEN.md.

Karte & Spuren öffnen, mit dem Mausrad oder +/− zoomen und per Ziehen verschieben. Ein Klick zeigt einen Flug oder einen Flughafen. Für die Analyse von Anflugrouten 8 h wählen, Spuren laden und in den Bereich des gewünschten Flughafens zoomen. Mit einem Klick auf freie Fläche die Auswahl aufheben. Das Suchfeld filtert auch Airline-Namen. Eine einzelne Kennung kann mehrere aufeinanderfolgende Flüge enthalten. Die angezeigte Airline bezieht sich auf das letzte verfügbare Rufzeichen. Farben folgen der gemeldeten Höhe. Punkte sind letzte Positionen, Flugzeugsymbole stehen für aktuelle Ziele.

radar2-tracks liest die aktuelle aircraft.json etwa einmal pro Sekunde, unabhängig vom Browser. Es speichert veränderte Positionszeitstempel in Fünfminutendateien und veröffentlicht den laufenden Block etwa minütlich. Zwischenstände können bei einem Stromausfall verloren gehen. Aufbewahrung ca. 24 h ab Installation. Die bestehende Statistik von 2.0 wird nicht gelöscht. Die Karte verbindet keine Lücken über 30 s und keine groben Positionssprünge. Es werden nur beobachtete Positionen dargestellt. Eine lückenlose Strecke außerhalb des eigenen Empfangsbereichs ist nicht möglich.

Im Browser werden beim ersten Öffnen die letzten 15 Minuten geladen. Für längere Zeiträume „Spuren laden“ drücken. Ab einer Stunde lädt die Übersicht reduzierte Spuren (ca. 15 s). Für die volle Auflösung einen Flug auswählen und erneut „Spuren laden“ drücken. „Spur ↓“ exportiert die geladenen Positionen der Auswahl als CSV. Die Demo verwendet synthetische Flüge und Beispiele.

Das Archiv liegt im Webverzeichnis radar2/tracks und ist bei laufendem Webserver auch nach dem Stoppen des Dienstes abrufbar. Zugriff auf das private Netz begrenzen. Speicherbedarf und Schreiblast steigen mit der Zahl der Flugzeuge. Bei durchschnittlich 50 Positionen pro Sekunde entstehen grob 180 MB pro Tag zuzüglich temporärer Dateien und Übersichten. Freien Platz und Zustand des Speichermediums prüfen.

    systemctl status radar2 radar2-tracks --no-pager
    journalctl -u radar2-tracks -n 25 --no-pager
    du -sh /var/www/html/radar2/tracks

## Update auf 2.1.1

Bei vorhandener Installation kann die bestehende Konfiguration direkt weiterverwendet werden. Anstatt private Einstellungen in das Repository zu kopieren, aus dem ausgecheckten Quellcode installieren:

    sudo bash install.sh /opt/radar2/config.json

Das Installationsskript sichert vorhandene Programmdateien unter /var/backups/radar2-* und startet nur die RadarDuo-Dienste neu. SQLite-Historie und Flugarchiv bleiben bestehen. readsb und Wingbits werden nicht umkonfiguriert.

Version 2.1.1 korrigiert die Zählung aktiver Empfangsminuten. In 2.1 wurde versehentlich das letzte Element einer Messreihe summiert (Nachrichtenrate je positioniertem Flugzeug). Fehlende Werte konnten dabei einen TypeError verursachen und die Veröffentlichung von history.json verhindern. Der korrigierte Dienst summiert ausschließlich den gespeicherten booleschen Empfangsstatus. Bereits vorhandene Messreihen bleiben verwendbar.

Vor dem Veröffentlichen eigener Änderungen darauf achten, keine private config.json, lokal erzeugte HTML-Dateien, Messdaten, Logs, Kennungen oder Zugangsdaten zu committen. Die mitgelieferten Kartenausschnitte und Betreiber-Daten enthalten öffentlich zugängliche geografische bzw. Luftfahrtdaten. Die Beispielkonfiguration enthält keine reale Benutzerstation.

## Tests

    python3 -m unittest discover -s tests -v
    python3 build.py example.json preview.html

Die Regressionstests verwenden ausschließlich temporäre Testdaten. Ein Dauerlauftest auf der Zielhardware bleibt erforderlich.

## Lizenzen

Der eigene RadarDuo-Programmcode und die zugehörige eigene Dokumentation stehen unter der [MIT-Lizenz](LICENSE).

Copyright (c) 2026 hdtvspace.

Die eingebundenen Daten Dritter sind von der MIT-Lizenz ausgenommen und behalten ihre jeweiligen Nutzungsbedingungen.

| Daten | Lizenz |
| --- | --- |
| Natural Earth und OurAirports (`north.json`, `south.json`) | Public Domain |
| OpenFlights (`airlines.json`) | ODbL 1.0, für die einzelnen Inhalte DbCL 1.0 |

Dies gilt auch für die entsprechenden Datensätze, wenn sie in erzeugte HTML-Dateien eingebettet werden. Quellen und nähere Lizenzinformationen stehen in [DATEN.md](DATEN.md).
