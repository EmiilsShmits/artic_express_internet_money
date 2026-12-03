#!/usr/bin/env bash
# ONE-TIME SERVER SETUP. Run as root on a fresh Ubuntu 24.04 machine (for example a Verda CPU instance).
#
#   bash setup-server.sh                 plain http on port 80, reachable by IP address
#   bash setup-server.sh app.example.com https with an automatic certificate (the name must already point at this machine)
#
# Safe to run again: every step checks what is already there.
#
# What it leaves behind:
#   /opt/app/releases/<name>/   one folder per deploy (created by ship.sh / release.sh)
#   /opt/app/current            link to the release that is live
#   /var/lib/app/reports        the reports (DATA_DIR). Outside the releases, so a deploy never erases them
#   /etc/app/env                the keys, same format as .env. YOU copy this file here, it is never in git
#   app-web.service             screens and API on 127.0.0.1:3000 (APP_ROLE=web). Runs no agents, so it stays fast
#   app-worker.service          runs the agents' research and help jobs (APP_ROLE=worker), at lower CPU priority
#                               The two only share /var/lib/app/reports. See src/lib/queue.ts
#   Caddy                       public ports 80/443 -> 127.0.0.1:3000
set -euo pipefail

DOMAIN="${1:-}"
[ "$(id -u)" = "0" ] || { echo "Run as root."; exit 1; }

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y curl git ufw ca-certificates gnupg debian-keyring debian-archive-keyring apt-transport-https

# Node 22 (what the project needs: ^20.19, ^22.13 or >=24)
if ! command -v node >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)'; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

# Caddy (reverse proxy, fetches https certificates by itself)
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y
  apt-get install -y caddy
fi

# A user without login that owns and runs the app
id app >/dev/null 2>&1 || useradd --system --create-home --home-dir /home/app --shell /usr/sbin/nologin app
mkdir -p /opt/app/releases /var/lib/app/reports /etc/app
chown -R app:app /opt/app /var/lib/app
chmod 750 /etc/app
if [ ! -f /etc/app/env ]; then
  printf '# Copy the project .env here (scp .env root@<server>:/etc/app/env), then: systemctl restart app-web\n' > /etc/app/env
fi
chown root:app /etc/app/env
chmod 640 /etc/app/env

cat > /etc/systemd/system/app-web.service <<'UNIT'
[Unit]
Description=Arctic Express web (screens and API, no agents)
After=network-online.target
Wants=network-online.target

[Service]
User=app
Group=app
WorkingDirectory=/opt/app/current
# Keys come from /etc/app/env. Port, data folder and mode are fixed on the start line,
# so a stray PORT or DATA_DIR in that file cannot move the app or its data.
EnvironmentFile=/etc/app/env
ExecStart=/usr/bin/env NODE_ENV=production APP_ROLE=web PORT=3000 DATA_DIR=/var/lib/app/reports /usr/bin/npm start -- -H 127.0.0.1
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
UNIT

cat > /etc/systemd/system/app-worker.service <<'UNIT'
[Unit]
Description=Arctic Express worker (runs the agents: research and help jobs)
After=network-online.target
Wants=network-online.target

[Service]
User=app
Group=app
WorkingDirectory=/opt/app/current
EnvironmentFile=/etc/app/env
# Same code as the web service, other role. Port 3001 is only for its own health answer, never public.
# WORKER_MAX_JOBS in /etc/app/env sets how many jobs run at once (default 4).
ExecStart=/usr/bin/env NODE_ENV=production APP_ROLE=worker PORT=3001 DATA_DIR=/var/lib/app/reports /usr/bin/npm start -- -H 127.0.0.1
Restart=always
RestartSec=2
# When both want the processor, the web service gets the larger share (its weight is the default 100).
CPUWeight=40
# A job that is stopped mid-way is put back in line when the worker starts again.
TimeoutStopSec=10

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable app-web app-worker >/dev/null

# Public entrance. Caddy passes the public address on (X-Forwarded-Host/Proto),
# which the app uses for the payment return link when APP_URL is empty.
if [ -n "$DOMAIN" ]; then SITE="$DOMAIN"; else SITE=":80"; fi
cat > /etc/caddy/Caddyfile <<CADDY
$SITE {
	encode gzip
	reverse_proxy 127.0.0.1:3000
}
CADDY
systemctl enable caddy >/dev/null
systemctl restart caddy

# Firewall: ssh and web only. The app itself listens on 127.0.0.1 and is not reachable directly.
ufw allow OpenSSH >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null

echo
echo "Server is ready. Node $(node -v), $(caddy version | cut -d' ' -f1)."
echo "Next, from your laptop:"
echo "  1. scp .env root@<this server>:/etc/app/env"
echo "  2. deploy/ship.sh root@<this server>"
