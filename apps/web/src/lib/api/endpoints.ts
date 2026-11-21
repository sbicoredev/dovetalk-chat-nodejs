/** Used when `NEXT_PUBLIC_API_URL` is not set: the API through this app's own `/api` proxy. */
export const DEFAULT_API_URL = "/api";
/** Used when `NEXT_PUBLIC_WS_URL` is not set and the API URL is a path: the API's default port. */
export const DEFAULT_WS_URL = "http://localhost:3001";

export interface Endpoints {
  /** Where REST calls go: absolute ("http://localhost:3001") or a path on this site ("/api"). */
  apiUrl: string;
  /** Where the socket connects. Always absolute. */
  wsUrl: string;
}

/**
 * Works out where the backend is, from `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_WS_URL`.
 *
 * With no API URL the app uses `/api` (the web server's proxy to the API, see `next.config.mjs`)
 * and, for the socket, the API's default address, http://localhost:3001. That matches
 * `pnpm dev`, so a local checkout works with no web env file at all.
 *
 * REST can go through a proxy on the web app's own origin (`NEXT_PUBLIC_API_URL=/api`, with a
 * Next.js rewrite), which keeps the refresh cookie first-party. The socket cannot: it connects
 * straight to the API, so with a relative API URL its address has to be known. Without an
 * explicit `NEXT_PUBLIC_WS_URL` the default above is used.
 */
export function resolveEndpoints(apiUrl: string, wsUrl: string): Endpoints {
  const api = apiUrl.trim() || DEFAULT_API_URL;
  const ws = wsUrl.trim();
  if (ws) {
    return { apiUrl: api, wsUrl: ws };
  }
  if (api.startsWith("/")) {
    return { apiUrl: api, wsUrl: DEFAULT_WS_URL };
  }
  return { apiUrl: api, wsUrl: new URL(api).origin };
}
