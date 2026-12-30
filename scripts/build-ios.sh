#!/bin/bash
# Builds, signs and uploads an iOS app with Xcode alone: no Expo account.
# Apple keeps the distribution certificate ("cloud signing"); the App Store Connect
# key is the only credential. Run from the app's folder, on a Mac with Xcode.
set -euo pipefail
: "${ASC_KEY_PATH:?}" "${ASC_KEY_ID:?}" "${ASC_ISSUER_ID:?}" "${TEAM_ID:?}" "${BUNDLE_ID:?}" "${BUILD_NUMBER:?}" "${PROFILE:?}"
OUT="${RUNNER_TEMP:-/tmp}/ios-build"
rm -rf "$OUT"; mkdir -p "$OUT"
export EXPO_NO_TELEMETRY=1 SENTRY_DISABLE_AUTO_UPLOAD=true CI=1

# The app's public settings, from the build profile
while IFS='=' read -r name value; do export "$name=$value"; done < <(
  node -p "Object.entries(require('./eas.json').build[process.env.PROFILE].env).map((e) => e.join('=')).join('\n')")
CHANNEL=$(node -p "require('./eas.json').build[process.env.PROFILE].channel")

echo "::group::Xcode project"
npx expo prebuild --platform ios --clean --no-install
(cd ios && pod install)
SCHEME=$(basename ios/*.xcworkspace .xcworkspace)
PLIST="ios/$SCHEME/Info.plist"
EXPO_PLIST="ios/$SCHEME/Supporting/Expo.plist"
plutil -replace CFBundleVersion -string "$BUILD_NUMBER" "$PLIST"
plutil -replace EXUpdatesRequestHeaders -json "{\"expo-channel-name\":\"$CHANNEL\"}" "$EXPO_PLIST"
echo "::endgroup::"

echo "::group::Build"
xcodebuild archive -quiet \
  -workspace "ios/$SCHEME.xcworkspace" -scheme "$SCHEME" -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$OUT/app.xcarchive" \
  CODE_SIGNING_ALLOWED=NO
echo "::endgroup::"

# The archive is unsigned. The export below signs it, but reads the app's rights
# (push notifications) from a signature, so give it a temporary one.
APP=$(ls -d "$OUT"/app.xcarchive/Products/Applications/*.app)
cp "ios/$SCHEME/$SCHEME.entitlements" "$OUT/app.entitlements"
plutil -replace aps-environment -string production "$OUT/app.entitlements"
plutil -replace application-identifier -string "$TEAM_ID.$BUNDLE_ID" "$OUT/app.entitlements"
/usr/libexec/PlistBuddy -c "Add :com.apple.developer.team-identifier string $TEAM_ID" "$OUT/app.entitlements"
codesign --force --sign - --entitlements "$OUT/app.entitlements" --generate-entitlement-der "$APP"

export_app() { # $1: export (to a file) or upload (to App Store Connect)
  cat > "$OUT/$1.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>$1</string>
  <key>teamID</key><string>$TEAM_ID</string>
  <key>signingStyle</key><string>automatic</string>
  <key>manageAppVersionAndBuildNumber</key><false/>
  <key>uploadSymbols</key><true/>
</dict></plist>
PLIST
  xcodebuild -exportArchive -archivePath "$OUT/app.xcarchive" -exportPath "$OUT/$1" \
    -exportOptionsPlist "$OUT/$1.plist" -allowProvisioningUpdates \
    -authenticationKeyPath "$ASC_KEY_PATH" -authenticationKeyID "$ASC_KEY_ID" -authenticationKeyIssuerID "$ASC_ISSUER_ID"
}

echo "::group::Sign"
export_app export
echo "::endgroup::"

# Check the signed app before anything is sent to Apple
unzip -q "$OUT"/export/*.ipa -d "$OUT/check"
SIGNED=$(ls -d "$OUT"/check/Payload/*.app)
for key in CFBundleIdentifier CFBundleShortVersionString CFBundleVersion DTSDKName; do
  echo "$key: $(plutil -extract "$key" raw "$SIGNED/Info.plist")"
done
codesign --verify --deep --strict "$SIGNED"
RIGHTS=$(codesign -d --entitlements - --xml "$SIGNED" 2>/dev/null | plutil -convert json -o - -)
node - "$RIGHTS" <<'JS'
const rights = JSON.parse(process.argv[2]);
const expected = { 'aps-environment': 'production', 'application-identifier': `${process.env.TEAM_ID}.${process.env.BUNDLE_ID}` };
for (const [k, v] of Object.entries(expected)) if (rights[k] !== v) throw new Error(`Wrong right in the signed app: ${k}`);
if (rights['get-task-allow']) throw new Error('The app is signed for development');
console.log('Signature and rights: ok');
JS
[ "$(plutil -extract CFBundleVersion raw "$SIGNED/Info.plist")" = "$BUILD_NUMBER" ]
[ -s "$SIGNED/main.jsbundle" ] && grep -qa 'api.tekeche.com' "$SIGNED/main.jsbundle"

if [ "${SUBMIT:-false}" = true ]; then
  echo "::group::Upload"
  export_app upload
  echo "::endgroup::"
  echo "Uploaded build $BUILD_NUMBER to App Store Connect"
fi
