# Verarbeitungen

Die Rechtsgrundlagen sind Vorschläge. Jakob muss sie bestätigen.

| Daten                                                                                                      | Zweck                           | Rechtsgrundlage (Vorschlag)                     | Empfänger                                          | Speicherort                            | Löschfrist                                                             |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------- | ----------------------------------------------- | -------------------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------- |
| Name, E-Mail                                                                                               | Konto und Anmeldung             | Art. 6 Abs. 1 lit. b DSGVO                      | keine                                              | SQLite-Datei auf dem eigenen Gerät     | mit dem Konto, Regel folgt in S1-09                                    |
| Passwort als Argon2id-Hash, Sitzungen, zweiter Faktor (verschlüsselt)                                      | Anmeldung und Schutz des Kontos | Art. 6 Abs. 1 lit. b und f DSGVO                | keine                                              | SQLite-Datei auf dem eigenen Gerät     | Sitzungen laufen nach 30 Tagen ohne Nutzung ab, der Rest mit dem Konto |
| Sicherheitsprotokoll: Zeitpunkt, Ereignis, interne Kennung der Person. Keine E-Mail, IP-Adresse oder Codes | Angriffe und Fehler erkennen    | Art. 6 Abs. 1 lit. f DSGVO                      | keine                                              | Docker-Protokoll auf dem eigenen Gerät | wird ab 3 × 10 MB überschrieben                                        |
| Push-Adresse des Geräts (nur Test S1-06)                                                                   | Testnachricht senden            | Art. 6 Abs. 1 lit. a DSGVO, Zustimmung am Gerät | Push-Dienst des Browsers, siehe `dienstleister.md` | wird nicht gespeichert                 | entfällt                                                               |
| Listen, Aufgaben, Termine samt Zeitzone                                                                    | Kernfunktion der App            | Art. 6 Abs. 1 lit. b DSGVO                      | keine                                              | SQLite-Datei auf dem eigenen Gerät     | mit Liste oder Konto, Papierkorb folgt in S1-12                        |

## Speicher auf dem Endgerät (§ 25 TDDDG)

| Eintrag                               | Zweck                                                                      | Einwilligung                                                                 |
| ------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `localStorage: theme`                 | gewählte Darstellung hell oder dunkel, wird nur nach einer Auswahl gesetzt | voraussichtlich nicht nötig, weil die Person die Funktion ausdrücklich nutzt |
| Service Worker und Cache `offline-v1` | Seite „Keine Verbindung“, enthält keine persönlichen Daten                 | voraussichtlich nicht nötig, Teil des gewünschten Dienstes                   |
| Sitzungs-Cookies von Better Auth      | angemeldet bleiben, zweiter Faktor                                         | nicht nötig, für den Dienst erforderlich                                     |
