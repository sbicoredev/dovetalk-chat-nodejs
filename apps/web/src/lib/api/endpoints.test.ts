import { describe, expect, it } from "vitest";

import { DEFAULT_API_URL, DEFAULT_WS_URL, resolveEndpoints } from "./endpoints";

describe("resolveEndpoints", () => {
  it("defaults to the /api proxy and the API's default socket address", () => {
    expect(resolveEndpoints("", "")).toEqual({ apiUrl: DEFAULT_API_URL, wsUrl: DEFAULT_WS_URL });
    expect(resolveEndpoints("  ", "  ")).toEqual({
      apiUrl: DEFAULT_API_URL,
      wsUrl: DEFAULT_WS_URL,
    });
  });

  it("still takes an explicit socket URL when the API URL is left out", () => {
    expect(resolveEndpoints("", "https://ws.test")).toEqual({
      apiUrl: DEFAULT_API_URL,
      wsUrl: "https://ws.test",
    });
  });

  it("takes the socket from the origin of an absolute API URL", () => {
    expect(resolveEndpoints("http://localhost:3001/v1", "")).toEqual({
      apiUrl: "http://localhost:3001/v1",
      wsUrl: "http://localhost:3001",
    });
  });

  it("prefers an explicit socket URL", () => {
    expect(resolveEndpoints("http://api.test", "https://ws.test")).toEqual({
      apiUrl: "http://api.test",
      wsUrl: "https://ws.test",
    });
  });

  it("falls back to the default socket address when the API is a path on this site", () => {
    expect(resolveEndpoints("/api", "http://localhost:3001")).toEqual({
      apiUrl: "/api",
      wsUrl: "http://localhost:3001",
    });
    expect(resolveEndpoints("/api", "")).toEqual({ apiUrl: "/api", wsUrl: DEFAULT_WS_URL });
  });
});
