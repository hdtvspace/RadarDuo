# RadarDuo – Stationskonsole

Eigenständige, browserbasierte Web-App zur manuellen Verwaltung und Dokumentation von ADS-B- und AIS-Empfangsstationen. Sie ergänzt RadarDuo, benötigt aber weder dessen Backend noch einen Raspberry Pi als Webserver.

## Start

Keine Abhängigkeiten, kein Build-Schritt und keine Zugangsdaten erforderlich.

```bash
cd web-app
python3 -m http.server 8080 --bind 127.0.0.1
```

Danach im Browser `http://localhost:8080` öffnen. Alternativ kann das Verzeichnis von einem beliebigen statischen Webserver bereitgestellt werden.

## Funktionen

- Drei neutrale, frei benennbare Profile (zweimal ADS-B, einmal AIS).
- Hardware, Antennen, SDR, Decoder, Gain, Ports und Zeitdienst dokumentieren.
- Dienste wie readsb, AIS-catcher, Wingbits, MLAT und chrony manuell prüfen.
- Messwerte erfassen, Stationen vergleichen und zeitliche Trends betrachten.
- Konfigurierbare Prüfgrenzen, aus denen Warnungen und Wartungsaufgaben entstehen.
- Vorher-/Nachher-Vergleich rund um Neustarts und protokollierte Änderungen.
- Wartungschecklisten, Markdown-Dokumentation und JSON-Datensicherung.

## Einrichtung

1. Station auswählen und unter **Hardware & Antenne** einen Alias vergeben und die vorhandene Hardware erfassen.
2. Unter **Decoder / Gain / Ports** und **Zeit & Chrony** die tatsächliche Konfiguration eintragen.
3. Dienste prüfen und anschließend eigene Messwerte erfassen.
4. Bei Bedarf die Orientierungswerte unter **Einstellungen / Backup** anpassen.

## Datenschutz und Grenzen

Die öffentliche Ausgabe enthält keine echten Stationsnamen, Adressen, internen IP-Adressen, Zugangsdaten, konkreten Hardwareinventare oder Messhistorien. Es werden ausschließlich allgemeine Dienste, Beispielprofile und editierbare Orientierungswerte mitgeliefert.

Eingegebene Daten verbleiben im Local Storage des verwendeten Browsers; es gibt keine automatische Synchronisierung, Telemetrie oder Serverdatenbank. Die Anwendung verbindet sich nicht mit Empfängern und verändert keine laufenden Dienste. Die Prüfgrenzen sind anpassbare Arbeitshilfen und keine Herstellervorgaben. Backups enthalten die eigenen Eingaben und sollten vor Verlust geschützt, vor Weitergabe geprüft und nicht ins öffentliche Repository hochgeladen werden.

Die Markdown-Ausgabe maskiert erkennbare IP-Adressen und Zugangsdaten nach einfachen Mustern. Dies ersetzt keine manuelle Prüfung auf sensible Angaben. Keine Passwörter, Tokens, private Adressen oder vollständigen Systemlogs eingeben.

## Lizenz

Der Programmcode steht unter der MIT-Lizenz des übergeordneten RadarDuo-Repositorys. Bestehende Datenlizenzen des Hauptprojekts bleiben unverändert.
