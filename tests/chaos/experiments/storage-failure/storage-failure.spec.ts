import { expect, test as it, test } from "@playwright/test";

import { control } from "../../support/control";
import { expectLiveChat, guardStack, twoPeopleChatting } from "../../support/stack";

guardStack();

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
