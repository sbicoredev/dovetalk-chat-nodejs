import { expect, type Page, test } from "@playwright/test";

import { befriend, messageRow, newPerson, newSession, sendFromUi, signUp } from "../../e2e/support";
import { restoreAll, waitUntilReady } from "./control";

export const OFFLINE_BANNER = /Trying to reconnect/u;
export const LOGIN_URL = /\/login/u;
export const PRIYA = /Priya Anand/u;

/**
 * Call at the top of every experiment file.
 *
 * These tests stop and start the stack's services, so they cannot overlap, and each one leaves the
 * stack as it found it (also when it fails).
 */
export function guardStack() {
  test.describe.configure({ mode: "serial" });

  test.beforeEach(async ({ request }) => {
    restoreAll();
    await waitUntilReady(request);
  });

  test.afterEach(async ({ request }) => {
    restoreAll();
    await waitUntilReady(request);
  });
}

export async function writeWithoutWaiting(page: Page, text: string) {
  await page.getByLabel("Message", { exact: true }).fill(text);
  await page.getByRole("button", { name: "Send message" }).click();
}

/** Two people with a chat, both signed in and looking at it. */
export async function twoPeopleChatting(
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
export async function expectLiveChat(alicePage: Page, bobPage: Page, tag: string) {
  await sendFromUi(alicePage, `alice ${tag}`);
  await expect(messageRow(bobPage, `alice ${tag}`)).toHaveCount(1);
  await sendFromUi(bobPage, `bob ${tag}`);
  await expect(messageRow(alicePage, `bob ${tag}`)).toHaveCount(1);
}
