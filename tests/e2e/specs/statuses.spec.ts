import { expect, test as it, test } from "@playwright/test";

import { addContact, newPerson, newSession, signUp } from "../support";

test.describe("statuses", () => {
  it("a status reaches people who saved the author, is marked viewed once opened, and can be deleted", async ({
    browser,
    request,
  }) => {
    const alice = newPerson("Alice");
    const bob = newPerson("Bob");
    const carol = newPerson("Carol");
    const aliceToken = await signUp(request, alice);
    const bobToken = await signUp(request, bob);
    const carolToken = await signUp(request, carol);
    // Bob has saved Alice, so he can see what she posts. Carol has not.
    await addContact(request, bobToken, alice);
    await addContact(request, aliceToken, bob);

    const alicePage = await newSession(browser, alice);
    const bobPage = await newSession(browser, bob);
    const carolPage = await newSession(browser, carol);

    const text = `Off to the lake ${Date.now().toString(36)}`;
    await alicePage.getByRole("button", { name: "Add status" }).click();
    const dialog = alicePage.getByRole("dialog", { name: "Add status" });
    await expect(dialog.getByRole("button", { name: "Post status" })).toBeDisabled();
    await dialog.getByLabel("Status text").fill(text);
    await dialog.getByRole("button", { name: "Post status" }).click();
    await expect(dialog).toBeHidden();
    await expect(alicePage.getByRole("button", { name: "Your status" })).toBeVisible();

    // It arrives on Bob's screen live, as new. Carol never sees it.
    const bobSees = bobPage.getByRole("button", { name: `${alice.name}, new status` });
    await expect(bobSees).toBeVisible();
    // (Every new account starts with demo statuses, so "none at all" is not the test. The API says
    // what each person may read: Bob gets Alice's text, Carol does not.)
    await expect(carolPage.getByRole("region", { name: "Status updates" })).toBeVisible();
    const readStatuses = async (token: string) =>
      JSON.stringify(
        await (
          await request.get("/api/statuses", { headers: { Authorization: `Bearer ${token}` } })
        ).json(),
      );
    expect(await readStatuses(bobToken)).toContain(text);
    expect(await readStatuses(carolToken)).not.toContain(text);
    await expect(carolPage.getByRole("button", { name: alice.name })).toHaveCount(0);

    // Bob opens it, reads it and closes it. The ring turns to "viewed", also after a reload.
    await bobSees.click();
    const viewer = bobPage.getByRole("dialog", { name: "Status from" });
    await expect(viewer).toContainText(text);
    await expect(viewer.getByRole("button", { name: "Delete this status" })).toHaveCount(0);
    await bobPage.getByRole("button", { name: "Close status" }).click();
    await expect(viewer).toBeHidden();
    await expect(
      bobPage.getByRole("button", { name: `${alice.name}, viewed status` }),
    ).toBeVisible();
    await bobPage.reload();
    await expect(
      bobPage.getByRole("button", { name: `${alice.name}, viewed status` }),
    ).toBeVisible();

    // Alice deletes her own status. Bob no longer gets it on his next read.
    await alicePage.getByRole("button", { name: "Your status" }).click();
    await alicePage.getByRole("button", { name: "Delete this status" }).click();
    await expect(alicePage.getByRole("button", { name: "Your status" })).toHaveCount(0);
    await bobPage.reload();
    await expect(bobPage.getByRole("region", { name: "Status updates" })).toBeVisible();
    await expect(bobPage.getByRole("button", { name: `${alice.name}, viewed status` })).toHaveCount(
      0,
    );
    await expect(bobPage.getByRole("button", { name: `${alice.name}, new status` })).toHaveCount(0);
  });
});
