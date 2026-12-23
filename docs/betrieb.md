# Betrieb

## Mit Docker starten

Voraussetzung: Docker mit Compose, unter Windows zum Beispiel Docker Desktop.

```sh
docker compose up --build --detach
docker compose ps
```

Die App läuft dann auf http://localhost:3000. Der Port ist nur auf diesem Rechner offen, nicht im Heimnetz.

Beim ersten Mal das Verwalterkonto anlegen:

```sh
docker compose exec app node src/server/cli/create-admin.ts
```

Danach in der App anmelden und den zweiten Faktor einrichten. Dafür brauchst du eine Authenticator-App. Bewahre die Ersatzcodes getrennt vom Handy auf.

- **Protokoll:** `docker compose logs --follow`
- **Neue Version:** Code aktualisieren, dann den ersten Befehl erneut ausführen
- **Stoppen:** `docker compose down`

Datenbank, Schlüsseldatei `auth-secret` und später Anhänge liegen im Docker-Volume `todo-app_data`. Es übersteht `down` und ein Neubauen. **`docker compose down --volumes` löscht alle Daten.**

## Testadresse für Handys (Tailscale Funnel)

Funnel macht die App unter einer festen Adresse mit HTTPS im Internet erreichbar, ohne eigene Domain und ohne offenen Port am Router.

> Die Adresse ist öffentlich, jeder sieht die Anmeldeseite. Bis zur Abnahme (S1-16) nur Testdaten verwenden und Funnel nach jedem Test ausschalten.

Einmalig:

1. Bei [Tailscale](https://tailscale.com/) ein Konto anlegen und Tailscale auf dem Rechner installieren und anmelden. Auf den Handys ist es nicht nötig.
2. Den Rechner in der Tailscale-Verwaltung neutral benennen, zum Beispiel `todo`. Der Name steht in der öffentlichen Adresse und in öffentlichen Zertifikatslisten.

Bei jedem Test:

```sh
tailscale funnel --bg 3000
tailscale funnel status
```

Beim ersten Mal öffnet sich eine Seite, auf der du Funnel und HTTPS freigibst. `status` zeigt danach die Adresse `https://<rechner>.<tailnet>.ts.net`.

Trage diese Adresse einmalig als `APP_URL` in `.env` ein und starte die App neu. Sonst lehnt der Server die Anmeldung von dort ab.

Prüfen: am Handy das WLAN ausschalten und die Adresse öffnen.

Ausschalten:

```sh
tailscale funnel reset
```

Quellen: [Funnel](https://tailscale.com/docs/features/tailscale-funnel), [Befehle](https://tailscale.com/docs/reference/tailscale-cli/funnel) (Stand 23.12.2026)

## Image für Raspberry Pi bauen

```sh
docker buildx build --platform linux/amd64,linux/arm64 --tag todo-app .
npm run test:docker
```

`tests/docker/smoke.sh <image> linux/arm64` prüft ein ARM64-Image. Das geht auf einem ARM-Gerät oder mit QEMU, das Docker Desktop mitbringt.
