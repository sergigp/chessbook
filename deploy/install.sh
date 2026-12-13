#!/usr/bin/env bash
# One-time setup of the production instance on this machine (safe to run again): bare clone in ~/apps/chessbook,
# env file, first deploy, then enables chessbook.service and the 5-minute update timer.
set -euo pipefail

ROOT="${CHESSBOOK_HOME:-$HOME/apps/chessbook}"
ENV_FILE="$HOME/.config/chessbook/env"
DATA="$HOME/.local/share/chessbook"
HERE="$(cd "$(dirname "$0")" && pwd)"
REMOTE="$(git -C "$HERE" remote get-url origin)"

missing=()
for tool in git node pnpm sqlite3 curl flock claude; do
  command -v "$tool" >/dev/null || missing+=("$tool")
done
[[ -x /usr/games/stockfish ]] || missing+=("stockfish (sudo apt install stockfish)")
if ((${#missing[@]})); then
  printf 'missing: %s\n' "${missing[@]}" >&2
  exit 1
fi

mkdir -p "$ROOT" "$DATA" "$(dirname "$ENV_FILE")"
if [[ ! -d $ROOT/repo.git ]]; then git clone --quiet --bare "$REMOTE" "$ROOT/repo.git"; fi

if [[ ! -f $ENV_FILE ]]; then
  (
    umask 077
    cat >"$ENV_FILE" <<EOF
# Chessbook production, read by chessbook.service and chessbook-update.service (KEY=value, no quotes).
PORT=4320
HOST=127.0.0.1
DATABASE_PATH=$DATA/chessbook.sqlite
STOCKFISH_PATH=/usr/games/stockfish
ENGINE_WORKERS=4
ENGINE_THREADS=2
LICHESS_TOKEN=
# COACH_MODEL=
EOF
  )
  echo "created $ENV_FILE: set LICHESS_TOKEN there, then: systemctl --user restart chessbook"
fi

if ! loginctl show-user "$USER" -p Linger | grep -q =yes; then
  echo "warning: run 'loginctl enable-linger' so Chessbook keeps running without a login session" >&2
fi

set -a
# shellcheck source=/dev/null
. "$ENV_FILE"
set +a
bash "$HERE/deploy.sh"
systemctl --user enable chessbook.service chessbook-update.timer
systemctl --user start chessbook-update.timer
echo "Chessbook on http://127.0.0.1:$PORT; logs: journalctl --user -u chessbook -u chessbook-update"
