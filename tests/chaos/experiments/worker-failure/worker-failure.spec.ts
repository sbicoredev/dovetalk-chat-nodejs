import { expect, test as it, test } from "@playwright/test";

import { sendFromUi } from "../../../e2e/support";
import { control } from "../../support/control";
import { guardStack, PRIYA } from "../../support/stack";

guardStack();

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
