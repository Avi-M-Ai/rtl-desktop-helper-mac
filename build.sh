#!/usr/bin/env bash
# Builds "RTL Desktop Helper.app" as a universal (Apple Silicon + Intel) macOS app.
# Run this on macOS (locally or on a GitHub Actions macOS runner).
set -euo pipefail

APP_NAME="RTL Desktop Helper"
EXECUTABLE="RTLDesktopHelper"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUILD_DIR="$ROOT/build"
APP_DIR="$BUILD_DIR/$APP_NAME.app"
MACOS_DIR="$APP_DIR/Contents/MacOS"
RES_DIR="$APP_DIR/Contents/Resources"

rm -rf "$APP_DIR"
mkdir -p "$MACOS_DIR" "$RES_DIR"

SDK_PATH="$(xcrun --show-sdk-path)"

echo "Compiling arm64 slice..."
swiftc -O -sdk "$SDK_PATH" -target arm64-apple-macos11 \
    -framework AppKit -framework WebKit \
    "$ROOT/Sources/main.swift" -o "$BUILD_DIR/$EXECUTABLE-arm64"

echo "Compiling x86_64 slice..."
swiftc -O -sdk "$SDK_PATH" -target x86_64-apple-macos11 \
    -framework AppKit -framework WebKit \
    "$ROOT/Sources/main.swift" -o "$BUILD_DIR/$EXECUTABLE-x86_64"

echo "Creating universal binary..."
lipo -create -output "$MACOS_DIR/$EXECUTABLE" \
    "$BUILD_DIR/$EXECUTABLE-arm64" "$BUILD_DIR/$EXECUTABLE-x86_64"

# Bundle resources
cp "$ROOT/Resources/Info.plist" "$APP_DIR/Contents/Info.plist"
cp "$ROOT/Resources/payload.js" "$RES_DIR/payload.js"

# Optional icon: if Resources/AppIcon.png (1024x1024) exists, convert to .icns.
if [[ -f "$ROOT/Resources/AppIcon.png" ]]; then
    echo "Generating AppIcon.icns..."
    ICONSET="$BUILD_DIR/AppIcon.iconset"
    rm -rf "$ICONSET"; mkdir -p "$ICONSET"
    for size in 16 32 64 128 256 512; do
        sips -z $size $size     "$ROOT/Resources/AppIcon.png" --out "$ICONSET/icon_${size}x${size}.png"      >/dev/null
        sips -z $((size*2)) $((size*2)) "$ROOT/Resources/AppIcon.png" --out "$ICONSET/icon_${size}x${size}@2x.png" >/dev/null
    done
    iconutil -c icns "$ICONSET" -o "$RES_DIR/AppIcon.icns"
fi

# Ad-hoc signature (free, no Apple account). Required so the app runs on
# Apple Silicon; it does NOT remove the first-launch Gatekeeper warning.
echo "Ad-hoc signing..."
codesign --force --deep --sign - "$APP_DIR"
codesign --verify --deep --strict "$APP_DIR" && echo "Signature OK"

echo "Done: $APP_DIR"
