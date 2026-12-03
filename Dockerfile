# ONE CONTAINER, THREE PROCESSES (started by deploy/start-all.sh):
#   web     Next.js: screens, API, payment      port 3000   the only port to publish
#   worker  Next.js with APP_ROLE=worker: takes jobs from the queue, follows the agent process
#   agent   Python + Google ADK: the agent team  port 8700   inside the container only
# Build:  docker build -t checkup .
# Run:    docker run -d --name checkup --restart unless-stopped -p 80:3000 --env-file /etc/app/env -v /var/lib/app/reports:/data checkup
FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates tini curl && rm -rf /var/lib/apt/lists/*
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv
WORKDIR /app

# The agent process's Python and packages (uv brings its own Python 3.13).
COPY agent/requirements.txt agent/requirements.txt
RUN uv venv --python 3.13 agent/.venv && uv pip install --python agent/.venv/bin/python -r agent/requirements.txt

# The web app.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

ENV NODE_ENV=production DATA_DIR=/data RESEARCH_ENGINE=adk AGENT_SERVICE_URL=http://127.0.0.1:8700
VOLUME /data
EXPOSE 3000
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["bash", "deploy/start-all.sh"]
