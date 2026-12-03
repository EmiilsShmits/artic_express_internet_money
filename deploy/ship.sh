#!/usr/bin/env bash
# DEPLOY FROM YOUR LAPTOP. Sends one git commit to the server and makes it live.
#
#   deploy/ship.sh root@203.0.113.7            deploys the commit you have checked out (HEAD)
#   deploy/ship.sh root@203.0.113.7 main       deploys a branch, tag or commit
#
# Only committed files are sent (git archive), so the server never gets .env, node_modules or half-done edits.
# The server needs no access to GitHub. If the new version does not answer its health check,
# the server goes back to the version that was live before (see release.sh).
set -euo pipefail

HOST="${1:?Usage: deploy/ship.sh user@server [git ref]}"
REF="${2:-HEAD}"

cd "$(git rev-parse --show-toplevel)"
SHA="$(git rev-parse --short "$REF")"
RELEASE="$(date -u +%Y%m%d-%H%M%S)-$SHA"

if [ "$REF" = "HEAD" ] && [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "Note: you have uncommitted changes. They are NOT part of this deploy."
fi

echo "Shipping $REF ($SHA) to $HOST as release $RELEASE"
git archive --format=tar.gz "$REF" |
  ssh "$HOST" "mkdir -p /opt/app/releases/$RELEASE && tar -xzf - -C /opt/app/releases/$RELEASE"
ssh "$HOST" "bash /opt/app/releases/$RELEASE/deploy/release.sh $RELEASE"
