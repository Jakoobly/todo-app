# Operations

## Starting with Docker

Requirement: Docker with Compose, for example Docker Desktop on Windows.

```sh
docker compose up --build --detach
docker compose ps
```

The app then runs at http://localhost:3000. The port is only open on this machine, not in the home network.

The first time, create the administrator account:

```sh
docker compose exec app node src/server/cli/create-admin.ts
```

Then sign in to the app and set up the second factor. You need an authenticator app for this. Keep the backup codes separate from your phone.

- **Log:** `docker compose logs --follow`
- **New version:** update the code, then run the first command again
- **Stop:** `docker compose down`

The database and the key file `auth-secret` are in the Docker volume `todo-app_data`. It survives `down` and a rebuild. **`docker compose down --volumes` deletes all data**, including the backups as long as `BACKUP_DIR` is not set.

## Backup

Once a day, the app backs up the database and the key file, encrypted in the open format [age](https://age-encryption.org/). It keeps the last 14 daily backups and one backup for each of the last 6 months. Backups from 2026-12-26 and earlier may still contain pictures. The app leaves them out when restoring. If a backup was missed or failed, the app catches up within an hour.

Setup:

1. Generate a key: `docker compose exec app node src/server/cli/create-backup-key.ts` (without Docker: `npm run backup:key`)
2. Add the line `BACKUP_RECIPIENT=…` to `.env`.
3. **Keep the secret key separate from the device**, for example in a password manager and on paper. Without it, no backup can be opened.
4. Set `BACKUP_DIR` in `.env` to a folder, ideally on another drive. On Linux, it must belong to the user with the ID 1000.
5. Restart: `docker compose up --detach`

The app shows the state to the administrator account under “Settings” in “Backup”. “Back up now” is there too.

Restoring on an empty system:

```sh
docker compose run --rm app ls /backups
docker compose run --rm app node src/server/cli/restore-backup.ts /backups/todo-2026-12-23.tar.gz.age
docker compose up --detach
```

The second command asks for the secret key. It never overwrites existing data; it stops instead. If you set `AUTH_SECRET` in `.env` yourself, keep it as well, because it is not in the backup.

Without Docker: `npm run backup:restore -- <file>`. Without this app, [age](https://github.com/FiloSottile/age) does it: `age --decrypt --identity key.txt <file> | tar -xz`

> If the backup and the app are on the same device, this does not protect against that device failing. The second storage location will be decided in S3-01.

## Test address for phones (Tailscale Funnel)

Funnel makes the app reachable on the internet at a fixed HTTPS address, without your own domain and without an open port on the router.

> The address is public, so anyone can see the sign-in page. Until acceptance (S1-16), only use test data and turn Funnel off after every test.

Once:

1. Create an account with [Tailscale](https://tailscale.com/), install Tailscale on the computer and sign in. The phones do not need it.
2. Give the computer a neutral name in the Tailscale admin console, for example `todo`. The name appears in the public address and in public certificate logs.

For every test:

```sh
tailscale funnel --bg 3000
tailscale funnel status
```

The first time, a page opens where you allow Funnel and HTTPS. `status` then shows the address `https://<computer>.<tailnet>.ts.net`.

Enter this address once as `APP_URL` in `.env` and restart the app. Otherwise the server rejects signing in from there.

To check, turn off Wi-Fi on the phone and open the address.

Turning it off:

```sh
tailscale funnel reset
```

Sources: [Funnel](https://tailscale.com/docs/features/tailscale-funnel), [commands](https://tailscale.com/docs/reference/tailscale-cli/funnel) (as of 2026-12-23)

## Building the image for Raspberry Pi

```sh
docker buildx build --platform linux/amd64,linux/arm64 --tag todo-app .
npm run test:docker
```

`tests/docker/smoke.sh <image> linux/arm64` checks an ARM64 image. This works on an ARM device or with QEMU, which Docker Desktop includes.
