# Deploy

One always-on Linux machine runs the app as two services from the same code: `app-web` (screens and API) and `app-worker` (the agents). They share only the reports folder, so agent work cannot slow the screens down (`src/lib/queue.ts`). Written for a Verda CPU instance
with Ubuntu 24.04; any Ubuntu machine with a public address works the same way.

**Status: written on 3 Dec, not yet run on a real server.** Check each step the first time.

## One container (three processes)
`Dockerfile` in the project root builds one image with the web process, the worker and the agent process
(Python, Google ADK). `deploy/start-all.sh` starts all three; only port 3000 is published.
```bash
docker build -t checkup .
docker run -d --name checkup --restart unless-stopped -p 80:3000 --env-file /etc/app/env -v /var/lib/app/reports:/data checkup
```
`/etc/app/env` is the project's `.env` (KEY=value lines, no quotes). The start script was run on a laptop on
3 Dec 16:01 (all three processes answered). **The image itself has not been built yet.**

## Once per server
```bash
ssh root@SERVER 'bash -s' < deploy/setup-server.sh
```
With a domain name that already points at the server (gives https):
```bash
ssh root@SERVER 'bash -s -- app.example.com' < deploy/setup-server.sh
```
Then copy the keys. They live only on the server, never in git:
```bash
scp .env root@SERVER:/etc/app/env
```

## Every deploy
```bash
deploy/ship.sh root@SERVER
```
Sends the commit you have checked out, builds it next to the live version, switches over, and checks
`/api/health`. If the new version does not answer, the previous one is put back. Add a branch, tag or
commit as a second argument to deploy something else.

## Good to know
- Reports are in `/var/lib/app/reports`, outside the releases. A deploy never erases them.
- A deploy restarts the app. A research run that is in flight at that moment is lost (runs live in the
  web process today). Deploy between demos, not during one.
- Changed a key? Edit `/etc/app/env` on the server, then `systemctl restart app-web app-worker`.
- Logs: `journalctl -u app-web -f` (screens, API, payment) and `journalctl -u app-worker -f` (agents). Is the worker alive: `curl -s localhost:3000/api/health` shows `jobs`. Which version is live: `readlink /opt/app/current`.
- Go back by hand: `ln -sfn /opt/app/releases/<older> /opt/app/current && systemctl restart app-web app-worker`.
- Without a domain the app is on plain `http://SERVER`. The CREEM webhook needs https; the unlock on
  return from the checkout does not use the webhook.
