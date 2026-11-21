import { describe, expect, it } from "vitest";

import type { ChatDto } from "@/lib/api/types";
import {
  appendMessage,
  asDeleted,
  flattenMessages,
  lastLoadedMessage,
  mapMessages,
  markSendFailed,
  patchChat,
  previewOf,
  refreshReplyPreviews,
  restoreChat,
  snapshotChat,
  toggleReactionIn,
  updateChats,
  upsertChat,
  withUnsent,
} from "@/lib/queries/cache";
import { keys } from "@/lib/queries/keys";
import {
  chat,
  loadedMessages,
  message,
  newClient,
  pagesOf,
  seedMessages,
} from "@/lib/testing/fixtures";

describe("flattenMessages", () => {
  it("returns nothing for no data", () => {
    expect(flattenMessages(undefined)).toEqual([]);
  });

  it("puts older pages first, keeping each page's own order", () => {
    const newest = [message({ id: "c" }), message({ id: "d" })];
    const older = [message({ id: "a" }), message({ id: "b" })];
    expect(flattenMessages(pagesOf(newest, older)).map((m) => m.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("does not reorder the stored pages", () => {
    const data = pagesOf([message({ id: "c" })], [message({ id: "a" })]);
    flattenMessages(data);
    expect(data.pages[0]?.items[0]?.id).toBe("c");
  });
});

describe("mapMessages", () => {
  it("changes a message in any page and leaves the rest alone", () => {
    const qc = newClient();
    seedMessages(qc, "chat1", pagesOf([message({ id: "b" })], [message({ id: "a" })]));
    mapMessages(qc, "chat1", (m) => (m.id === "a" ? { ...m, text: "changed" } : m));
    expect(loadedMessages(qc, "chat1").map((m) => m.text)).toEqual(["changed", "hello"]);
  });

  it("removes a message when the function returns null", () => {
    const qc = newClient();
    seedMessages(qc, "chat1", pagesOf([message({ id: "a" }), message({ id: "b" })]));
    mapMessages(qc, "chat1", (m) => (m.id === "a" ? null : m));
    expect(loadedMessages(qc, "chat1").map((m) => m.id)).toEqual(["b"]);
  });

  it("does nothing, and creates nothing, for a chat that is not loaded", () => {
    const qc = newClient();
    mapMessages(qc, "nope", (m) => m);
    expect(qc.getQueryData(keys.messages("nope"))).toBeUndefined();
  });

  it("keeps the cursors", () => {
    const qc = newClient();
    const data = pagesOf([message({ id: "b" })], [message({ id: "a" })]);
    seedMessages(qc, "chat1", data);
    mapMessages(qc, "chat1", (m) => m);
    const after = qc.getQueryData<typeof data>(keys.messages("chat1"));
    expect(after?.pageParams).toEqual(data.pageParams);
    expect(after?.pages.map((p) => p.nextCursor)).toEqual(["cursor-1", null]);
  });
});

describe("appendMessage", () => {
  it("adds to the end of the newest page", () => {
    const qc = newClient();
    seedMessages(qc, "chat1", pagesOf([message({ id: "b" })], [message({ id: "a" })]));
    appendMessage(qc, message({ id: "c" }));
    expect(loadedMessages(qc, "chat1").map((m) => m.id)).toEqual(["a", "b", "c"]);
    const data = qc.getQueryData<ReturnType<typeof pagesOf>>(keys.messages("chat1"));
    expect(data?.pages[0]?.items.map((m) => m.id)).toEqual(["b", "c"]);
  });

  it("ignores a chat whose messages were never loaded", () => {
    const qc = newClient();
    appendMessage(qc, message());
    expect(qc.getQueryData(keys.messages("chat1"))).toBeUndefined();
  });

  it("ignores a chat with no pages yet", () => {
    const qc = newClient();
    seedMessages(qc, "chat1", { pages: [], pageParams: [] });
    appendMessage(qc, message());
    expect(loadedMessages(qc, "chat1")).toEqual([]);
  });

  it("replaces a message that is already there by id, so a repeated event adds nothing", () => {
    const qc = newClient();
    seedMessages(qc, "chat1", pagesOf([message({ id: "a", text: "old" })]));
    appendMessage(qc, message({ id: "a", text: "new" }));
    expect(loadedMessages(qc, "chat1")).toHaveLength(1);
    expect(loadedMessages(qc, "chat1")[0]?.text).toBe("new");
  });

  it("replaces the sender's own pending copy by clientId, dropping the send state", () => {
    const qc = newClient();
    const pending = message({ id: "tmp", clientId: "k1", pending: true, senderId: "me" });
    seedMessages(qc, "chat1", pagesOf([pending]));
    appendMessage(qc, message({ id: "real", clientId: "k1", senderId: "me" }));
    const [only, ...rest] = loadedMessages(qc, "chat1");
    expect(rest).toEqual([]);
    expect(only?.id).toBe("real");
    expect(only?.pending).toBeUndefined();
  });

  it("does not treat two messages with no clientId as the same", () => {
    const qc = newClient();
    seedMessages(qc, "chat1", pagesOf([message({ id: "a", clientId: null })]));
    appendMessage(qc, message({ id: "b", clientId: null }));
    expect(loadedMessages(qc, "chat1")).toHaveLength(2);
  });

  it("replaces a match in an older page without moving it", () => {
    const qc = newClient();
    seedMessages(qc, "chat1", pagesOf([message({ id: "b" })], [message({ id: "a", text: "old" })]));
    appendMessage(qc, message({ id: "a", text: "new" }));
    expect(loadedMessages(qc, "chat1").map((m) => m.text)).toEqual(["new", "hello"]);
  });
});

describe("chat list helpers", () => {
  const seeded = () => {
    const qc = newClient();
    qc.setQueryData<ChatDto[]>(keys.chats, [chat({ id: "a" }), chat({ id: "b" })]);
    return qc;
  };
  const ids = (qc: ReturnType<typeof newClient>) =>
    qc.getQueryData<ChatDto[]>(keys.chats)?.map((c) => c.id);

  it("updateChats and patchChat do nothing before the list is loaded", () => {
    const qc = newClient();
    updateChats(qc, () => [chat()]);
    patchChat(qc, "a", (c) => ({ ...c, unread: 9 }));
    expect(qc.getQueryData(keys.chats)).toBeUndefined();
  });

  it("patchChat changes only the chat it names", () => {
    const qc = seeded();
    patchChat(qc, "b", (c) => ({ ...c, unread: 3 }));
    expect(qc.getQueryData<ChatDto[]>(keys.chats)?.map((c) => c.unread)).toEqual([0, 3]);
  });

  it("patchChat for an unknown chat changes nothing", () => {
    const qc = seeded();
    patchChat(qc, "zzz", (c) => ({ ...c, unread: 3 }));
    expect(qc.getQueryData<ChatDto[]>(keys.chats)?.map((c) => c.unread)).toEqual([0, 0]);
  });

  it("upsertChat puts a new chat first and replaces a known one in place", () => {
    const qc = seeded();
    upsertChat(qc, chat({ id: "new" }));
    expect(ids(qc)).toEqual(["new", "a", "b"]);
    upsertChat(qc, chat({ id: "a", unread: 5 }));
    expect(ids(qc)).toEqual(["new", "a", "b"]);
    expect(qc.getQueryData<ChatDto[]>(keys.chats)?.find((c) => c.id === "a")?.unread).toBe(5);
  });
});

describe("lastLoadedMessage", () => {
  it("is the newest loaded message", () => {
    const qc = newClient();
    seedMessages(
      qc,
      "chat1",
      pagesOf([message({ id: "b" }), message({ id: "c" })], [message({ id: "a" })]),
    );
    expect(lastLoadedMessage(qc, "chat1")?.id).toBe("c");
  });

  it("is null when nothing is loaded or the chat is empty", () => {
    const qc = newClient();
    expect(lastLoadedMessage(qc, "chat1")).toBeNull();
    seedMessages(qc, "chat1", pagesOf([]));
    expect(lastLoadedMessage(qc, "chat1")).toBeNull();
  });
});

describe("snapshotChat and restoreChat", () => {
  it("undoes an optimistic change to both the messages and the list", () => {
    const qc = newClient();
    qc.setQueryData<ChatDto[]>(keys.chats, [chat({ id: "chat1", unread: 2 })]);
    seedMessages(qc, "chat1", pagesOf([message({ id: "a" })]));
    const snap = snapshotChat(qc, "chat1");

    appendMessage(qc, message({ id: "b" }));
    patchChat(qc, "chat1", (c) => ({ ...c, unread: 0 }));
    restoreChat(qc, "chat1", snap);

    expect(loadedMessages(qc, "chat1").map((m) => m.id)).toEqual(["a"]);
    expect(qc.getQueryData<ChatDto[]>(keys.chats)?.[0]?.unread).toBe(2);
  });

  it("restores only what was saved", () => {
    const qc = newClient();
    const snap = snapshotChat(qc, "chat1");
    qc.setQueryData<ChatDto[]>(keys.chats, [chat()]);
    restoreChat(qc, "chat1", snap);
    expect(qc.getQueryData<ChatDto[]>(keys.chats)).toHaveLength(1);
  });
});

describe("toggleReactionIn", () => {
  it("adds a first reaction", () => {
    expect(toggleReactionIn({}, "👍", "me")).toEqual({ "👍": ["me"] });
  });

  it("adds to an emoji others already used", () => {
    expect(toggleReactionIn({ "👍": ["bob"] }, "👍", "me")).toEqual({ "👍": ["bob", "me"] });
  });

  it("choosing the same emoji again takes it back, and drops an emoji nobody uses", () => {
    expect(toggleReactionIn({ "👍": ["me"] }, "👍", "me")).toEqual({});
    expect(toggleReactionIn({ "👍": ["bob", "me"] }, "👍", "me")).toEqual({ "👍": ["bob"] });
  });

  it("choosing a different emoji replaces the old one: one reaction per person", () => {
    expect(toggleReactionIn({ "👍": ["me"], "❤️": ["bob"] }, "😂", "me")).toEqual({
      "❤️": ["bob"],
      "😂": ["me"],
    });
  });

  it("does not change its input", () => {
    const input = { "👍": ["me"] };
    toggleReactionIn(input, "😂", "me");
    expect(input).toEqual({ "👍": ["me"] });
  });
});

describe("asDeleted", () => {
  it("clears everything a deleted message must not show, and keeps its identity", () => {
    const deleted = asDeleted(
      message({
        id: "m9",
        text: "secret",
        edited: true,
        forwarded: true,
        duration: 12,
        bars: [1, 2],
        reactions: { "👍": ["bob"] },
        attachment: { id: "f", name: "a.png" } as never,
        replyTo: { id: "x", senderId: "bob", kind: "text", text: "quoted", deleted: false },
      }),
    );
    expect(deleted).toMatchObject({
      id: "m9",
      deleted: true,
      text: null,
      attachment: null,
      duration: null,
      bars: null,
      reactions: {},
      forwarded: false,
      edited: false,
    });
    // The quote of what it replied to is not its own text, so it stays.
    expect(deleted.replyTo?.text).toBe("quoted");
  });
});

describe("withUnsent", () => {
  const unsent = (over = {}) =>
    message({ id: "pending-k1", clientId: "k1", senderId: "me", pending: true, ...over });
  const page = (...items: ReturnType<typeof message>[]) => ({ items, nextCursor: null });

  it("returns the fetched page itself when nothing is waiting to be sent", () => {
    const fresh = page(message({ id: "a" }));
    expect(withUnsent(fresh, pagesOf([message({ id: "a" })]))).toBe(fresh);
    expect(withUnsent(fresh, undefined)).toBe(fresh);
  });

  it("keeps a message that is still being sent, after the messages the server has", () => {
    const fresh = page(message({ id: "a" }), message({ id: "b" }));
    const merged = withUnsent(fresh, pagesOf([message({ id: "a" }), unsent()]));
    expect(merged.items.map((m) => m.id)).toEqual(["a", "b", "pending-k1"]);
    expect(merged.items[2]?.pending).toBe(true);
  });

  it("keeps a message that failed to send, with what Retry needs", () => {
    const failed = unsent({
      pending: false,
      failed: true,
      input: { clientId: "k1", kind: "text", text: "hi" },
    });
    const merged = withUnsent(page(message({ id: "a" })), pagesOf([failed]));
    expect(merged.items.at(-1)).toMatchObject({ failed: true, input: { clientId: "k1" } });
  });

  it("does not bring back a message the server already has: its copy wins", () => {
    const stored = message({ id: "real", clientId: "k1", senderId: "me" });
    const merged = withUnsent(page(stored), pagesOf([unsent()]));
    expect(merged.items).toEqual([stored]);
  });

  it("does not copy ordinary, confirmed messages that are missing from the fetched page", () => {
    // Deleted for me, or removed by a clear: if the server no longer has it, neither does the screen.
    const merged = withUnsent(page(message({ id: "a" })), pagesOf([message({ id: "gone" })]));
    expect(merged.items.map((m) => m.id)).toEqual(["a"]);
  });

  it("looks only at the newest cached page, and keeps the cursor", () => {
    const older = unsent({ id: "pending-old", clientId: "old" });
    const cached = pagesOf([message({ id: "b" })], [older]);
    const fresh = { items: [message({ id: "a" })], nextCursor: "next" };
    expect(withUnsent(fresh, cached)).toBe(fresh);
    expect(withUnsent({ ...fresh }, pagesOf([unsent()])).nextCursor).toBe("next");
  });

  it("keeps several, in the order they were written", () => {
    const merged = withUnsent(
      page(message({ id: "a" })),
      pagesOf([unsent({ id: "p1", clientId: "k1" }), unsent({ id: "p2", clientId: "k2" })]),
    );
    expect(merged.items.map((m) => m.id)).toEqual(["a", "p1", "p2"]);
  });
});

describe("markSendFailed", () => {
  it("turns a message that is still being sent into a failed one", () => {
    const qc = newClient();
    seedMessages(qc, "chat1", pagesOf([message({ id: "p", clientId: "k1", pending: true })]));
    markSendFailed(qc, "chat1", "k1");
    expect(loadedMessages(qc, "chat1")[0]).toMatchObject({ pending: false, failed: true });
  });

  it("leaves a message the server has confirmed alone: it was delivered", () => {
    const qc = newClient();
    seedMessages(qc, "chat1", pagesOf([message({ id: "real", clientId: "k1", senderId: "me" })]));
    markSendFailed(qc, "chat1", "k1");
    expect(loadedMessages(qc, "chat1")[0]?.failed).toBeUndefined();
  });

  it("touches only the message with that clientId", () => {
    const qc = newClient();
    seedMessages(
      qc,
      "chat1",
      pagesOf([
        message({ id: "p1", clientId: "k1", pending: true }),
        message({ id: "p2", clientId: "k2", pending: true }),
      ]),
    );
    markSendFailed(qc, "chat1", "k2");
    expect(loadedMessages(qc, "chat1").map((m) => !!m.failed)).toEqual([false, true]);
  });
});

describe("previewOf", () => {
  it("is the text of the message", () => {
    expect(previewOf(message({ id: "m1", senderId: "me", text: "hello" }))).toEqual({
      id: "m1",
      senderId: "me",
      kind: "text",
      text: "hello",
      deleted: false,
    });
  });

  it("is the file name for a picture or file without a caption", () => {
    const file = message({
      kind: "file",
      text: null,
      attachment: { id: "f", name: "report.pdf" } as never,
    });
    expect(previewOf(file).text).toBe("report.pdf");
  });

  it("has no text once the message is deleted, whatever it still carries", () => {
    expect(previewOf(message({ deleted: true, text: "secret" }))).toMatchObject({
      text: null,
      deleted: true,
    });
  });

  it("has no text for a message with neither text nor file", () => {
    expect(previewOf(message({ kind: "voice", text: null })).text).toBeNull();
  });
});

describe("refreshReplyPreviews", () => {
  it("is harmless when nothing is loaded", () => {
    const qc = newClient();
    refreshReplyPreviews(qc, message());
    expect(qc.getQueryData(keys.messages("chat1"))).toBeUndefined();
    expect(qc.getQueryData(keys.chats)).toBeUndefined();
  });
});
