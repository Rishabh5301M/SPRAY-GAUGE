"use client";

import { useEffect, useState } from "react";

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: string, listener: () => void) => void;
}

/**
 * Requests a Screen Wake Lock while `active` is true so the farmer's screen
 * stays awake during field spraying. Gracefully no-ops if unsupported.
 */
export function useWakeLock(active: boolean) {
  const [supported, setSupported] = useState(false);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    const isSupported =
      typeof navigator !== "undefined" &&
      "wakeLock" in navigator &&
      typeof (navigator as unknown as { wakeLock?: { request?: unknown } }).wakeLock?.request ===
        "function";
    setSupported(isSupported);
    if (!isSupported || !active) {
      setLocked(false);
      return;
    }

    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;

    const requestLock = async () => {
      try {
        const wl = (navigator as unknown as {
          wakeLock: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
        }).wakeLock;
        const acquired = await wl.request("screen");
        if (cancelled) {
          acquired.release().catch(() => {});
          return;
        }
        sentinel = acquired;
        setLocked(true);
        acquired.addEventListener?.("release", () => {
          if (!cancelled) setLocked(false);
        });
      } catch {
        if (!cancelled) setLocked(false);
      }
    };

    requestLock();

    const handleVisibility = () => {
      if (document.visibilityState === "visible" && active && !cancelled) {
        requestLock();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibility);
      if (sentinel && !sentinel.released) {
        sentinel.release().catch(() => {});
      }
      setLocked(false);
    };
  }, [active]);

  return { supported, locked };
}
