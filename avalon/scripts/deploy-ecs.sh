#!/bin/bash
set -euo pipefail
export PATH=/opt/avalon-runtime/bin:$PATH
umask 022

state=/var/lib/avalon-deploy
repository=cBasJ/personal-gallery
branch=avalon-ecs-release
app=/opt/avalon-game
backup=/opt/avalon-game.previous

install -d -m 700 "$state"
exec 9>"$state/deploy.lock"
flock -n 9

stage=$(mktemp -d /opt/avalon-release.XXXXXX)
trap 'rm -rf "$stage"' EXIT
notice=$(cat /run/ecs-deploy-notify/avalon 2>/dev/null || true)
if [[ ! "$notice" =~ ^[a-f0-9]{40}$ ]]; then
  notice=timer
fi
status=$(curl --silent --show-error --connect-timeout 10 --max-time 20 \
  --output "$stage/ref.json" --write-out '%{http_code}' \
  "https://api.github.com/repos/$repository/git/ref/heads/$branch?release=$notice")
if [ "$status" = 404 ]; then
  exit 0
fi
test "$status" = 200
revision=$(node -e 'const { object } = require(process.argv[1]); if (!/^[a-f0-9]{40}$/.test(object.sha)) process.exit(1); console.log(object.sha)' "$stage/ref.json")
if [ -f "$state/deployed" ] && [ "$(cat "$state/deployed")" = "$revision" ]; then
  exit 0
fi

curl --fail --silent --show-error --connect-timeout 10 --max-time 180 --retry 1 \
  "https://raw.githubusercontent.com/$repository/$revision/avalon-release.tar.gz" \
  --output "$stage/release.tar.gz"
tar --extract --gzip --file "$stage/release.tar.gz" --no-same-owner --no-same-permissions --directory "$stage"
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
