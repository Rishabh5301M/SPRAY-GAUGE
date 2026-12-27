export const REQUIRED_OFFLINE_ROUTES = ["/", "/nozzle", "/pace", "/field", "/mix"] as const;

export interface OfflineCacheReport {
  supported: boolean;
  allCached: boolean;
  cachedRoutes: string[];
  missingRoutes: string[];
  cacheNames: string[];
}

/**
 * Checks whether SprayGauge's required routes are ACTUALLY present in CacheStorage.
 * UI should only claim offline availability when `allCached === true`.
 */
export async function verifyOfflineCache(): Promise<OfflineCacheReport> {
  if (typeof window === "undefined" || !("caches" in window)) {
    return {
      supported: false,
      allCached: false,
      cachedRoutes: [],
      missingRoutes: [...REQUIRED_OFFLINE_ROUTES],
      cacheNames: [],
    };
  }

  try {
    const keys = await window.caches.keys();
    const sprayCaches = keys.filter((k) => k.startsWith("spray-gauge-"));
    const cachedRoutes: string[] = [];
    const missingRoutes: string[] = [];

    for (const route of REQUIRED_OFFLINE_ROUTES) {
      let found = false;
      for (const name of sprayCaches) {
        const cache = await window.caches.open(name);
        const match = await cache.match(route);
        if (match) {
          found = true;
          break;
        }
      }
      if (found) cachedRoutes.push(route);
      else missingRoutes.push(route);
    }

    return {
      supported: true,
      allCached: missingRoutes.length === 0,
      cachedRoutes,
      missingRoutes,
      cacheNames: sprayCaches,
    };
  } catch {
    return {
      supported: true,
      allCached: false,
      cachedRoutes: [],
      missingRoutes: [...REQUIRED_OFFLINE_ROUTES],
      cacheNames: [],
    };
  }
}
