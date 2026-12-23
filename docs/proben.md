# Ergebnisse der Proben

## Push (S1-06)

So testest du:

1. `npm run push:keys` ausführen und beide Zeilen in `.env` eintragen. Dazu `PUSH_PROBE=true` und `VAPID_SUBJECT` setzen.
2. App starten und die Testadresse aus [betrieb.md](betrieb.md) einschalten.
3. Am Handy die App installieren und darin `/intern/push` öffnen. Auf dem iPhone geht Push nur in der installierten App.
4. „In einer Minute senden“ antippen, die App schließen und das Gerät sperren.
5. Nachricht antippen. Die App sollte sich öffnen und das melden. Auf Android auch die beiden Knöpfe prüfen.
6. Danach `PUSH_PROBE=false` setzen und die Testadresse ausschalten.

| Gerät   | System  | Browser | Kommt bei geschlossener App an | Tippen öffnet App | Knöpfe sichtbar | Datum |
| ------- | ------- | ------- | ------------------------------ | ----------------- | --------------- | ----- |
| iPhone  | _offen_ | Safari  |                                |                   | nein erwartet   |       |
| Android | _offen_ | _offen_ |                                |                   |                 |       |

## Google Kalender (S1-07)

_offen_
