# Input to sh inside a disposable, offline Debian-family container only.
set -eu
[ -f /.dockerenv ]
. /etc/os-release
[ "$ID-$VERSION_ID" = "$1" ]
[ "$(dpkg --print-architecture)" = amd64 ]
cd "$(mktemp -d)"
export HOME="$PWD/home"
mkdir -p "$HOME" app/DEBIAN app/usr/bin
if command -v pocket-sample >/dev/null 2>&1; then exit 1; fi
build() {
  cat > app/DEBIAN/control <<CONTROL
Package: pocket-sample
Version: $1
Architecture: all
Depends: $2
Maintainer: Sample <sample@pocket.invalid>
Description: Disposable notes sample
CONTROL
  cat > app/usr/bin/pocket-sample <<'APP'
#!/bin/dash
set -eu
case "$1" in
  save) printf '%s\n' "$2" > "$HOME/.draft" ;;
  load) cat "$HOME/.draft" ;;
  *) exit 2 ;;
esac
APP
  chmod 755 app/usr/bin/pocket-sample
  dpkg-deb --build app "$3.deb" >/dev/null
}

inspect() {
  # Both candidates declare a single, unversioned package dependency.
  dependency=$(dpkg-deb -f "$1.deb" Depends)
  unresolved=1
  if [ "$(dpkg-query -W -f='${Status}' "$dependency" 2>/dev/null)" = 'install ok installed' ]; then
    unresolved=0
  fi
  metadata=""
  for field in Package Version Architecture Depends Maintainer Description; do
    if [ -n "$(dpkg-deb -f "$1.deb" "$field")" ]; then metadata="$metadata $field"; fi
  done
  echo "POCKET $1 $ID-$VERSION_ID $(dpkg-deb -f "$1.deb" Version) $unresolved$metadata"
}

build 1.0 dash baseline
dpkg -i baseline.deb >/dev/null
[ "$(dpkg-query -W -f='${Version}' pocket-sample)" = 1.0 ]
pocket-sample save Shopping
[ "$(pocket-sample load)" = Shopping ]
build 1.1 pocket-missing-runtime broken
inspect broken
[ "$unresolved" = 1 ]
build 1.1 dash repaired
inspect repaired
[ "$unresolved" = 0 ]
dpkg -i repaired.deb >/dev/null
[ "$(dpkg-query -W -f='${Version}' pocket-sample)" = 1.1 ]
[ "$(pocket-sample load)" = Shopping ]
pocket-sample save Updated
[ "$(pocket-sample load)" = Updated ]
dpkg --purge pocket-sample >/dev/null
[ ! -e /usr/bin/pocket-sample ]
[ "$(cat "$HOME/.draft")" = Updated ]
