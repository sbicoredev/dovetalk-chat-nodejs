import { expect, test as it, test } from "@playwright/test";

import { messageRow, newPerson, newSession, signUp } from "../../e2e/support";
import { control, liveness, type Service, waitUntilNotReady, waitUntilReady } from "./control";
import { expectLiveChat, LOGIN_URL, twoPeopleChatting, writeWithoutWaiting } from "./stack";

/** One dependency is killed under a running API. The same checks hold for each of them. */
export function describeDependencyOutage(service: Extract<Service, "redis" | "postgres">) {
  test.describe("a dependency goes down under a running API", () => {
    it(`${service} is killed: the API stays alive, reports not ready, and recovers without a restart`, async ({
      browser,
      request,
    }) => {
      const { alicePage, bobPage } = await twoPeopleChatting(browser, request);
      const before = await liveness(request);

      control("kill", service);
      await waitUntilNotReady(request);
      // Liveness never looks at dependencies, and the process did not crash (docs/edge-cases.md
      // #32: a dropped connection must not take Node down).
      const during = await liveness(request);
      expect(during.uptimeSeconds).toBeGreaterThanOrEqual(before.uptimeSeconds);

      // A send in the middle of the outage ends in an answer, never a hang: shown as sent or marked.
      await writeWithoutWaiting(alicePage, `during ${service} outage`);
      const outcome = await Promise.race([
        alicePage
          .getByText("Not sent.")
          .waitFor({ timeout: 60_000 })
          .then(() => "not-sent"),
        messageRow(alicePage, `during ${service} outage`)
          .filter({ hasNotText: "Sending" })
          .waitFor({ timeout: 60_000 })
          .then(() => "sent"),
      ]);
      // What happened is the dependency's business (Redis only carries announcements, so a send
      // still works without it; Postgres holds the messages, so it cannot). What must hold either
      // way is that the screen does not lie.
      console.log(`[chaos] ${service} down: a send ended as "${outcome}"`);

      control("start", service);
      await waitUntilReady(request);
      const after = await liveness(request);
      expect(after.uptimeSeconds).toBeGreaterThanOrEqual(during.uptimeSeconds);

      await expectLiveChat(alicePage, bobPage, `after ${service}`);

      // The screen did not lie: a send that looked sent is stored, and one that looked refused is not.
      // (A message announced while Redis was down is lost as an event, and shows up on a reload.
      // docs/edge-cases.md #67.)
      await bobPage.reload();
      await expect(messageRow(bobPage, `alice after ${service}`)).toHaveCount(1);
      await expect(messageRow(bobPage, `during ${service} outage`)).toHaveCount(
        outcome === "sent" ? 1 : 0,
      );

      // New people can still sign up and sign in.
      const carol = newPerson("Carol");
      await signUp(request, carol);
      const carolPage = await newSession(browser, carol);
      await expect(carolPage).not.toHaveURL(LOGIN_URL);
    });
  });
}
