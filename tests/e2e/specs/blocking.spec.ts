import { expect, test as it, test } from "@playwright/test";

import { befriend, messageRow, newPerson, newSession, sendFromUi, signUp } from "../support";

const CONTACTS_URL = /\/contacts$/u;
const BLOCKED_BANNER = /You blocked .* Unblock to send messages\./u;

test.describe("blocking", () => {
  it("a blocked person's messages look sent but never arrive, and stay hidden after an unblock", async ({
    browser,
    request,
  }) => {
    const alice = newPerson("Alice");
    const bob = newPerson("Bob");
    const aliceToken = await signUp(request, alice);
    await signUp(request, bob);
    const chatId = await befriend(request, aliceToken, bob);

    const alicePage = await newSession(browser, alice);
    const bobPage = await newSession(browser, bob);
    await alicePage.goto(`/chat/${chatId}`);
    await sendFromUi(alicePage, "before the block");
    await bobPage.locator(`a[href="/chat/${chatId}"]`).click();
    await expect(messageRow(bobPage, "before the block")).toBeVisible();

    // Alice blocks Bob from the chat menu. Her composer is replaced by an unblock banner.
    await alicePage.getByRole("button", { name: "Chat options" }).click();
    await alicePage.getByRole("menuitem", { name: "Block contact" }).click();
    await expect(alicePage.getByText(BLOCKED_BANNER)).toBeVisible();
    await expect(alicePage.getByLabel("Message", { exact: true })).toHaveCount(0);
    await expect(alicePage.getByRole("button", { name: "Voice call" })).toBeDisabled();

    // Bob can still write. His own screen shows the message as sent, and gives nothing away.
    await sendFromUi(bobPage, "are you there?");
    await expect(bobPage.getByText("Not sent.")).toHaveCount(0);

    // It never reaches Alice: not live, and not on a reload either.
    await alicePage.reload();
    await expect(alicePage.getByText(BLOCKED_BANNER)).toBeVisible();
    await expect(messageRow(alicePage, "before the block")).toBeVisible();
    await expect(messageRow(alicePage, "are you there?")).toHaveCount(0);

    // Unblocking brings the composer back, but what was sent while blocked stays hidden.
    await alicePage.getByRole("button", { name: "Unblock", exact: true }).click();
    await expect(alicePage.getByLabel("Message", { exact: true })).toBeVisible();
    await alicePage.reload();
    await expect(messageRow(alicePage, "before the block")).toBeVisible();
    await expect(messageRow(alicePage, "are you there?")).toHaveCount(0);

    // Messages flow again in both directions.
    await sendFromUi(alicePage, "back again");
    await expect(messageRow(bobPage, "back again")).toBeVisible();
    await sendFromUi(bobPage, "welcome back");
    await expect(messageRow(alicePage, "welcome back")).toBeVisible();
  });

  it("a blocked contact shows in the contact list and in the settings, where it can be unblocked", async ({
    browser,
    request,
  }) => {
    const alice = newPerson("Alice");
    const bob = newPerson("Bob");
    const aliceToken = await signUp(request, alice);
    await signUp(request, bob);
    const chatId = await befriend(request, aliceToken, bob);

    const page = await newSession(browser, alice);
    await page.goto(`/chat/${chatId}`);
    await page.getByRole("button", { name: "Chat options" }).click();
    await page.getByRole("menuitem", { name: "Block contact" }).click();
    await expect(page.getByText(BLOCKED_BANNER)).toBeVisible();

    await page
      .getByRole("navigation", { name: "Primary" })
      .getByRole("link", { name: "Contacts" })
      .click();
    // Wait for the move to the contact list: until then the chat list's link to Bob matches too.
    await expect(page).toHaveURL(CONTACTS_URL);
    await expect(page.getByRole("heading", { name: "Contacts" })).toBeVisible();
    await expect(page.getByRole("link", { name: bob.name })).toContainText("Blocked");

    await page.getByRole("button", { name: "Settings and profile" }).click();
    const blocked = page.getByRole("region", { name: "Blocked contacts" });
    await expect(blocked).toContainText(bob.name);
    await blocked.getByRole("button", { name: "Unblock" }).click();
    await expect(blocked).toContainText("No one is blocked");
  });
});
