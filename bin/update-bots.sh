#!/usr/bin/env bash
#
# Rebuild the @yourtabletop/bots library from OpenBoard and make it available to
# this repo's node_modules as a local tarball. The tarball stays committed in
# vendor/ so deploys (e.g. Coolify) install it straight from the git clone.
#
#   OPENBOARD_DIR=/path/to/OpenBoard ./bin/update-bots.sh
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
DEFAULT_OPENBOARD="$(cd "$SCRIPT_DIR/../../OpenBoard" 2>/dev/null && pwd || true)"
OPENBOARD_DIR="${OPENBOARD_DIR:-$DEFAULT_OPENBOARD}"
VENDOR_DIR="$REPO_DIR/vendor"
PACK_LOG="/tmp/update-bots-pack.log"
TARBALL="yourtabletop-bots.tgz"

if [ -z "$OPENBOARD_DIR" ] || [ ! -d "$OPENBOARD_DIR" ]; then
  echo "update-bots: cannot find the OpenBoard repo (tried $DEFAULT_OPENBOARD)" >&2
  echo "update-bots: set OPENBOARD_DIR=/path/to/OpenBoard and re-run" >&2
  exit 1
fi

echo "update-bots: packing from $OPENBOARD_DIR"
# pnpm >= 9 prints the produced tarball name, e.g. "yourtabletop-bots-0.1.0.tgz",
# on stdout; the root script also runs the build first.
(cd "$OPENBOARD_DIR" && pnpm run pack:bots) > "$PACK_LOG" 2>&1 || {
  echo "update-bots: pack failed, see $PACK_LOG" >&2
  exit 1
}
PACKED="$(grep -oE 'yourtabletop-bots-[0-9.]+\.tgz' "$PACK_LOG" | tail -1 || true)"
if [ -z "$PACKED" ]; then
  echo "update-bots: could not find the packed tarball, see $PACK_LOG" >&2
  exit 1
fi

echo "update-bots: built $PACKED"
mkdir -p "$VENDOR_DIR"
cp "$OPENBOARD_DIR/bots/$PACKED" "$VENDOR_DIR/$TARBALL"
echo "update-bots: copied to vendor/$TARBALL"

# --force re-resolves the file: dependency; npm will keep a stale copy under
# node_modules/@yourtabletop/bots if it thinks the path is unchanged, so drop
# it first when the lockfile flags a mismatch.
if ! npm install --force "file:$VENDOR_DIR/$TARBALL"; then
  echo "update-bots: reinstall failed; removing the resolved package and retrying" >&2
  rm -rf "$REPO_DIR/node_modules/@yourtabletop/bots"
  npm install --force "file:$VENDOR_DIR/$TARBALL"
fi

echo "update-bots: installed $PACKED"