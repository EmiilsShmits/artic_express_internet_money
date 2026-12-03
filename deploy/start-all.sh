#!/usr/bin/env bash
# Starts the three processes of the container and stops the container if any of them stops,
# so the container's restart policy brings all three back together.
#   web     screens, API, payment          0.0.0.0:3000 (published)
#   worker  runs the queued jobs            127.0.0.1:3001
#   agent   the ADK agent team (Python)     127.0.0.1:8700
# Keys come from the container's environment (docker run --env-file ...). Nothing is printed.
set -uo pipefail
cd "$(dirname "$0")/.."

(cd agent && exec .venv/bin/python service.py) &
AGENT=$!
APP_ROLE=worker PORT=3001 npx next start -H 127.0.0.1 &
WORKER=$!
APP_ROLE=web PORT="${PORT:-3000}" npx next start -H 0.0.0.0 &
WEB=$!

trap 'kill $AGENT $WORKER $WEB 2>/dev/null' TERM INT
wait -n
echo "One process stopped. Stopping the others so the container restarts as a whole."
kill $AGENT $WORKER $WEB 2>/dev/null
wait
exit 1
