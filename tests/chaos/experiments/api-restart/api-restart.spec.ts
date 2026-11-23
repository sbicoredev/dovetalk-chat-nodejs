import { expect, test as it, test } from "@playwright/test";

import { messageRow } from "../../../e2e/support";
import { control, waitUntilReady } from "../../support/control";
import {
  expectLiveChat,
  guardStack,
  LOGIN_URL,
  OFFLINE_BANNER,
  twoPeopleChatting,
  writeWithoutWaiting,
} from "../../support/stack";

guardStack();

test.describe("the API restarts while people are chatting", () => {
  for (const how of ["stop", "kill"] as const) {
    const what = how === "stop" ? "is shut down politely (SIGTERM)" : "crashes (SIGKILL)";
    it(`it ${what}: clients reconnect by themselves, nobody is signed out, chat is live again`, async ({
      browser,
      request,
    }) => {
      const { alicePage, bobPage } = await twoPeopleChatting(browser, request);

      control(how, "api");
      // The socket drops at once, and the page says so.
      await expect(bobPage.getByText(OFFLINE_BANNER)).toBeVisible({ timeout: 30_000 });

      control("start", "api");
      await waitUntilReady(request);
      await expect(bobPage.getByText(OFFLINE_BANNER)).toBeHidden({ timeout: 60_000 });
      await expect(alicePage.getByText(OFFLINE_BANNER)).toBeHidden({ timeout: 60_000 });

      // Nobody had to sign in again: the access tokens in the pages are still good.
      await expectLiveChat(alicePage, bobPage, how);
      await expect(alicePage).not.toHaveURL(LOGIN_URL);
      await expect(bobPage).not.toHaveURL(LOGIN_URL);
      // What was said before the outage is still there, once.
      await expect(messageRow(bobPage, "all is well")).toHaveCount(1);
    });
  }
});

// When the connection comes back the app refetches every query. A message that could not be sent
// during the outage lives only on this screen, marked "Not sent" with a Retry button, and has to
// survive that refetch (`withUnsent` in lib/queries/cache.ts, used by useMessages).
test.describe("a message that could not be sent because the API was down", () => {
  it("is still on screen, marked as not sent, after the connection comes back", async ({
    browser,
    request,
  }) => {
    const { alicePage, bobPage } = await twoPeopleChatting(browser, request);

    control("kill", "api");
    await expect(bobPage.getByText(OFFLINE_BANNER)).toBeVisible({ timeout: 30_000 });
    await writeWithoutWaiting(alicePage, "written during the outage");
    await expect(alicePage.getByText("Not sent.")).toBeVisible();

    control("start", "api");
    await waitUntilReady(request);
    await expect(alicePage.getByText(OFFLINE_BANNER)).toBeHidden({ timeout: 60_000 });

    // Still there, still retryable, and Retry delivers it once.
    await expect(messageRow(alicePage, "written during the outage")).toHaveCount(1, {
      timeout: 10_000,
    });
    await alicePage.getByRole("button", { name: "Retry" }).click({ timeout: 10_000 });
    await expect(messageRow(bobPage, "written during the outage")).toHaveCount(1);
  });
});
