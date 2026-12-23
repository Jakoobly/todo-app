# Verarbeitungen

Die Rechtsgrundlagen sind Vorschläge. Jakob muss sie bestätigen.

| Daten                                   | Zweck                | Rechtsgrundlage (Vorschlag) | Empfänger | Speicherort                        | Löschfrist                                      |
| --------------------------------------- | -------------------- | --------------------------- | --------- | ---------------------------------- | ----------------------------------------------- |
| Name, E-Mail                            | Konto und Anmeldung  | Art. 6 Abs. 1 lit. b DSGVO  | keine     | SQLite-Datei auf dem eigenen Gerät | mit dem Konto, Regel folgt in S1-09             |
| Listen, Aufgaben, Termine samt Zeitzone | Kernfunktion der App | Art. 6 Abs. 1 lit. b DSGVO  | keine     | SQLite-Datei auf dem eigenen Gerät | mit Liste oder Konto, Papierkorb folgt in S1-12 |

## Speicher auf dem Endgerät (§ 25 TDDDG)

| Eintrag                               | Zweck                                                                      | Einwilligung                                                                 |
| ------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `localStorage: theme`                 | gewählte Darstellung hell oder dunkel, wird nur nach einer Auswahl gesetzt | voraussichtlich nicht nötig, weil die Person die Funktion ausdrücklich nutzt |
| Service Worker und Cache `offline-v1` | Seite „Keine Verbindung“, enthält keine persönlichen Daten                 | voraussichtlich nicht nötig, Teil des gewünschten Dienstes                   |
