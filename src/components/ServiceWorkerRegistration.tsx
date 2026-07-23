"use client";

import { useEffect } from "react";
import { BASE_PATH } from "@/lib/nav";

/** Registers the offline service worker (PWA/TWA installability). */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register(`${BASE_PATH}/sw.js`).catch(() => {
        // Non-fatal: the app works fully without the service worker.
      });
    }
  }, []);
  return null;
}
