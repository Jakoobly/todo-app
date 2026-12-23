#!/usr/bin/env bash
# Starts an image, waits for its health check, and proves that data survives a new container.
# Usage: tests/docker/smoke.sh <image> [platform]
set -euo pipefail

image=$1
platform=${2:-linux/amd64}
name="todo-smoke-$$"
volume="$name-data"

cleanup() {
  docker rm --force "$name" >/dev/null 2>&1 || true
  docker volume rm "$volume" >/dev/null 2>&1 || true
}
trap cleanup EXIT

start() {
  docker run --detach --name "$name" --platform "$platform" --init --read-only --tmpfs /tmp \
    --cap-drop ALL --security-opt no-new-privileges:true \
    --volume "$volume:/data" "$image" >/dev/null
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
docker rm --force "$name" >/dev/null
start
query "if (db.prepare('select count(*) n from users').get().n !== 1) { console.error('Data was lost'); process.exit(1); }"
echo "OK: $image on $platform is healthy and keeps its data"
