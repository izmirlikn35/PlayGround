#!/usr/bin/env bash
set -Eeuo pipefail

PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
cd "$PROJECT_DIR"

run_timed() {
  printf '+ '
  printf '%q ' "$@"
  printf '\n'
  /usr/bin/time -p "$@"
}

PORT="${PORT:-3000}"
[[ "$PORT" =~ ^[0-9]{1,5}$ ]] && (( PORT > 0 && PORT <= 65535 )) || {
  echo "PORT must be an integer from 1 to 65535 (received: $PORT)." >&2
  exit 1
}
export PORT

run_timed test -f server.js
run_timed test -f index.html
if [[ -f package-lock.json ]]; then
  run_timed npm ci --no-audit --no-fund
elif [[ -f package.json ]]; then
  run_timed npm install --no-audit --no-fund
else
  echo 'No package manifest; this project has no npm dependencies to install.'
fi

if [[ -f package.json ]] && run_timed node -e "const p=require('./package.json'); process.exit(p.scripts?.build ? 0 : 1)"; then
  run_timed npm run build
else
  echo 'No build step is configured; serving the project files directly.'
fi

DEPLOYMENT_DIR="${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}"
DEPLOYMENT_FILE="$DEPLOYMENT_DIR/deployment-output.json"
run_timed mkdir -p "$DEPLOYMENT_DIR"
run_timed node -e 'const fs=require("node:fs"); const path=require("node:path"); const value={project:process.argv[1],directory:process.argv[1]}; fs.writeFileSync(process.argv[2], JSON.stringify(value)+"\n")' "$PROJECT_DIR" "$DEPLOYMENT_FILE"

printf 'Yankı Arenası hazır: http://0.0.0.0:%s\n' "$PORT"
run_timed node server.js
