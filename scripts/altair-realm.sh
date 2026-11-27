#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
command="$1"
shift
export GNOROOT="${GNOROOT:-$(gno env GNOROOT)}"
avl_source="$GNOROOT/examples/gno.land/p/nt/avl/v0"

if [[ ! -d "$GNOROOT/gnovm/stdlibs" || ! -f "$avl_source/gnomod.toml" ]]; then
  printf '%s\n' 'Set GNOROOT to the pinned Gno source checkout. See docs/altair/README.md.' >&2
  exit 1
fi

if [[ "$command" == dev ]]; then
  exec gnodev local -extra-root "$avl_source" "$@" ./realms/altair
fi

# Resolve the pinned AVL package from source in a disposable Gno workspace.
workspace="$(mktemp -d)"
trap 'rm -rf -- "$workspace"' EXIT
export GNOHOME="$workspace/home"
touch "$workspace/gnowork.toml"
mkdir "$workspace/competition" "$workspace/avl"
cp realms/altair/*.gno realms/altair/gnomod.toml "$workspace/competition/"
cp "$avl_source/gnomod.toml" "$workspace/avl/"
for source in "$avl_source"/*.gno; do
  if [[ "$source" != *_test.gno && "$source" != *_filetest.gno ]]; then
    cp "$source" "$workspace/avl/"
  fi
done

gno -C "$workspace" "$command" "$@" ./competition
