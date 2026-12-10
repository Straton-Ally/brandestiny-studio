#!/bin/sh
# Starts the client-briefs API (Node) in the background, then nginx in the foreground.
set -e

mkdir -p "${DATA_DIR:-/data}"

if [ -z "$ADMIN_PASSWORD" ]; then
  echo "[start] WARNING: ADMIN_PASSWORD is not set - /admin stays locked until it is." >&2
fi

if [ -z "$FLOW_INTAKE_URL" ] || [ -z "$FLOW_INTAKE_SECRET" ]; then
  echo "[start] WARNING: FLOW_INTAKE_URL / FLOW_INTAKE_SECRET are not set - briefs are not sent to the Flow app." >&2
elif [ -z "$PUBLIC_SITE_URL" ]; then
  echo "[start] WARNING: PUBLIC_SITE_URL is not set - briefs sent to the Flow app carry no admin link." >&2
fi

(
  while true; do
    # nginx proxies /api to 127.0.0.1:8787, so pin the port here; the host may set PORT for its own use.
    BRIEFS_API_PORT=8787 node /app/server/index.mjs || true
    echo "[start] briefs API exited; restarting in 2s" >&2
    sleep 2
  done
) &

exec nginx -g 'daemon off;'
