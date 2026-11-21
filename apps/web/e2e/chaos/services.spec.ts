import { expect, test as it, type Page, test } from "@playwright/test";

import { befriend, messageRow, newPerson, newSession, sendFromUi, signUp } from "../support";
import {
  control,
  liveness,
  restoreAll,
  type Service,
  waitUntilNotReady,
  waitUntilReady,
} from "./control";

const OFFLINE_BANNER = /Trying to reconnect/u;
const LOGIN_URL = /\/login/u;
const PRIYA = /Priya Anand/u;

// These tests stop and start the stack's services, so they cannot overlap, and each one leaves the
// stack as it found it (also when it fails).
test.describe.configure({ mode: "serial" });

test.beforeEach(async ({ request }) => {
  restoreAll();
  await waitUntilReady(request);
});

test.afterEach(async ({ request }) => {
  restoreAll();
  await waitUntilReady(request);
});

async function writeWithoutWaiting(page: Page, text: string) {
  await page.getByLabel("Message", { exact: true }).fill(text);
  await page.getByRole("button", { name: "Send message" }).click();
}

/** Two people with a chat, both signed in and looking at it. */
async function twoPeopleChatting(
  browser: Parameters<typeof newSession>[0],
  request: Parameters<typeof signUp>[0],
) {
  const alice = newPerson("Alice");
  const bob = newPerson("Bob");
  const aliceToken = await signUp(request, alice);
  await signUp(request, bob);
  const chatId = await befriend(request, aliceToken, bob);
  const alicePage = await newSession(browser, alice);
  const bobPage = await newSession(browser, bob);
  await alicePage.goto(`/chat/${chatId}`);
  await sendFromUi(alicePage, "all is well");
  await bobPage.locator(`a[href="/chat/${chatId}"]`).click();
  await expect(messageRow(bobPage, "all is well")).toBeVisible();
  return { alice, bob, alicePage, bobPage, aliceToken, chatId };
}

/** Both people keep chatting live, in both directions, with no reload. */
async function expectLiveChat(alicePage: Page, bobPage: Page, tag: string) {
  await sendFromUi(alicePage, `alice ${tag}`);
  await expect(messageRow(bobPage, `alice ${tag}`)).toHaveCount(1);
  await sendFromUi(bobPage, `bob ${tag}`);
  await expect(messageRow(alicePage, `bob ${tag}`)).toHaveCount(1);
}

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

test.describe("a dependency goes down under a running API", () => {
  for (const service of ["redis", "postgres"] as const satisfies Service[]) {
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
  }
});

test.describe("the worker dies", () => {
  it("a bot's reply that was pending is still delivered once a worker is back (docs/edge-cases.md #76)", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Try the demo" }).click();
    await page.getByRole("link", { name: PRIYA }).first().click();
    const rows = page.getByRole("main").locator('[id^="msg-"]');
    await expect(rows.first()).toBeVisible();
    const before = await rows.count();

    await sendFromUi(page, "are you still there?");
    // The reply is a delayed job in Redis, due in about 2.4 s. Kill the worker before it runs.
    control("kill", "worker");
    await expect(rows).toHaveCount(before + 1);
    // Wait until the reply would long have been due. Nothing answers, since nobody is working.
    await page.waitForTimeout(6000);
    await expect(rows).toHaveCount(before + 1);

    // A new worker takes the job over. The reply arrives once, and the person did not have to do anything.
    control("start", "worker");
    await expect(rows).toHaveCount(before + 2, { timeout: 90_000 });
    await page.waitForTimeout(4000);
    await expect(rows).toHaveCount(before + 2);
  });
});

test.describe("file storage goes down", () => {
  it("an upload fails cleanly, chat keeps working, and attaching works again once storage is back", async ({
    browser,
    request,
  }) => {
    const { alicePage, bobPage } = await twoPeopleChatting(browser, request);
    const file = {
      name: "notes.bin",
      mimeType: "application/octet-stream",
      buffer: Buffer.alloc(200_000, 7),
    };

    control("kill", "s3");
    await alicePage.getByLabel("Choose a file to attach").setInputFiles(file);
    // The person is told, and the composer goes back to normal: nothing is left "preparing" or attached.
    await expect(alicePage.getByText("Try again in a moment")).toBeVisible({ timeout: 60_000 });
    await expect(alicePage.getByText("Preparing attachment…")).toBeHidden();
    await expect(alicePage.getByRole("button", { name: "Remove attachment" })).toHaveCount(0);

    // Text messages do not need storage.
    await expectLiveChat(alicePage, bobPage, "while storage is down");

    control("start", "s3");
    await alicePage.getByLabel("Choose a file to attach").setInputFiles(file);
    await expect(alicePage.getByRole("button", { name: "Remove attachment" })).toBeVisible({
      timeout: 60_000,
    });
    await alicePage.getByRole("button", { name: "Send message" }).click();
    await expect(bobPage.getByRole("link", { name: "Download notes.bin" })).toHaveCount(1);
  });
});
