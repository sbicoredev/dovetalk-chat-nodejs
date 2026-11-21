import path from "node:path";
import { fileURLToPath } from "node:url";

// Where the API is, as seen from the web server (not from the browser). Used when the browser
// calls the API through this app's own /api path, which is the default (NEXT_PUBLIC_API_URL unset
// means "/api"). Without API_PROXY_TARGET it is the API's default address, http://localhost:3001.
// Read at build time: the rewrite is baked into the build, so change it with a rebuild.
const apiUrl = process.env.NEXT_PUBLIC_API_URL?.trim() || "/api";
const apiProxyTarget =
  process.env.API_PROXY_TARGET?.trim().replace(/\/+$/u, "") ||
  (apiUrl.startsWith("/") ? "http://localhost:3001" : undefined);

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@dovetalk/contracts"],

  // A self-contained server for the Docker image (`NEXT_STANDALONE=1`). It lives in a monorepo,
  // so the files it needs are traced from the repository root.
  ...(process.env.NEXT_STANDALONE === "1"
    ? {
        output: "standalone",
        outputFileTracingRoot: path.join(path.dirname(fileURLToPath(import.meta.url)), "../.."),
      }
    : {}),

  // Serves the API under this app's own origin: /api/auth/refresh reaches the API's
  // /auth/refresh. The refresh cookie then belongs to the same site as the page, so browsers
  // that block third-party cookies still send it. (The socket cannot go through here: it
  // connects to the API directly, with the access token. See NEXT_PUBLIC_WS_URL.)
  async rewrites() {
    return apiProxyTarget
      ? [{ source: "/api/:path*", destination: `${apiProxyTarget}/:path*` }]
      : [];
  },
};

export default nextConfig;
