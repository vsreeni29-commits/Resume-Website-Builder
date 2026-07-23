import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/providers";
import { ServiceWorkerRegistration } from "@/components/ServiceWorkerRegistration";
import { BASE_PATH } from "@/lib/nav";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "CompactCV — intelligent, ATS-friendly resume builder", template: "%s · CompactCV" },
  description:
    "Build a Master Career Profile once, then craft beautiful, compact, ATS-friendly resume variants for every role — with honest fitting, live preview and true-text PDF export.",
  // Explicit manifest href: Next.js does NOT prepend basePath to the
  // auto-generated manifest <link>, which would 404 under a GitHub Pages
  // sub-path and break PWA/TWA discovery. "" in the server edition.
  manifest: `${BASE_PATH}/manifest.webmanifest`,
  icons: {
    icon: [
      { url: `${BASE_PATH}/icons/icon-192.png`, sizes: "192x192", type: "image/png" },
      { url: `${BASE_PATH}/icons/icon-512.png`, sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: `${BASE_PATH}/icons/icon-192.png`, sizes: "192x192", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1d60f1",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans">
        <Providers>{children}</Providers>
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
