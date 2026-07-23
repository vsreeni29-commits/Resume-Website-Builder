import { NextResponse } from "next/server";

/**
 * Digital Asset Links for the Android Trusted Web Activity, served at
 * /.well-known/assetlinks.json (rewritten in next.config.mjs).
 *
 * Configure via env once the Android signing key exists:
 * - ANDROID_PACKAGE_NAME   e.g. dev.compactcv.app
 * - ANDROID_CERT_SHA256    colon-separated SHA-256 fingerprint(s) of the
 *   signing certificate(s), comma-separated for multiple (upload key +
 *   Play App Signing key). See docs/ANDROID-TWA.md.
 */
export function GET() {
  const packageName = process.env.ANDROID_PACKAGE_NAME;
  const fingerprints = (process.env.ANDROID_CERT_SHA256 ?? "")
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean);

  if (!packageName || fingerprints.length === 0) {
    return NextResponse.json([], {
      headers: { "Cache-Control": "public, max-age=300" },
    });
  }

  return NextResponse.json(
    [
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: packageName,
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ],
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
