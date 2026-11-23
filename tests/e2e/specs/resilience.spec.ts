import { expect, test as it, type Page, type Route, test } from "@playwright/test";

import { befriend, messageRow, newPerson, newSession, sendFromUi, signUp } from "../support";

const OFFLINE_BANNER = /Trying to reconnect/u;
const SEND_URL = /\/api\/chats\/[^/]+\/messages$/u;

/** Sends the message box's text and does not wait for it to be confirmed. */
async function writeWithoutWaiting(page: Page, text: string) {
  await page.getByLabel("Message", { exact: true }).fill(text);
  await page.getByRole("button", { name: "Send message" }).click();
}

/** Calls `handle` for the first sends only, then lets everything through. */
async function interceptSends(page: Page, times: number, handle: (route: Route) => Promise<void>) {
  let seen = 0;
  await page.route(SEND_URL, async (route) => {
    if (route.request().method() === "POST" && seen < times) {
      seen += 1;
      await handle(route);
      return;
    }
    await route.continue();
  });
}

/** How many times a text appears in everything the API returns for a chat (from the sender's side). */
async function timesStored(page: Page, token: string, chatId: string, text: string) {
  const response = await page.request.get(`/api/chats/${chatId}/messages?limit=100`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(response.ok(), await response.text()).toBe(true);
  return (await response.text()).split(text).length - 1;
}

async function twoPeopleInAChat(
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
  await sendFromUi(alicePage, "first message");
  await bobPage.locator(`a[href="/chat/${chatId}"]`).click();
  await expect(messageRow(bobPage, "first message")).toBeVisible();
  return { alicePage, bobPage, aliceToken, chatId };
}

test.describe("when the network fails", () => {
  it("a person who was offline sees what they missed as soon as they are back, without a reload", async ({
    browser,
    request,
  }) => {
    // The browser notices a dead connection only when the socket's ping times out (about 45 s).
    it.setTimeout(150_000);
    const { alicePage, bobPage } = await twoPeopleInAChat(browser, request);

    await bobPage.context().setOffline(true);
    await expect(bobPage.getByText(OFFLINE_BANNER)).toBeVisible({ timeout: 60_000 });

    // Nothing is stored or replayed for a client that is away (docs/edge-cases.md #67): the
    // repair is that the client refetches when it reconnects.
    await sendFromUi(alicePage, "sent while you were away");
    await sendFromUi(alicePage, "and another one");
    await expect(messageRow(bobPage, "sent while you were away")).toHaveCount(0);

    await bobPage.context().setOffline(false);
    await expect(bobPage.getByText(OFFLINE_BANNER)).toBeHidden({ timeout: 30_000 });
    await expect(messageRow(bobPage, "sent while you were away")).toBeVisible();
    await expect(messageRow(bobPage, "and another one")).toBeVisible();
    // Each one exactly once, in the order they were written.
    const texts = await bobPage
      .getByRole("main")
      .locator('[id^="msg-"] p.whitespace-pre-wrap')
      .allTextContents();
    expect(texts).toEqual(["first message", "sent while you were away", "and another one"]);

    // And it is live again: no reload needed for the next one.
    await sendFromUi(alicePage, "live again");
    await expect(messageRow(bobPage, "live again")).toBeVisible();
  });

  it("a message written offline waits, and is sent by itself, once, when the network is back", async ({
    browser,
    request,
  }) => {
    const { alicePage, bobPage } = await twoPeopleInAChat(browser, request);

    // A paused send is not a failure: it shows as sending and nobody gets it yet.
    await bobPage.context().setOffline(true);
    await writeWithoutWaiting(bobPage, "written offline");
    await expect(messageRow(bobPage, "written offline")).toContainText("Sending");
    await expect(bobPage.getByText("Not sent.")).toHaveCount(0);
    await expect(messageRow(alicePage, "written offline")).toHaveCount(0);

    // Back online it goes out without anyone pressing anything, and arrives once.
    await bobPage.context().setOffline(false);
    await expect(messageRow(alicePage, "written offline")).toHaveCount(1, { timeout: 30_000 });
    await expect(messageRow(bobPage, "written offline")).not.toContainText("Sending");
    await expect(bobPage.getByText("Not sent.")).toHaveCount(0);
    await expect(messageRow(alicePage, "written offline")).toHaveCount(1);
  });

  it("a send the server refused is shown as not sent, and Retry delivers it", async ({
    browser,
    request,
  }) => {
    const { alicePage, bobPage, aliceToken, chatId } = await twoPeopleInAChat(browser, request);

    await interceptSends(alicePage, 1, (route) =>
      route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ code: "UNAVAILABLE", message: "try again" }),
      }),
    );
    await writeWithoutWaiting(alicePage, "after a 503");
    await expect(alicePage.getByText("Not sent.")).toBeVisible();
    await expect(messageRow(bobPage, "after a 503")).toHaveCount(0);

    await alicePage.getByRole("button", { name: "Retry" }).click();
    await expect(alicePage.getByText("Not sent.")).toBeHidden();
    await expect(messageRow(bobPage, "after a 503")).toHaveCount(1);
    expect(await timesStored(alicePage, aliceToken, chatId, "after a 503")).toBe(1);
  });

  it("when the answer is lost after the server stored the message, both people have exactly one copy, also after a reload", async ({
    browser,
    request,
  }) => {
    const { alicePage, bobPage, aliceToken, chatId } = await twoPeopleInAChat(browser, request);

    // The request reaches the API and is saved, but the browser never hears back. What Alice's
    // bubble looks like afterwards depends on a race (see the known bug below), so this test
    // checks only what must hold either way: nothing is lost and nothing is doubled.
    await interceptSends(alicePage, 1, async (route) => {
      await route.fetch();
      await route.abort("connectionreset");
    });
    await writeWithoutWaiting(alicePage, "stored but unconfirmed");
    await expect(messageRow(bobPage, "stored but unconfirmed")).toHaveCount(1);
    await expect(messageRow(alicePage, "stored but unconfirmed")).not.toContainText("Sending");
    await expect(messageRow(alicePage, "stored but unconfirmed")).toHaveCount(1);
    expect(await timesStored(alicePage, aliceToken, chatId, "stored but unconfirmed")).toBe(1);

    await alicePage.reload();
    await expect(messageRow(alicePage, "stored but unconfirmed")).toHaveCount(1);
    await expect(alicePage.getByText("Not sent.")).toHaveCount(0);
    await bobPage.reload();
    await expect(messageRow(bobPage, "stored but unconfirmed")).toHaveCount(1);
  });

  // The server's announcement of a message (`message:new`, same clientId) can reach the sender
  // before the failure of the request that sent it. A message that is already confirmed must not
  // then be marked "Not sent": it was delivered, and has nothing left to retry.
  it("a failure that arrives after the message was confirmed does not mark it as not sent", async ({
    browser,
    request,
  }) => {
    const { alicePage, bobPage } = await twoPeopleInAChat(browser, request);

    // The answer is lost, but late enough that the announcement gets there first.
    await interceptSends(alicePage, 1, async (route) => {
      await route.fetch();
      await alicePage.waitForTimeout(1500);
      await route.abort("connectionreset");
    });
    await writeWithoutWaiting(alicePage, "delivered but doubted");
    await expect(messageRow(bobPage, "delivered but doubted")).toHaveCount(1);
    await expect(messageRow(alicePage, "delivered but doubted")).not.toContainText("Sending");

    await alicePage.waitForTimeout(3000);
    await expect(alicePage.getByText("Not sent.")).toBeHidden({ timeout: 2000 });
  });
});
