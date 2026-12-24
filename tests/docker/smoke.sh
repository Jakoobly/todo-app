#!/usr/bin/env bash
# Starts an image, waits for its health check, and proves that data survives a new container and
# can be restored from a backup into an empty volume.
# Usage: tests/docker/smoke.sh <image> [platform]
set -euo pipefail

image=$1
platform=${2:-linux/amd64}
name="todo-smoke-$$"
volume="$name-data"
backups="$name-backups"
recipient=""
# Named like an attachment, everything else is not part of a backup.
picture=11111111-1111-4111-8111-111111111111

cleanup() {
  docker rm --force "$name" >/dev/null 2>&1 || true
  docker volume rm "$volume" "$backups" >/dev/null 2>&1 || true
}
trap cleanup EXIT

start() {
  docker run --detach --name "$name" --platform "$platform" --init --read-only --tmpfs /tmp \
    --cap-drop ALL --security-opt no-new-privileges:true \
    --volume "$volume:/data" --volume "$backups:/backups" \
    --env BACKUP_RECIPIENT="$recipient" "$image" >/dev/null
  for _ in $(seq 60); do
    status=$(docker inspect --format '{{.State.Health.Status}}' "$name")
    [ "$status" = healthy ] && return
    sleep 1
  done
  docker logs "$name"
  echo "Container did not become healthy" >&2
  exit 1
}

query() {
  docker exec "$name" node -e "
    const db = new (require('better-sqlite3'))(process.env.DATABASE_PATH);
    $1"
}

start
query "db.prepare('insert into users (id, name, email, created_at, updated_at) values (?, ?, ?, 0, 0)').run('1', 'Alex Beispiel', 'alex@example.org')"
docker exec "$name" sh -c "mkdir /data/attachments && echo picture > /data/attachments/$picture"
docker rm --force "$name" >/dev/null

expect_data() {
  docker exec "$name" grep -q picture "/data/attachments/$picture"
  query "if (db.prepare('select count(*) n from users').get().n !== 1) { console.error('Data was lost'); process.exit(1); }"
}

in_image() {
  docker run --rm --interactive --platform "$platform" --read-only --tmpfs /tmp --cap-drop ALL \
    --volume "$volume:/data" --volume "$backups:/backups" "$image" "$@"
}

# The next start writes a backup, because there is none for today.
keys=$(in_image node src/server/cli/create-backup-key.ts)
recipient=$(grep -o 'age1[a-z0-9]*' <<<"$keys")
start
expect_data
for _ in $(seq 20); do
  backup=$(docker exec "$name" sh -c 'ls /backups/*.age 2>/dev/null' || true)
  [ -n "$backup" ] && break
  sleep 1
done
[ -n "$backup" ] || { echo "No backup was written" >&2; exit 1; }

docker rm --force "$name" >/dev/null
docker volume rm "$volume" >/dev/null
grep -o 'AGE-SECRET-KEY-1[A-Z0-9]*' <<<"$keys" |
  in_image node src/server/cli/restore-backup.ts "$backup" >/dev/null
start
expect_data
echo "OK: $image on $platform is healthy, keeps its data and restores a backup"
