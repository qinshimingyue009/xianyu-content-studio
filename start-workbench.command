#!/bin/zsh
set -euo pipefail

app_dir="$(cd "$(dirname "$0")" && pwd)"
cd "$app_dir"

workbench_port="${PORT:-4178}"
workbench_url="http://127.0.0.1:${workbench_port}"

if curl --noproxy '*' -sS --max-time 2 "${workbench_url}/api/status" >/dev/null 2>&1; then
  open "${workbench_url}"
  exit 0
fi

(sleep 1.2; open "${workbench_url}") &
exec env PORT="${workbench_port}" node server.mjs
