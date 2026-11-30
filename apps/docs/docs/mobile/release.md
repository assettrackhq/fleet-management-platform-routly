---
title: "Releasing the mobile app"
description: "Build, archive and upload to TestFlight with the local toolchain."
sidebar_position: 5
---

# Releasing the mobile app

## Scope

Releases are built locally with `xcodebuild` and uploaded with the `asc` CLI. There is no `eas.json` and no EAS account; a fork is free to add one, nothing here depends on its absence. The Apple account, bundle identifier and app record are yours; the procedure is the same for any of them.

## Prerequisites

- An Apple Developer account with an App Store Connect API key, and the `asc` CLI authenticated against it.
- A distribution certificate whose private key is in the login keychain (`security find-identity -v -p codesigning`, look for "Apple Distribution").
- Signing is manual: automatic signing needs an Apple ID in Xcode, while the API key works the same on a laptop and a build machine.

## Your values

The commands below read these from the environment:

```bash
export APP_ID=...                        # asc apps list
export TEAM_ID=...                       # appstoreconnect.apple.com → Membership
export BUNDLE_ID=com.example.fleet       # ROUTLY_BUNDLE_ID; the default is in app.config.ts
export PROFILE_NAME="..."                # asc profiles list
export SIGNING_IDENTITY="..."            # the whole string find-identity printed
```

`SIGNING_IDENTITY` includes the team id, for example `Apple Distribution: Example Ltd (ABCDE12345)`.

The app record is created once, with `asc apps create --name ... --bundle-id "$BUNDLE_ID" --sku ... --primary-locale en-US --platform IOS`. It is the one step that needs Apple ID authentication instead of the API key. The store copy for every locale lives in `apps/mobile/metadata/`, and `apps/mobile/scripts/apply-aso.sh` pushes it.

## Steps

Run from `apps/mobile`.

1. Bump `expo.ios.buildNumber` in `app.json` above the last uploaded build. Duplicates are rejected.

   ```bash
   asc builds list --app "$APP_ID" --limit 1 --output table
   ```

2. Regenerate the native project. `ios/` is generated and gitignored: every plist and entitlement comes from `app.json`, so edit that, not the Xcode project.

   ```bash
   npx expo prebuild --platform ios --clean
   ```

3. Fetch the provisioning profile if it is not in the local store, on a fresh machine or once it expires. Take its id from `asc profiles list --output table`.

   ```bash
   asc profiles download --id "$PROFILE_ID" --output /tmp/app.mobileprovision
   UUID=$(security cms -D -i /tmp/app.mobileprovision | plutil -extract UUID raw -)
   cp /tmp/app.mobileprovision \
     ~/Library/Developer/Xcode/UserData/Provisioning\ Profiles/$UUID.mobileprovision
   ```

4. Archive.

   ```bash
   xcodebuild archive \
     -workspace ios/Routly.xcworkspace \
     -scheme Routly \
     -configuration Release \
     -sdk iphoneos \
     -archivePath ios/release/Routly.xcarchive \
     DEVELOPMENT_TEAM="$TEAM_ID" \
     CODE_SIGN_STYLE=Manual \
     PROVISIONING_PROFILE_SPECIFIER="$PROFILE_NAME" \
     CODE_SIGN_IDENTITY="$SIGNING_IDENTITY" \
     -quiet
   ```

5. Verify the bundle flavour: `apps/mobile/scripts/check-demo-bundle.sh`. It reads the `BUILD_FLAVOUR` marker from the bundle, not the command that made it, and exits non-zero on a live build.

6. Export to an IPA and upload it. The destination is `export`, not `upload`, which needs an Apple ID in Xcode. `prebuild --clean` deletes `ios/release/`, so the options file is written each time.

   ```bash
   mkdir -p ios/release && cat > ios/release/ExportOptions.plist << PLIST
   <?xml version="1.0" encoding="UTF-8"?>
   <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
   <plist version="1.0">
   <dict>
     <key>method</key><string>app-store-connect</string>
     <key>teamID</key><string>$TEAM_ID</string>
     <key>destination</key><string>export</string>
     <key>signingStyle</key><string>manual</string>
     <key>provisioningProfiles</key>
     <dict><key>$BUNDLE_ID</key><string>$PROFILE_NAME</string></dict>
   </dict>
   </plist>
   PLIST

   xcodebuild -exportArchive \
     -archivePath ios/release/Routly.xcarchive \
     -exportPath ios/release/export \
     -exportOptionsPlist ios/release/ExportOptions.plist

   asc builds upload --app "$APP_ID" --ipa ios/release/export/Routly.ipa --platform IOS
   ```

7. Wait for processing, attach release notes, and check the build state reads `IN_BETA_TESTING`.

   ```bash
   asc builds wait --app "$APP_ID" --platform IOS --build-number "$BUILD_NUMBER" --timeout 25m
   BUILD_ID=$(asc builds info --app "$APP_ID" --latest --platform IOS --output json \
     | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['id'])")
   asc builds test-notes create --build-id "$BUILD_ID" --locale en-US --whats-new "..."
   asc testflight distribution view --build-id "$BUILD_ID"
   ```

   An internal group gets every build automatically; only external groups need `asc builds add-groups`.

## Demo versus live builds

`apps/mobile/.env.production` carries `EXPO_PUBLIC_DEMO=true`, so every production bundle opens on the seeded fleet unless overridden. A shell variable wins over the file: `EXPO_PUBLIC_DEMO=false xcodebuild archive` builds against a real backend. A live build must set `EXPO_PUBLIC_API_URL` (the fallback is localhost, unreachable from a device) and needs credentials in the review notes, since sign-up is disabled.

A demo build signs in automatically as the demo admin and sends nothing off the device except map tile requests.

## Troubleshooting

- Build not in TestFlight: `PROCESSING` means wait; external groups need explicit assignment, internal groups get every build automatically.
- `Failed to Use Accounts` on export: export to an IPA and upload with `asc`.
- `No Accounts: Add a new account in Accounts settings`: only reached with `CODE_SIGN_STYLE=Automatic`; use manual signing.
- An `asc` command prints its help text instead of running: a flag was renamed between major versions of the CLI. Check `asc <command> --help`.
- Demo opens on empty screens: run a Release build on the simulator and check `Documents/query-cache.json` in the app container (`xcrun simctl get_app_container <udid> "$BUNDLE_ID" data`). Empty `queries` means no query ever succeeded, which points at an exception before `fetch`, not at the demo flag. `console.log` is not visible in a release build.
- `pod install` encoding error: prefix with `LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8`.
- "The project 'Pods' is damaged" after adding or removing a pod: a UUID collision between a Swift package and the Pods project; dropping the newly added pod resolves it.
- Archive fails naming `transformFile`: read the real error below the stack trace, usually a module named in `babel.config.js` missing from `apps/mobile/package.json`.

## Source files

- `apps/mobile/app.json`
- `apps/mobile/.env.production`
- `apps/mobile/scripts/apply-aso.sh`
- `apps/mobile/scripts/build-icons.mjs`
- `apps/mobile/scripts/check-demo-bundle.sh`
- `apps/mobile/metadata/`

## Related

- [Mobile setup](./setup.md)
- [Releasing](../development/releasing.md)
