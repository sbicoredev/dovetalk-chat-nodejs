import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

import { type APIRequestContext, expect } from "@playwright/test";

/** The parts of the stack a chaos test may stop, kill and start again. */
export type Service = "api" | "worker" | "postgres" | "redis" | "s3";
export const SERVICES: Service[] = ["postgres", "redis", "s3", "api", "worker"];

type Action = "stop" | "kill" | "start";

// Playwright runs from apps/web, so the repository's Compose file is two folders up. Set Compose's
// own COMPOSE_FILE to use another one.
const COMPOSE_FILE = resolve(process.cwd(), "../../docker-compose.yml");

/**
 * Stops, kills or starts one service of the stack.
 *
 * - `stop` is a polite shutdown (SIGTERM, then wait), the way a deploy ends an instance.
 * - `kill` is a crash: SIGKILL, no goodbye, nothing flushed.
 * - `start` brings it back. Starting a service that is already running does nothing.
 *
 * By default this drives Docker Compose (`docker compose kill|stop|start <service>`), which is what
 * the CI job and a local `docker compose --profile app up` use. To run the same tests against a
 * stack started another way, point CHAOS_CMD at an executable. It is called as
 * `$CHAOS_CMD <stop|kill|start> <service>` and must return when the action is done.
 */
export function control(action: Action, service: Service): void {
  const custom = process.env.CHAOS_CMD;
  const run = (file: string, args: string[]) =>
    execFileSync(file, args, { stdio: "pipe", timeout: 120_000 });
  if (custom) {
    run(custom, [action, service]);
    return;
  }
  const project = process.env.COMPOSE_PROJECT_NAME ?? "dovetalk";
  const compose = [
    "compose",
    "-p",
    project,
    ...(process.env.COMPOSE_FILE ? [] : ["-f", COMPOSE_FILE]),
  ];
  run(
    "docker",
    action === "kill"
      ? [...compose, "kill", "-s", "SIGKILL", service]
      : [...compose, action, service],
  );
}

/** Starts everything that might still be down, so a failed test does not break the next one. */
export function restoreAll(): void {
  for (const service of SERVICES) {
    control("start", service);
  }
}

/** The API's own health endpoints, reached the way the browser reaches the API: through the web app. */
export async function readiness(request: APIRequestContext): Promise<number> {
  try {
    return (await request.get("/api/health/ready", { timeout: 5000 })).status();
  } catch {
    return 0;
  }
}

export async function liveness(request: APIRequestContext): Promise<{ uptimeSeconds: number }> {
  const response = await request.get("/api/health/live", { timeout: 5000 });
  expect(response.status()).toBe(200);
  return (await response.json()) as { uptimeSeconds: number };
}

/** Waits for the API to say it is ready for traffic (Postgres and Redis both answer). */
export async function waitUntilReady(request: APIRequestContext, timeout = 90_000): Promise<void> {
  await expect.poll(() => readiness(request), { timeout, intervals: [500, 1000, 2000] }).toBe(200);
}

/** Waits for the API to say it is NOT ready (or not to answer at all). */
export async function waitUntilNotReady(
  request: APIRequestContext,
  timeout = 30_000,
): Promise<void> {
  await expect
    .poll(async () => (await readiness(request)) !== 200, { timeout, intervals: [250, 500, 1000] })
    .toBe(true);
}
