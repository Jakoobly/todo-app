# Ergebnisse der Proben

## Push (S1-06)

So testest du:

1. `npm run push:keys` ausführen und beide Zeilen in `.env` eintragen. Dazu `PUSH_PROBE=true` und `VAPID_SUBJECT` setzen.
2. App starten und die Testadresse aus [betrieb.md](betrieb.md) einschalten.
3. Am Handy die App installieren, anmelden und darin `/intern/push` öffnen. Auf dem iPhone geht Push nur in der installierten App.
4. „In einer Minute senden“ antippen, die App schließen und das Gerät sperren.
5. Nachricht antippen. Die App sollte sich öffnen und das melden. Auf Android auch die beiden Knöpfe prüfen.
6. Danach `PUSH_PROBE=false` setzen und die Testadresse ausschalten.

| Gerät   | System  | Browser | Kommt bei geschlossener App an | Tippen öffnet App | Knöpfe sichtbar | Datum |
| ------- | ------- | ------- | ------------------------------ | ----------------- | --------------- | ----- |
| iPhone  | _offen_ | Safari  |                                |                   | nein erwartet   |       |
| Android | _offen_ | _offen_ |                                |                   |                 |       |

## Google Kalender (S1-07)

Einmalig in der [Google Cloud Console](https://console.cloud.google.com/), die Menünamen können leicht abweichen:

1. Neues Projekt anlegen, zum Beispiel `todo-app`.
2. Unter „APIs und Dienste“ die **Google Calendar API** aktivieren.
3. Unter „Google Auth Platform“ die App einrichten, Zielgruppe **Extern**.
4. Unter „Datenzugriff“ nur die Berechtigung `https://www.googleapis.com/auth/calendar.app.created` hinzufügen. Damit sieht die App nur Kalender, die sie selbst angelegt hat.
5. Unter „Zielgruppe“ auf **In Produktion** stellen. Lässt sich das ohne Domain nicht einschalten, unten notieren und dich als Testnutzer eintragen. Die Verbindung läuft dann nach sieben Tagen ab.
6. Unter „Clients“ einen OAuth-Client vom Typ **Desktop-App** anlegen. Client-ID und Schlüssel in `.env` eintragen, nie in Git oder in einen Chat.

Dann `npm run probe:google` ausführen und die angezeigte Adresse öffnen. Der Hinweis „nicht überprüfte App“ ist erwartet. Das Skript legt einen Testkalender an, prüft alles und löscht ihn wieder.

Nach acht Tagen denselben Befehl noch einmal ausführen. Danach `data/google-probe.json` löschen und den Zugriff im [Google-Konto](https://myaccount.google.com/connections) entfernen.

| Frage                                   | Ergebnis | Datum |
| --------------------------------------- | -------- | ----- |
| Skript läuft vollständig durch          | _offen_  |       |
| „In Produktion“ ohne Domain möglich     | _offen_  |       |
| Verbindung funktioniert nach acht Tagen | _offen_  |       |
