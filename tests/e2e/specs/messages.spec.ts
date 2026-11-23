import { expect, test as it, test } from "@playwright/test";

import {
  befriend,
  messageAction,
  messageRow,
  newPerson,
  newSession,
  sendFromUi,
  signUp,
} from "../support";

const EDITED_LABEL = /Edited/u;
const QUOTE_BUTTON = /Go to the message from/u;
const DELETED = "This message was deleted";

test.describe("changing messages", () => {
  it("an edit, a reply and a delete for everyone reach the other person live and survive a reload", async ({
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
    await sendFromUi(alicePage, "meet at 5pm");

    await bobPage.locator(`a[href="/chat/${chatId}"]`).click();
    await expect(messageRow(bobPage, "meet at 5pm")).toBeVisible();

    // Alice edits it. The composer switches to edit mode with the old text in it.
    await messageAction(alicePage, "meet at 5pm", "Edit");
    await expect(alicePage.getByText("Editing message")).toBeVisible();
    await expect(alicePage.getByLabel("Message", { exact: true })).toHaveValue("meet at 5pm");
    await alicePage.getByLabel("Message", { exact: true }).fill("meet at 6pm");
    await alicePage.getByRole("button", { name: "Save edit" }).click();
    await expect(messageRow(alicePage, "meet at 6pm")).toContainText(EDITED_LABEL);

    // Bob sees the new text, marked as edited, and the old text is gone.
    await expect(messageRow(bobPage, "meet at 6pm")).toContainText(EDITED_LABEL);
    await expect(messageRow(bobPage, "meet at 5pm")).toHaveCount(0);

    // Bob replies to it. Alice's copy of the reply carries a quote of the message it answers.
    await messageAction(bobPage, "meet at 6pm", "Reply");
    await expect(bobPage.getByText("Replying to")).toBeVisible();
    await sendFromUi(bobPage, "works for me");
    await expect(bobPage.getByText("Replying to")).toBeHidden();
    const quoted = messageRow(alicePage, "works for me");
    await expect(quoted).toBeVisible();
    await expect(quoted.getByRole("button", { name: QUOTE_BUTTON })).toContainText("meet at 6pm");

    // Cancelling a reply sends nothing and leaves the composer clean.
    await messageAction(bobPage, "meet at 6pm", "Reply");
    await bobPage.getByRole("button", { name: "Cancel reply" }).click();
    await expect(bobPage.getByText("Replying to")).toBeHidden();

    // Alice deletes her message for everyone. Both screens show the tombstone, and the quote in
    // Bob's reply reads the same way: the old text is gone everywhere, live.
    await messageAction(alicePage, "meet at 6pm", "Delete for everyone");
    await expect(alicePage.getByRole("main").getByText(DELETED)).toHaveCount(2);
    await expect(alicePage.getByRole("main").getByText("meet at 6pm")).toHaveCount(0);
    await expect(bobPage.getByRole("main").getByText(DELETED)).toHaveCount(2);
    await expect(bobPage.getByRole("main").getByText("meet at 6pm")).toHaveCount(0);

    // It stays that way after a reload, and Bob's reply is still there.
    await bobPage.reload();
    // Twice now: the tombstone, and the quote in Bob's reply.
    await expect(bobPage.getByRole("main").getByText(DELETED)).toHaveCount(2);
    await expect(messageRow(bobPage, "works for me")).toBeVisible();
    await expect(bobPage.getByRole("main").getByText("meet at 6pm")).toHaveCount(0);
  });

  // Replies already on screen carry their own copy of the quoted text, so when the original is
  // deleted for everyone the client has to scrub it from them (`refreshReplyPreviews`), on both
  // screens, without waiting for a reload.
  it("a deleted message's text disappears from the quote in replies already on screen", async ({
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
    await sendFromUi(alicePage, "a secret plan");
    await bobPage.locator(`a[href="/chat/${chatId}"]`).click();
    await messageAction(bobPage, "a secret plan", "Reply");
    await sendFromUi(bobPage, "sounds good");
    await expect(
      messageRow(alicePage, "sounds good").getByRole("button", { name: QUOTE_BUTTON }),
    ).toContainText("a secret plan");

    await messageAction(alicePage, "a secret plan", "Delete for everyone");
    await expect(bobPage.getByRole("main").getByText(DELETED).first()).toBeVisible();
    await expect(bobPage.getByRole("main").getByText("a secret plan")).toHaveCount(0);
    await expect(alicePage.getByRole("main").getByText("a secret plan")).toHaveCount(0);
  });

  it("delete for me hides a message only on your own screen, also after a reload", async ({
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
    await sendFromUi(alicePage, "only Alice keeps this");
    await bobPage.locator(`a[href="/chat/${chatId}"]`).click();
    await expect(messageRow(bobPage, "only Alice keeps this")).toBeVisible();

    await messageAction(bobPage, "only Alice keeps this", "Delete for me");
    await expect(messageRow(bobPage, "only Alice keeps this")).toHaveCount(0);
    await bobPage.reload();
    await expect(bobPage.getByLabel("Message", { exact: true })).toBeVisible();
    await expect(messageRow(bobPage, "only Alice keeps this")).toHaveCount(0);

    // Alice's screen is untouched, live and after a reload. Bob cannot delete it for everyone.
    await expect(messageRow(alicePage, "only Alice keeps this")).toBeVisible();
    await alicePage.reload();
    await expect(messageRow(alicePage, "only Alice keeps this")).toBeVisible();
    await expect(alicePage.getByRole("main").getByText(DELETED)).toHaveCount(0);
  });

  it("someone else's message offers no edit and no delete for everyone", async ({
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
    await sendFromUi(alicePage, "not yours to change");
    await bobPage.locator(`a[href="/chat/${chatId}"]`).click();

    const row = messageRow(bobPage, "not yours to change");
    await row.hover();
    await row.getByRole("button", { name: "Message actions" }).click();
    await expect(bobPage.getByRole("menuitem", { name: "Reply" })).toBeVisible();
    await expect(bobPage.getByRole("menuitem", { name: "Delete for me" })).toBeVisible();
    await expect(bobPage.getByRole("menuitem", { name: "Edit" })).toHaveCount(0);
    await expect(bobPage.getByRole("menuitem", { name: "Delete for everyone" })).toHaveCount(0);
  });
});
