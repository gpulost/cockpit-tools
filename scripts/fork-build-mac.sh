#!/usr/bin/env bash
# Build the fork (WhenReset branding + overrides) for macOS and install it to /Applications.
# Usage: scripts/fork-build-mac.sh [--release]
set -euo pipefail

cd "$(dirname "$0")/.."
[ -f "$HOME/.cargo/env" ] && source "$HOME/.cargo/env"
export SDKROOT="${SDKROOT:-$(xcrun --sdk macosx --show-sdk-path)}"
# Incremental caches grow to many GB; full lib rebuilds are only a couple of minutes.
export CARGO_INCREMENTAL="${CARGO_INCREMENTAL:-0}"

PROFILE_FLAG="--debug"
PROFILE_DIR="debug"
if [ "${1:-}" = "--release" ]; then PROFILE_FLAG=""; PROFILE_DIR="release"; fi

# Stale per-build copies of the main crate (~4 GB each) and old bundles fill the disk fast.
rm -rf "target/$PROFILE_DIR/build/cockpit-tools" "target/$PROFILE_DIR/bundle"

# Command Line Tools (without full Xcode) lack the SwiftUI macro plugin used by `@State`.
# In that case, temporarily expand `@State private var x = true|false` into an explicit
# `State(initialValue:)` property for this build only, then restore the upstream files.
NATIVE_SWIFT_DIR="src-tauri/native/macos-native-menu/Sources"
if ! find "$(xcode-select -p)" -name 'libSwiftUIMacros.dylib' -print -quit 2>/dev/null | grep -q .; then
  echo "SwiftUI macro plugin not found (no full Xcode); applying temporary @State expansion"
  trap 'git checkout -- "$NATIVE_SWIFT_DIR"' EXIT
  find "$NATIVE_SWIFT_DIR" -name '*.swift' -print0 | xargs -0 perl -pi -e \
    's/^(\s*)\@State private var (\w+) = (true|false)\s*$/$1private let _$2State = State(initialValue: $3)\n$1private var $2: Bool { get { _$2State.wrappedValue } nonmutating set { _$2State.wrappedValue = newValue } }\n/'
fi

npm run build
npm run tauri -- build $PROFILE_FLAG --bundles app --no-sign \
  --config src-tauri/tauri.fork.conf.json \
  --config '{"build":{"beforeBuildCommand":""}}'

APP_NAME="WhenReset.app"
BUILT_APP="target/$PROFILE_DIR/bundle/macos/$APP_NAME"
codesign --force --deep --sign - "$BUILT_APP"

pkill -f "/Applications/$APP_NAME/Contents/MacOS/" 2>/dev/null || true
pkill -f "/Applications/Cockpit Tools.app/Contents/MacOS/" 2>/dev/null || true
sleep 1
rm -rf "/Applications/$APP_NAME" "/Applications/Cockpit Tools.app"
ditto "$BUILT_APP" "/Applications/$APP_NAME"
open -a "/Applications/$APP_NAME"
echo "Installed /Applications/$APP_NAME"
