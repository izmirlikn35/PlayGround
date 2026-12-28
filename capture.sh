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

: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL.}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to an output directory outside the project.}"
RUNTIME_DIR="${RUNTIME_DIR:-/home/runner/work/_temp/omgithub-runtime}"
export RUNTIME_DIR

run_timed node -e 'const path=require("node:path"); const url=new URL(process.argv[1]); if (!/^https?:$/.test(url.protocol)) throw new Error("CAPTURE_URL must use HTTP or HTTPS"); const project=path.resolve(process.argv[2])+path.sep; const output=path.resolve(process.argv[3]); if (output===project.slice(0,-1) || output.startsWith(project)) throw new Error("CAPTURE_DIR must be outside the project directory");' "$CAPTURE_URL" "$PROJECT_DIR" "$CAPTURE_DIR"
run_timed test -f "$RUNTIME_DIR/scripts/default-capture.mjs"
run_timed mkdir -p "$CAPTURE_DIR"

# The runtime capture owns its browser, waits for the app's rendered lobby/board,
# captures both viewport sizes, and closes that browser without stopping the app.
run_timed env CAPTURE_READY_SELECTOR='.lobby, .game-wrap' CAPTURE_STRICT=1 node "$RUNTIME_DIR/scripts/default-capture.mjs"
run_timed test -s "$CAPTURE_DIR/final-desktop.png"
run_timed test -s "$CAPTURE_DIR/final-mobile.png"
