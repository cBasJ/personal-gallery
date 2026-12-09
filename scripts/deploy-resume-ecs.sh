#!/bin/bash
set -euo pipefail
export PATH=/opt/avalon-runtime/bin:$PATH
umask 022

state=/var/lib/resume-deploy
releases=/var/www/renyuz-releases
current=/var/www/renyuz-current
previous=/var/www/renyuz-previous
repository=cBasJ/personal-gallery
branch=resume-ecs-release

install -d -m 700 "$state"
install -d -m 755 "$releases"
exec 9>"$state/deploy.lock"
flock -n 9
stage=$(mktemp -d "$releases/.staging.XXXXXX")
trap 'rm -rf "$stage"; rm -f "$current.next" "$previous.next"' EXIT

status=$(curl -4 --silent --show-error --connect-timeout 12 --max-time 25 --retry 2 \
  --output "$stage/ref.json" --write-out '%{http_code}' \
  "https://api.github.com/repos/$repository/git/ref/heads/$branch")
if [ "$status" = 404 ]; then
  exit 0
fi
test "$status" = 200
revision=$(node -e 'const { object } = require(process.argv[1]); if (!/^[a-f0-9]{40}$/.test(object.sha)) process.exit(1); console.log(object.sha)' "$stage/ref.json")
old=$(readlink "$current")
if [ "$old" = "$releases/$revision" ]; then
  exit 0
fi

export base="https://raw.githubusercontent.com/$repository/$revision"
export fallback="https://cdn.jsdelivr.net/gh/$repository@$revision"
cd "$stage"
download() {
  curl -4 --fail --silent --show-error --connect-timeout 8 --max-time 45 "$base/$1" -o "$1" ||
    curl -4 --fail --silent --show-error --connect-timeout 12 --max-time 90 --retry 1 "$fallback/$1" -o "$1"
}
download SHA256SUMS
mapfile -t chunks < <(awk '{print $2}' SHA256SUMS)
test "${#chunks[@]}" -gt 0
for chunk in "${chunks[@]}"; do
  [[ "$chunk" =~ ^site-[0-9]{3}$ ]]
done
# Limit concurrency while downloading the immutable build.
export -f download
printf '%s\n' "${chunks[@]}" | xargs -r -P 3 -n 1 bash -c 'download "$1"' _
sha256sum --strict --check SHA256SUMS
mkdir site
cat "${chunks[@]}" | tar --extract --gzip --no-same-owner --no-same-permissions --directory site
test -s site/index.html
test -d site/assets
test ! -e site/avalon
chmod -R u=rwX,go=rX site

target="$releases/$revision"
if [ ! -d "$target" ]; then
  mv site "$target"
fi
ln -s "$target" "$current.next"
mv -Tf "$current.next" "$current"
if ! curl --silent --show-error --fail --max-time 8 \
  --resolve renyuz.cn:443:127.0.0.1 https://renyuz.cn/ | cmp -s - "$target/index.html"; then
  ln -s "$old" "$current.next"
  mv -Tf "$current.next" "$current"
  exit 1
fi
obsolete=$(readlink "$previous" || true)
ln -s "$old" "$previous.next"
mv -Tf "$previous.next" "$previous"
if [[ "$obsolete" == "$releases/"* && "$obsolete" != "$old" && "$obsolete" != "$target" ]]; then
  rm -rf "$obsolete"
fi
printf 'Deployed resume release %s\n' "$revision"
