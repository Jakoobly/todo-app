# Datenbank und Zeitregel

- **Was:** SQLite über `better-sqlite3` mit Drizzle, WAL, Fremdschlüssel an, Migrationen beim Start in einer Transaktion.
- **Zeit:** Zeitpunkte in UTC. Fälligkeit als Datum, optionale Uhrzeit und IANA-Zeitzone.
- **Warum:** Eine Datei genügt für bis zu 20 Personen. Ein gespeicherter UTC-Zeitpunkt würde "18 Uhr" bei der Zeitumstellung verschieben.
- **Hinweis:** Während der Migration sind Fremdschlüssel aus, weil SQLite Tabellen beim Ändern neu baut. Danach prüft der Start alle Verweise.
