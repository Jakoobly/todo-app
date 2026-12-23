# Sicherung

- **Was:** Tägliche Sicherung über die Funktion von SQLite, als `tar.gz` im Format age, mit dem Paket `age-encryption` (BSD-3-Clause).
- **Warum age:** Auf dem Gerät liegt nur der öffentliche Schlüssel. Wer das Gerät oder den Ordner stiehlt, kann alte Sicherungen nicht lesen. Das Format ist offen und geht auch ohne die App auf.
- **Zeitpunkt:** Der Server prüft stündlich, ob es für heute (UTC) eine Sicherung gibt. So holt er verpasste nach.
- **Während der Sicherung** liegt kurz eine unverschlüsselte Kopie neben der Datenbank. Sie wird danach gelöscht.
- **Offen:** Anhänge gibt es noch nicht, sie müssen später in `writeBackup` dazu. Zweiter Speicherort folgt in S3-01.
