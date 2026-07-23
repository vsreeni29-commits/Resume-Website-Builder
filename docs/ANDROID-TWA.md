# Android app (Trusted Web Activity) — APK build guide

CompactCV ships as a TWA: a genuine, Play-Store-publishable Android app that
renders the deployed website full-screen in Chrome's engine. The repo already
contains everything the app side needs:

- Web app manifest (`/manifest.webmanifest` via `src/app/manifest.ts`)
- Any + maskable icons (`public/icons/`)
- Offline service worker + fallback page (`public/sw.js`, `public/offline.html`)
- Digital Asset Links endpoint (`/.well-known/assetlinks.json`, env-configured)
- Bubblewrap config template (`android/twa-manifest.template.json`)

## Prerequisite: the website must be live on HTTPS first

A TWA is cryptographically bound to a domain — the APK cannot be finalized
before deployment. Deploy per README (Docker image on Railway/Render/Fly/etc.),
note your domain, and verify these URLs respond:

- `https://YOUR_DOMAIN/manifest.webmanifest`
- `https://YOUR_DOMAIN/icons/icon-512.png`
- `https://YOUR_DOMAIN/.well-known/assetlinks.json` (returns `[]` until step 4)

## 1. Install Bubblewrap

```bash
npm i -g @bubblewrap/cli
bubblewrap doctor        # offers to download a JDK + Android SDK automatically
```

## 2. Initialize the Android project

```bash
mkdir compactcv-android && cd compactcv-android
bubblewrap init --manifest https://YOUR_DOMAIN/manifest.webmanifest
```

Accept the defaults it reads from the manifest (name, colours, icons). Choose a
package id you'll keep forever, e.g. `dev.compactcv.app` — it cannot change
after the first Play upload. (Alternatively copy
`android/twa-manifest.template.json` to `twa-manifest.json` and edit
`YOUR_DOMAIN`.)

## 3. Create the signing key and build

```bash
# Bubblewrap offers to create the keystore during build; or create it yourself:
keytool -genkeypair -v -keystore compactcv-release.keystore -alias compactcv \
  -keyalg RSA -keysize 2048 -validity 10000

bubblewrap build
```

Outputs:
- `app-release-signed.apk` — installable APK (sideload/testing)
- `app-release-bundle.aab` — what you actually upload to the Play Store

**Back up the keystore and its passwords.** Losing it means you can never
update the app.

## 4. Publish the asset links (removes the browser URL bar)

Get your signing certificate fingerprint:

```bash
keytool -list -v -keystore compactcv-release.keystore -alias compactcv | grep SHA256
```

Set these environment variables on the **web** deployment and restart:

```bash
ANDROID_PACKAGE_NAME=dev.compactcv.app
ANDROID_CERT_SHA256=AA:BB:CC:...   # comma-separate multiple fingerprints
```

`https://YOUR_DOMAIN/.well-known/assetlinks.json` now returns the statement
binding your domain to the APK. Verify with:
<https://developer.android.com/training/app-links/verify-android-applinks>

> **Play App Signing note:** if you enrol in Play App Signing (recommended),
> Google re-signs releases with its own key. Add **Google's** SHA-256 (Play
> Console → Setup → App integrity) to `ANDROID_CERT_SHA256` alongside your
> upload key's — that's why the variable accepts a comma-separated list.

## 5. Play Store submission

1. Play Console → create app → upload the `.aab` to Internal testing.
2. Complete the listing (icons/screenshots), Data Safety form (CompactCV
   stores account + resume data server-side; export/delete are built in —
   see `docs/SECURITY.md`), and content rating.
3. Promote Internal testing → Production when satisfied.

## Updating the app

Web changes ship instantly — the TWA always shows the live site; no store
release needed. Rebuild and re-upload only when the wrapper itself changes
(icons, name, colours, package config): bump `appVersionCode`/`appVersionName`
in `twa-manifest.json`, `bubblewrap build`, upload the new `.aab`.

## Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| Browser URL bar shows inside the app | Asset links not verified: wrong fingerprint, missing Play App Signing key, env vars not set, or `assetlinks.json` unreachable. |
| `bubblewrap doctor` fails | Let it install its own JDK 17 + Android SDK; don't mix with system installs. |
| Play rejects upload | `.apk` uploaded instead of `.aab`, or `appVersionCode` not incremented. |
| Blank screen offline | Expected: the offline fallback page renders; full offline mode is out of scope for a server-backed app. |
