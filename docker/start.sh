#!/bin/sh
# Starts the client-briefs API (Node) in the background, then nginx in the foreground.
set -e

mkdir -p "${DATA_DIR:-/data}"

if [ -z "$ADMIN_PASSWORD" ]; then
  echo "[start] WARNING: ADMIN_PASSWORD is not set - /admin stays locked until it is." >&2
fi

(
  while true; do
    node /app/server/index.mjs || true
    echo "[start] briefs API exited; restarting in 2s" >&2
    sleep 2
  done
) &

exec nginx -g 'daemon off;'
