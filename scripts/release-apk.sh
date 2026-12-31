#!/usr/bin/env bash
set -euo pipefail

# Interactive Android APK build & GitHub Release uploader.
# Usage: ./scripts/release-apk.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
FRONTEND_DIR="$ROOT_DIR/frontend"
ANDROID_DIR="$FRONTEND_DIR/android"
BUILD_GRADLE="$ANDROID_DIR/app/build.gradle"
PKG_JSON="$FRONTEND_DIR/package.json"

REPO="${GITHUB_REPO:-Web-Developer-VEC/Alumni_Portal}"
VITE_API_URL="${VITE_URL:-https://vecconnect.duckdns.org}"
VITE_S3_URL="${VITE_S3_BASE_URL:-https://adminvec.s3.ap-south-1.amazonaws.com}"
JAVA_HOME="${JAVA_HOME:-/home/priyan/.jdks/jdk-21}"
ANDROID_HOME="${ANDROID_HOME:-/home/priyan/Android/Sdk}"
export JAVA_HOME ANDROID_HOME ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$PATH"

if ! command -v gh >/dev/null 2>&1; then
  echo "Error: GitHub CLI (gh) is not installed."
  exit 1
fi

if ! gh auth status >/dev/null 2>&1; then
  echo "Error: GitHub CLI is not authenticated. Run 'gh auth login' first."
  exit 1
fi

CURRENT_CODE="$(grep -E '^\s*versionCode\s+[0-9]+' "$BUILD_GRADLE" | awk '{print $2}' | head -n1)"
CURRENT_NAME="$(grep -E '^\s*versionName\s+"' "$BUILD_GRADLE" | sed -E 's/.*versionName\s+"([^"]+)".*/\1/' | head -n1)"

IFS='.' read -r MAJOR MINOR PATCH <<< "$CURRENT_NAME"
MAJOR="${MAJOR:-1}"
MINOR="${MINOR:-0}"
PATCH="${PATCH:-0}"

echo "Current Android version: v${MAJOR}.${MINOR}.${PATCH} (versionCode ${CURRENT_CODE})"
echo ""
CHOICE="${1:-}"
if [ -z "$CHOICE" ]; then
  echo "Select version bump:"
  echo "  1) patch  -> v${MAJOR}.${MINOR}.$((PATCH + 1))"
  echo "  2) minor  -> v${MAJOR}.$((MINOR + 1)).0"
  echo "  3) major  -> v$((MAJOR + 1)).0.0"
  read -rp "Enter choice [1/2/3 or patch/minor/major]: " CHOICE
fi

case "${CHOICE,,}" in
  1|patch)
    PATCH=$((PATCH + 1))
    ;;
  2|minor)
    MINOR=$((MINOR + 1))
    PATCH=0
    ;;
  3|major)
    MAJOR=$((MAJOR + 1))
    MINOR=0
    PATCH=0
    ;;
  *)
    echo "Invalid choice: $CHOICE"
    exit 1
    ;;
esac

NEW_VERSION="${MAJOR}.${MINOR}.${PATCH}"
NEW_CODE=$((CURRENT_CODE + 1))
TAG="v${NEW_VERSION}"

read -rp "Release notes (optional): " RELEASE_NOTES
RELEASE_NOTES="${RELEASE_NOTES:-VEC Connect Android APK ${TAG}}"

echo ""
echo "==> Updating version to ${NEW_VERSION} (versionCode ${NEW_CODE})..."
sed -i -E "s/^(\s*versionCode\s+)[0-9]+/\1${NEW_CODE}/" "$BUILD_GRADLE"
sed -i -E "s/^(\s*versionName\s+)\"[^\"]+\"/\1\"${NEW_VERSION}\"/" "$BUILD_GRADLE"
node -e "
const fs = require('fs');
const pkg = JSON.parse(fs.readFileSync('$PKG_JSON', 'utf8'));
pkg.version = '$NEW_VERSION';
fs.writeFileSync('$PKG_JSON', JSON.stringify(pkg, null, 2) + '\n');
"

echo "==> Building frontend bundle (VITE_URL=${VITE_API_URL})..."
cd "$FRONTEND_DIR"
VITE_URL="$VITE_API_URL" VITE_S3_BASE_URL="$VITE_S3_URL" npm run build

echo "==> Syncing Capacitor Android..."
npx cap sync android

echo "==> Building Android APK..."
cd "$ANDROID_DIR"
./gradlew assembleDebug -Dorg.gradle.java.home="$JAVA_HOME"

APK_SRC="$ANDROID_DIR/app/build/outputs/apk/debug/app-debug.apk"
APK_OUT="/home/priyan/Downloads/VEC_Connect_${TAG}.apk"
cp "$APK_SRC" "$APK_OUT"

echo "==> Creating GitHub Release ${TAG} on ${REPO}..."
gh release create "$TAG" "$APK_OUT" \
  --repo "$REPO" \
  --title "VEC Connect ${TAG}" \
  --notes "$RELEASE_NOTES"

KEEP_COUNT="${KEEP_RELEASES:-5}"
echo "==> Keeping only the latest ${KEEP_COUNT} GitHub releases..."
OLD_TAGS="$(gh release list --repo "$REPO" --limit 100 --json tagName,createdAt \
  | node -e "
    const fs = require('fs');
    const keep = parseInt('$KEEP_COUNT', 10) || 5;
    const list = JSON.parse(fs.readFileSync(0, 'utf8'));
    list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    console.log(list.slice(keep).map((r) => r.tagName).join('\n'));
  ")"

if [ -n "$OLD_TAGS" ]; then
  while IFS= read -r OLD_TAG; do
    [ -z "$OLD_TAG" ] && continue
    echo "    Deleting old release: $OLD_TAG"
    gh release delete "$OLD_TAG" --repo "$REPO" --yes --cleanup-tag || true
  done <<< "$OLD_TAGS"
fi

ls -1t /home/priyan/Downloads/VEC_Connect_v*.apk 2>/dev/null | tail -n +$((KEEP_COUNT + 1)) | xargs -r rm -f

echo ""
echo "Done! Released ${TAG} with ${APK_OUT}"
