#!/usr/bin/env bash
# Deploys origin/main of Chessbook when it moved, else exits without touching the running service.
# Builds the new commit in releases/<sha> while the current one keeps serving, backs up the database, points
# `current` at it and restarts chessbook.service; if it does not answer, it goes back to the previous release and
# database and remembers the commit so it is not retried until main moves again.
# Run by chessbook-update.timer with ~/.config/chessbook/env loaded (PORT, DATABASE_PATH).
#   CHESSBOOK_HOME    default ~/apps/chessbook
#   CHESSBOOK_BRANCH  default main
set -euo pipefail

ROOT="${CHESSBOOK_HOME:-$HOME/apps/chessbook}"
BRANCH="${CHESSBOOK_BRANCH:-main}"
REPO="$ROOT/repo.git"
RELEASES="$ROOT/releases"
LOGS="$ROOT/logs"
CURRENT="$ROOT/current"
FAILED="$ROOT/failed-sha"
UNITS_DIR="$HOME/.config/systemd/user"
SERVICE=chessbook.service
: "${PORT:?PORT is not set: load ~/.config/chessbook/env}"
: "${DATABASE_PATH:?DATABASE_PATH is not set: load ~/.config/chessbook/env}"
BACKUPS="$(dirname "$DATABASE_PATH")/backups"
KEEP_RELEASES=3
KEEP_BACKUPS=10
HEALTH_SECONDS=60

main() {
  mkdir -p "$RELEASES" "$LOGS" "$BACKUPS"
  exec 9>"$ROOT/deploy.lock"
  flock -n 9 || exit 0

  git -C "$REPO" fetch --quiet origin "+refs/heads/$BRANCH:refs/remotes/origin/$BRANCH"
  local target live=""
  target="$(git -C "$REPO" rev-parse "refs/remotes/origin/$BRANCH")"
  if [[ -L $CURRENT ]]; then live="$(basename "$(readlink "$CURRENT")")"; fi
  if [[ $target == "$live" ]]; then exit 0; fi
  if [[ -f $FAILED && "$(cat "$FAILED")" == "$target" ]]; then exit 0; fi

  echo "deploying ${target:0:7} (live: ${live:0:7})"
  if ! build "$target"; then
    echo "$target" >"$FAILED"
    echo "build of ${target:0:7} failed, still serving ${live:0:7}; last lines of $LOGS/$target.log:"
    tail -n 40 "$LOGS/$target.log"
    remove_release "$target"
    exit 1
  fi

  local backup=""
  if [[ -f $DATABASE_PATH ]]; then
    backup="$BACKUPS/$(date +%Y%m%dT%H%M%S)-${live:0:7}.sqlite"
    sqlite3 "$DATABASE_PATH" ".backup '$backup'"
  fi

  point_current_at "$target"
  systemctl --user restart "$SERVICE"
  if healthy; then
    rm -f "$FAILED"
    echo "deployed ${target:0:7}"
    cleanup
    return
  fi

  echo "$target" >"$FAILED"
  echo "${target:0:7} did not answer on :$PORT within ${HEALTH_SECONDS}s"
  if [[ -z $live ]]; then exit 1; fi
  systemctl --user stop "$SERVICE"
  if [[ -n $backup ]]; then restore "$backup"; fi
  point_current_at "$live"
  systemctl --user start "$SERVICE"
  if healthy; then echo "rolled back to ${live:0:7}"; else echo "rollback to ${live:0:7} did not answer either"; fi
  remove_release "$target"
  exit 1
}

# Checks out and builds the commit into releases/<sha>; output goes to logs/<sha>.log.
build() {
  local sha=$1 release="$RELEASES/$1"
  remove_release "$sha"
  git -C "$REPO" worktree add --quiet --detach "$release" "$sha" >"$LOGS/$sha.log" 2>&1 &&
    (cd "$release" && CI=true pnpm install --frozen-lockfile && pnpm --filter @chessbook/web build) >>"$LOGS/$sha.log" 2>&1
}

remove_release() {
  git -C "$REPO" worktree remove --force "$RELEASES/$1" 2>/dev/null || rm -rf "${RELEASES:?}/$1"
  git -C "$REPO" worktree prune
}

# Swaps the symlink atomically and installs the release's systemd units when they changed.
point_current_at() {
  ln -sfn "releases/$1" "$ROOT/current.new"
  mv -Tf "$ROOT/current.new" "$CURRENT"
  local unit changed=false
  mkdir -p "$UNITS_DIR"
  for unit in "$CURRENT"/deploy/systemd/*; do
    if ! cmp -s "$unit" "$UNITS_DIR/$(basename "$unit")"; then
      install -m 644 "$unit" "$UNITS_DIR/"
      changed=true
    fi
  done
  if $changed; then systemctl --user daemon-reload; fi
}

healthy() {
  local second
  for ((second = 0; second < HEALTH_SECONDS; second++)); do
    if curl -sf -o /dev/null "http://127.0.0.1:$PORT/api/settings"; then return 0; fi
    sleep 1
  done
  return 1
}

# Puts the database back as it was before the deploy (the new release may have migrated it).
restore() {
  cp "$1" "$DATABASE_PATH.restoring"
  rm -f "$DATABASE_PATH-wal" "$DATABASE_PATH-shm"
  mv -f "$DATABASE_PATH.restoring" "$DATABASE_PATH"
}

# Keeps the newest releases (always the live one) and backups.
cleanup() {
  local live sha
  live="$(basename "$(readlink "$CURRENT")")"
  while read -r sha; do
    if [[ $sha != "$live" ]]; then
      remove_release "$sha"
      rm -f "$LOGS/$sha.log"
    fi
  done < <(newest_first "$RELEASES" | tail -n +$((KEEP_RELEASES + 1)))
  newest_first "$BACKUPS" | tail -n +$((KEEP_BACKUPS + 1)) | sed "s|^|$BACKUPS/|" | xargs -r rm -f
}

# Names of the entries of a directory, newest first.
newest_first() {
  find "$1" -mindepth 1 -maxdepth 1 -printf '%T@ %f\n' | sort -rn | cut -d' ' -f2-
}

main "$@"
