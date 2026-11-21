import { UPLOAD_LIMIT_BYTES } from "@dovetalk/contracts";

import { createSessionManager, type SessionManager } from "@/lib/auth/session-manager";
import { getToken, useSession } from "@/lib/stores/session";

import type { Api, RealtimeClient } from "./api";
import { resolveEndpoints } from "./endpoints";
import { createHttpApi } from "./http";
import { createSocketRealtime } from "./socket";

/**
 * Where the backend is, from environment variables (see apps/web/.env.example). They are read
 * when the app is built, not when it starts. Both are optional:
 *   NEXT_PUBLIC_API_URL  where REST calls go: the API's URL, or a path on this site. Defaults to
 *                        "/api", the web app's own proxy to the API.
 *   NEXT_PUBLIC_WS_URL   where the socket connects. Defaults to http://localhost:3001 when the
 *                        API URL is a path, and to the API URL's origin when it is a full URL.
 */
const API_URL = process.env.NEXT_PUBLIC_API_URL?.trim() || "";
const WS_URL = process.env.NEXT_PUBLIC_WS_URL?.trim() || "";

/** Largest file the backend will take, used to reject uploads before sending them. */
export const uploadLimitBytes = UPLOAD_LIMIT_BYTES;

export interface Backend {
  api: Api;
  realtime: RealtimeClient;
  /** Keeps the person signed in: restores the session, renews the access token. */
  session: SessionManager;
}

let backend: Backend | null = null;

export function getBackend(): Backend {
  if (backend) {
    return backend;
  }
  // The Api is built with the session manager's `refresh`, and the manager needs the Api to call
  // it: `getApi` closes that loop, and is only called once a request has been made.
  const session = createSessionManager({ getApi: () => getBackend().api });
  const endpoints = resolveEndpoints(API_URL, WS_URL);
  backend = {
    api: createHttpApi({
      baseUrl: endpoints.apiUrl,
      getToken,
      refreshSession: session.refresh,
      onUnauthorized: () => useSession.getState().clear(),
    }),
    realtime: createSocketRealtime({
      url: endpoints.wsUrl,
      getToken,
      refreshToken: session.refresh,
    }),
    session,
  };
  return backend;
}
