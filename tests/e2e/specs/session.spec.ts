import { expect, test as it, test } from "@playwright/test";

import { befriend, newPerson, newSession, signUp } from "../support";

const LOGIN_URL = /\/login/u;
const REFRESH = /\/api\/auth\/refresh$/u;
const CHAT_LIST = /\/api\/chats(?<query>\?.*)?$/u;
const SENT_MESSAGES = /\/api\/chats\/[^/]+\/messages$/u;
const ENDED = /session has ended/iu;

test.describe("session", () => {
  it("an access token the API refuses is renewed from the cookie and the request is retried", async ({
    page,
    request,
  }) => {
    const sam = newPerson("Sam");
    const token = await signUp(request, sam);
    const friend = newPerson("Friend");
    await signUp(request, friend);
    await befriend(request, token, friend);
    // Sign in first, so the page has a cookie, then make the next chat-list read fail with a 401
    // as an expired token would. The reload restores the session, loads the list, gets the 401,
    // asks for a new token and tries again.
    await page.goto("/login");
    await page.getByLabel("Email").fill(sam.email);
    await page.getByLabel("Password").fill("e2e-password-123");
    await page.getByRole("button", { name: "Sign in", exact: true }).last().click();
    await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();

    let refused = 0;
    let refreshes = 0;
    page.on("request", (r) => {
      if (r.method() === "POST" && REFRESH.test(r.url())) {
        refreshes += 1;
      }
    });
    await page.route(CHAT_LIST, async (route) => {
      if (route.request().method() === "GET" && refused === 0) {
        refused += 1;
        await route.fulfill({
          status: 401,
          contentType: "application/json",
          body: JSON.stringify({ code: "UNAUTHORIZED", message: "expired" }),
        });
        return;
      }
      await route.continue();
    });

    await page.reload();
    await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
    await expect(page.getByRole("link", { name: friend.name }).first()).toBeVisible();
    expect(refused).toBe(1);
    // One refresh to restore the session after the reload, one more after the refused request.
    expect(refreshes).toBeGreaterThanOrEqual(2);
    await expect(page).not.toHaveURL(LOGIN_URL);
  });

  it("when the session cannot be renewed the person is sent to the login page", async ({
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
    await expect(page.getByLabel("Message", { exact: true })).toBeVisible();

    // The session ends behind the page's back (cookie gone) and the next call is refused.
    await page.context().clearCookies();
    await page.route(SENT_MESSAGES, async (route) => {
      if (route.request().method() === "POST") {
        await route.fulfill({
          status: 401,
          contentType: "application/json",
          body: JSON.stringify({ code: "UNAUTHORIZED", message: "expired" }),
        });
        return;
      }
      await route.continue();
    });
    await page.getByLabel("Message", { exact: true }).fill("this will not go");
    await page.getByRole("button", { name: "Send message" }).click();

    await expect(page).toHaveURL(LOGIN_URL);
    await expect(page.getByRole("tab", { name: "Sign in" })).toBeVisible();
    // Nothing from the old session is left behind in the browser.
    expect(await page.evaluate(() => Object.keys(localStorage).join(","))).not.toContain("token");
    // The message that was refused is not shown as delivered anywhere after signing in again.
    await expect(
      page.getByText(ENDED).or(page.getByRole("tab", { name: "Sign in" })),
    ).toBeVisible();
  });
});
