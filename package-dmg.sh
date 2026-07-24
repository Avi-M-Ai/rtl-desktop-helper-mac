#!/usr/bin/env bash
# Packages the built .app into a distributable .dmg.
# Run after build.sh, on macOS.
set -euo pipefail

APP_NAME="RTL Desktop Helper"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUILD_DIR="$ROOT/build"
APP_DIR="$BUILD_DIR/$APP_NAME.app"
DMG_PATH="$BUILD_DIR/RTL-Desktop-Helper.dmg"
STAGING="$BUILD_DIR/dmg-staging"

if [[ ! -d "$APP_DIR" ]]; then
    echo "App not found. Run build.sh first." >&2
    exit 1
fi

rm -rf "$STAGING" "$DMG_PATH"
mkdir -p "$STAGING"
cp -R "$APP_DIR" "$STAGING/"
ln -s /Applications "$STAGING/Applications"

hdiutil create -volname "$APP_NAME" \
    -srcfolder "$STAGING" \
    -ov -format UDZO \
    "$DMG_PATH"

echo "Done: $DMG_PATH"
