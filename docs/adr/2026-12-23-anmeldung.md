# Anmeldung

- **Was:** Better Auth mit E-Mail und Passwort (mindestens 15 Zeichen, Argon2id aus Node). Nach außen sind nur die benötigten Endpunkte offen, alles andere unter `/api` verlangt eine Sitzung.
- **Verwalter:** genau ein Konto, per Befehl auf dem Server angelegt. Der zweite Faktor ist dafür Pflicht (Vorgabe der `AGENTS.md`), für andere freiwillig.
- **Grenzen:** 10 Fehlversuche je E-Mail in 15 Minuten, zusätzlich die Begrenzung von Better Auth je Absender.
- **Schlüssel:** Der Server legt `auth-secret` neben der Datenbank an. Ohne diese Datei lässt sich der zweite Faktor nach einer Wiederherstellung nicht mehr prüfen.
- **Offen:** kein Abgleich mit bekannten Passwort-Leaks, weil das einen neuen externen Dienst braucht.
