# Changelog

## 2.1.1

- Correct the active-minute count by reading the boolean reception-status field. Mixed recordings containing missing per-aircraft rates can now be exported to history.json without the previous TypeError.
- Preserve the existing station configuration when upgrading with the installed configuration path.
- Update the displayed version and document upgrades, privacy, and regression tests.

## 2.1

- Offline regional maps with airports, interactive aircraft selection and altitude-coloured tracks.
- Independently recorded position history, with 15-minute to 24-hour views and CSV export.
- Local airline prefix lookup, with source and data licence notices.

## 2.0

- Dashboard, SQLite history, reception sectors, station comparison, diagnostics and automatic startup via systemd.
