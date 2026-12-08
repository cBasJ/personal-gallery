#!/bin/bash
set -euo pipefail
exec 9>/run/lock/avalon-deploy.lock
flock -n 9
stage=$(mktemp -d /opt/avalon-release.XXXXXX)
trap 'rm -rf "$stage"' EXIT
# Reject paths outside the extraction directory.
tar -tzf /tmp/avalon-release.tar.gz | awk '/(^\/|(^|\/)\.\.(\/|$))/ {bad=1} END {exit bad}'
tar -xzf /tmp/avalon-release.tar.gz -C "$stage" --no-same-owner
cd "$stage/backend"
PATH=/opt/avalon-node/bin:$PATH npm ci --omit=dev --ignore-scripts
chown -R root:avalon "$stage/backend"
chmod -R u=rwX,g=rX,o= "$stage/backend"
chmod -R a+rX "$stage/web"
backup=$(mktemp -d /opt/avalon-backup.XXXXXX)
cp -a /opt/avalon-backend "$backup/backend"
cp -a /var/www/avalon "$backup/web"
restore() {
  cp -a "$backup/backend/." /opt/avalon-backend/
  cp -a "$backup/web/." /var/www/avalon/
  systemctl restart avalon
}
cp -a "$stage/backend/." /opt/avalon-backend/
cp -a "$stage/web/." /var/www/avalon/
systemctl restart avalon
if ! curl --fail --retry 10 --retry-connrefused --retry-delay 2 http://127.0.0.1:18887/health; then
  restore
  exit 1
fi
printf '\nDeployment complete; backup: %s\n' "$backup"
