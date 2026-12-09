#!/bin/bash
set -euo pipefail
export PATH=/opt/avalon-runtime/bin:$PATH
umask 022

state=/var/lib/avalon-deploy
repository=https://github.com/cBasJ/personal-gallery.git
ref=refs/heads/avalon-ecs-release
app=/opt/avalon-game
backup=/opt/avalon-game.previous

install -d -m 700 "$state"
exec 9>"$state/deploy.lock"
flock -n 9

remote=$(git ls-remote "$repository" "$ref")
if [ -z "$remote" ]; then
  exit 0
fi
read -r revision _ <<< "$remote"
if [ -f "$state/deployed" ] && [ "$(cat "$state/deployed")" = "$revision" ]; then
  exit 0
fi

if [ ! -d "$state/release.git" ]; then
  git init --bare --quiet "$state/release.git"
fi
git --git-dir="$state/release.git" fetch --quiet --depth=1 "$repository" "$ref"
revision=$(git --git-dir="$state/release.git" rev-parse FETCH_HEAD)

stage=$(mktemp -d /opt/avalon-release.XXXXXX)
trap 'rm -rf "$stage"' EXIT
git --git-dir="$state/release.git" show "$revision:avalon-release.tar.gz" |
  tar --extract --gzip --no-same-owner --no-same-permissions --directory "$stage"
test -f "$stage/backend/ecs.mjs"
test -f "$stage/backend/room.mjs"
test -s "$stage/web/index.html"
test -s "$stage/revision"

npm ci --prefix "$stage/backend" --omit=dev --ignore-scripts --no-audit --no-fund
mv "$stage/web" "$stage/backend/web"
chmod -R u=rwX,go=rX "$stage/backend"

# The service's SQLite database and session environment live outside the release.
rm -rf "$backup"
mv "$app" "$backup"
if mv "$stage/backend" "$app" &&
   systemctl restart avalon-game &&
   curl --silent --show-error --fail --retry 8 --retry-connrefused --retry-delay 2 --max-time 5      http://127.0.0.1:18887/health | grep -q '"persistent":true'; then
  printf '%s\n' "$revision" > "$state/deployed.new"
  mv "$state/deployed.new" "$state/deployed"
  printf 'Deployed Avalon source %s\n' "$(cat "$stage/revision")"
else
  if [ -d "$app" ]; then
    mv "$app" "$stage/failed"
  fi
  mv "$backup" "$app"
  systemctl restart avalon-game
  exit 1
fi
