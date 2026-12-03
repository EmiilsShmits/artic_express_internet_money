#!/usr/bin/env bash
# RUNS ON THE SERVER, started by ship.sh. Builds one release and makes it live, or puts the old one back.
#
#   1. install and build inside /opt/app/releases/<release> (the live version keeps running meanwhile)
#   2. point /opt/app/current at the new release and restart the web service and the worker
#   3. ask /api/health until it answers; if it never does, point back at the previous release and restart
#   4. keep the 5 newest releases, delete older ones
#
# A failed install or build stops before step 2, so a broken commit never becomes live.
set -euo pipefail

RELEASE="${1:?release name}"
ROOT=/opt/app
DIR="$ROOT/releases/$RELEASE"
HEALTH="http://127.0.0.1:3000/api/health"
KEEP=5

[ -d "$DIR" ] || { echo "No such release: $DIR"; exit 1; }
chown -R app:app "$DIR"

echo "== Installing and building $RELEASE"
# Run as the app user. HOME is set so npm has a place for its cache.
as_app() { runuser -u app -- env HOME=/home/app PATH="$PATH" "$@"; }
cd "$DIR"
as_app npm ci --no-audit --no-fund
as_app npm run build

PREVIOUS="$(readlink "$ROOT/current" 2>/dev/null || true)"

switch_to() { ln -sfn "$1" "$ROOT/current.next" && mv -T "$ROOT/current.next" "$ROOT/current"; }

healthy() {
  for _ in $(seq 1 30); do
    if curl -fsS --max-time 3 "$HEALTH" >/dev/null 2>&1; then return 0; fi
    sleep 1
  done
  return 1
}

echo "== Going live"
switch_to "$DIR"
systemctl restart app-web app-worker

if healthy; then
  echo "== Live: $RELEASE"
  # "jobs" shows whether the worker is alive (workerSeenSecondsAgo) and how many jobs wait.
  curl -fsS --max-time 3 "$HEALTH" | head -c 400; echo
  systemctl is-active --quiet app-worker || echo "== WARNING: the worker is not running. Check: journalctl -u app-worker"
else
  echo "== The new release did not answer its health check. Last log lines:"
  journalctl -u app-web -u app-worker -n 25 --no-pager || true
  if [ -n "$PREVIOUS" ] && [ -d "$PREVIOUS" ]; then
    echo "== Going back to $(basename "$PREVIOUS")"
    switch_to "$PREVIOUS"
    systemctl restart app-web app-worker
    healthy && echo "== Previous release is live again." || echo "== The previous release does not answer either. Check /etc/app/env and: journalctl -u app-web"
  else
    echo "== There is no previous release to go back to. Check /etc/app/env and: journalctl -u app-web"
  fi
  exit 1
fi

# Tidy up: newest first, drop everything after the first $KEEP (never the live one).
cd "$ROOT/releases"
ls -1t | tail -n +$((KEEP + 1)) | while read -r old; do
  [ "$ROOT/releases/$old" = "$(readlink "$ROOT/current")" ] && continue
  rm -rf -- "${ROOT:?}/releases/$old"
done
