import { describe, expect, it, vi } from "vitest";

import type { ChatDto, ContactDto, StatusDto } from "@/lib/api/types";
import { SYSTEM_SENDER } from "@/lib/api/types";
import { keys } from "@/lib/queries/keys";
import { applyServerEvent, type ServerEventMessage } from "@/lib/realtime/apply";
import {
  chat,
  contact,
  loadedMessages,
  ME,
  message,
  newClient,
  pagesOf,
  seedMessages,
  status,
} from "@/lib/testing/fixtures";

const idle = { activeChatId: null, meId: ME };
const viewing = (chatId: string) => ({ activeChatId: chatId, meId: ME });

function chatsOf(qc: ReturnType<typeof newClient>) {
  return qc.getQueryData<ChatDto[]>(keys.chats);
}

describe("message:new", () => {
  const event = (over = {}): ServerEventMessage => ({
    event: "message:new",
    payload: { message: message(over) },
  });

  it("appends to a chat whose messages are loaded", () => {
    const qc = newClient();
    qc.setQueryData(keys.chats, [chat()]);
    seedMessages(qc, "chat1", pagesOf([message({ id: "m0", createdAt: 500 })]));
    applyServerEvent(qc, event({ id: "m1" }), idle);
    expect(loadedMessages(qc, "chat1").map((m) => m.id)).toEqual(["m0", "m1"]);
  });

  it("is harmless when the same event arrives twice", () => {
    const qc = newClient();
    qc.setQueryData(keys.chats, [chat()]);
    seedMessages(qc, "chat1", pagesOf([message({ id: "m0" })]));
    applyServerEvent(qc, event({ id: "m1" }), idle);
    applyServerEvent(qc, event({ id: "m1" }), idle);
    expect(loadedMessages(qc, "chat1")).toHaveLength(2);
  });

  it("matches the sender's own optimistic copy by clientId", () => {
    const qc = newClient();
    qc.setQueryData(keys.chats, [chat()]);
    seedMessages(
      qc,
      "chat1",
      pagesOf([message({ id: "tmp", clientId: "k", pending: true, senderId: ME })]),
    );
    applyServerEvent(qc, event({ id: "real", clientId: "k", senderId: ME }), idle);
    expect(loadedMessages(qc, "chat1").map((m) => m.id)).toEqual(["real"]);
  });

  it("becomes the chat's last message when it is newer", () => {
    const qc = newClient();
    qc.setQueryData(keys.chats, [chat({ lastMessage: message({ id: "old", createdAt: 100 }) })]);
    applyServerEvent(qc, event({ id: "m1", createdAt: 200 }), idle);
    expect(chatsOf(qc)?.[0]?.lastMessage?.id).toBe("m1");
  });

  it("does not replace the last message with an older one that arrives late", () => {
    const qc = newClient();
    qc.setQueryData(keys.chats, [chat({ lastMessage: message({ id: "newer", createdAt: 300 }) })]);
    applyServerEvent(qc, event({ id: "late", createdAt: 200 }), idle);
    expect(chatsOf(qc)?.[0]?.lastMessage?.id).toBe("newer");
  });

  it("refetches the chat list when the message belongs to a chat it does not have", () => {
    const qc = newClient();
    qc.setQueryData(keys.chats, [chat({ id: "other" })]);
    const spy = vi.spyOn(qc, "invalidateQueries");
    applyServerEvent(qc, event({ chatId: "unknown" }), idle);
    expect(spy).toHaveBeenCalledWith({ queryKey: keys.chats });
  });

  it("does not refetch when the chat list was never loaded", () => {
    const qc = newClient();
    const spy = vi.spyOn(qc, "invalidateQueries");
    applyServerEvent(qc, event(), idle);
    expect(spy).not.toHaveBeenCalled();
  });

  it("chimes for someone else's message in a chat that is not muted", () => {
    const qc = newClient();
    qc.setQueryData(keys.chats, [chat()]);
    expect(applyServerEvent(qc, event(), idle)).toEqual([{ type: "chime" }]);
  });

  it("is silent for my own messages (from another device) and for system messages", () => {
    const qc = newClient();
    qc.setQueryData(keys.chats, [chat()]);
    expect(applyServerEvent(qc, event({ senderId: ME }), idle)).toEqual([]);
    expect(applyServerEvent(qc, event({ senderId: SYSTEM_SENDER }), idle)).toEqual([]);
  });

  it("is silent in a muted chat, but still shows the message", () => {
    const qc = newClient();
    qc.setQueryData(keys.chats, [chat({ muted: true })]);
    seedMessages(qc, "chat1", pagesOf([message({ id: "m0" })]));
    expect(applyServerEvent(qc, event({ id: "m1" }), idle)).toEqual([]);
    expect(loadedMessages(qc, "chat1")).toHaveLength(2);
  });

  it("marks the chat read when the person is looking at it", () => {
    const qc = newClient();
    qc.setQueryData(keys.chats, [chat({ unread: 4 })]);
    const effects = applyServerEvent(qc, event(), viewing("chat1"));
    expect(effects).toEqual([{ type: "chime" }, { type: "markRead", chatId: "chat1" }]);
    expect(chatsOf(qc)?.[0]?.unread).toBe(0);
  });

  it("leaves the unread count alone when the person is in another chat", () => {
    const qc = newClient();
    qc.setQueryData(keys.chats, [chat({ unread: 4 })]);
    const effects = applyServerEvent(qc, event(), viewing("elsewhere"));
    expect(effects).toEqual([{ type: "chime" }]);
    expect(chatsOf(qc)?.[0]?.unread).toBe(4);
  });
});

describe("message:updated", () => {
  const event = (over = {}): ServerEventMessage => ({
    event: "message:updated",
    payload: { message: message({ id: "m1", ...over }) },
  });

  it("replaces the message in the loaded pages and nothing else", () => {
    const qc = newClient();
    seedMessages(qc, "chat1", pagesOf([message({ id: "m0" }), message({ id: "m1", text: "old" })]));
    applyServerEvent(qc, event({ text: "new", edited: true }), idle);
    const [first, second] = loadedMessages(qc, "chat1");
    expect(first?.text).toBe("hello");
    expect(second).toMatchObject({ text: "new", edited: true });
  });

  it("updates the chat's last message only when it is that message", () => {
    const qc = newClient();
    qc.setQueryData(keys.chats, [
      chat({ id: "chat1", lastMessage: message({ id: "m1", text: "old" }) }),
    ]);
    applyServerEvent(qc, event({ text: "new" }), idle);
    expect(chatsOf(qc)?.[0]?.lastMessage?.text).toBe("new");

    applyServerEvent(qc, event({ id: "other", text: "unrelated" }), idle);
    expect(chatsOf(qc)?.[0]?.lastMessage?.text).toBe("new");
  });

  it("shows a deleted message as deleted", () => {
    const qc = newClient();
    seedMessages(qc, "chat1", pagesOf([message({ id: "m1", text: "secret" })]));
    applyServerEvent(qc, event({ deleted: true, text: null }), idle);
    expect(loadedMessages(qc, "chat1")[0]).toMatchObject({ deleted: true, text: null });
  });

  it("makes no sound and asks for nothing", () => {
    const qc = newClient();
    expect(applyServerEvent(qc, event(), idle)).toEqual([]);
  });

  // A reply carries its own copy of the text it quotes, and the server sends only the changed
  // message, so the client brings the quotes up to date itself.
  describe("replies already on screen", () => {
    const reply = () =>
      message({
        id: "r1",
        senderId: "bob",
        text: "works for me",
        replyTo: { id: "m1", senderId: ME, kind: "text", text: "meet at 5pm", deleted: false },
      });

    it("stop quoting text that was deleted for everyone", () => {
      const qc = newClient();
      seedMessages(
        qc,
        "chat1",
        pagesOf([message({ id: "m1", senderId: ME, text: "meet at 5pm" }), reply()]),
      );
      applyServerEvent(qc, event({ senderId: ME, deleted: true, text: null }), idle);
      expect(loadedMessages(qc, "chat1")[1]?.replyTo).toMatchObject({ deleted: true, text: null });
    });

    it("quote the new text after an edit", () => {
      const qc = newClient();
      seedMessages(
        qc,
        "chat1",
        pagesOf([message({ id: "m1", senderId: ME, text: "meet at 5pm" }), reply()]),
      );
      applyServerEvent(qc, event({ senderId: ME, text: "meet at 6pm", edited: true }), idle);
      expect(loadedMessages(qc, "chat1")[1]?.replyTo?.text).toBe("meet at 6pm");
    });

    it("quote a picture's file name when its caption is deleted by an edit", () => {
      const qc = newClient();
      const picture = message({
        id: "m1",
        senderId: ME,
        kind: "image",
        text: "caption",
        attachment: { id: "f", name: "sunset.jpg" } as never,
      });
      seedMessages(qc, "chat1", pagesOf([picture, reply()]));
      applyServerEvent(
        qc,
        event({
          senderId: ME,
          kind: "image",
          text: null,
          edited: true,
          attachment: { id: "f", name: "sunset.jpg" } as never,
        }),
        idle,
      );
      expect(loadedMessages(qc, "chat1")[1]?.replyTo).toMatchObject({
        kind: "image",
        text: "sunset.jpg",
        deleted: false,
      });
    });

    it("leave replies to other messages alone", () => {
      const qc = newClient();
      const other = message({
        id: "r2",
        replyTo: { id: "m9", senderId: ME, kind: "text", text: "unrelated", deleted: false },
      });
      seedMessages(qc, "chat1", pagesOf([message({ id: "m1", senderId: ME }), reply(), other]));
      applyServerEvent(qc, event({ senderId: ME, deleted: true, text: null }), idle);
      const [, quoting, unrelated] = loadedMessages(qc, "chat1");
      expect(quoting?.replyTo?.deleted).toBe(true);
      expect(unrelated?.replyTo).toEqual(other.replyTo);
    });

    it("update every reply that quotes it, in any loaded page", () => {
      const qc = newClient();
      seedMessages(
        qc,
        "chat1",
        pagesOf([reply()], [message({ id: "m1", senderId: ME }), { ...reply(), id: "r0" }]),
      );
      applyServerEvent(qc, event({ senderId: ME, deleted: true, text: null }), idle);
      expect(loadedMessages(qc, "chat1").map((m) => m.replyTo?.deleted ?? null)).toEqual([
        null,
        true,
        true,
      ]);
    });

    it("update the quote in the chat list's last message too", () => {
      const qc = newClient();
      qc.setQueryData(keys.chats, [chat({ lastMessage: reply() })]);
      applyServerEvent(qc, event({ senderId: ME, deleted: true, text: null }), idle);
      expect(chatsOf(qc)?.[0]?.lastMessage?.replyTo).toMatchObject({ deleted: true, text: null });
    });

    it("do not touch another chat that happens to quote the same id", () => {
      const qc = newClient();
      seedMessages(qc, "chat2", pagesOf([{ ...reply(), chatId: "chat2" }]));
      applyServerEvent(qc, event({ senderId: ME, deleted: true, text: null }), idle);
      expect(loadedMessages(qc, "chat2")[0]?.replyTo?.deleted).toBe(false);
    });
  });
});

describe("chat:updated", () => {
  const event = (over: Partial<ChatDto> = {}): ServerEventMessage => ({
    event: "chat:updated",
    payload: { chat: chat(over) },
  });

  it("adds a chat the list did not have, at the top", () => {
    const qc = newClient();
    qc.setQueryData(keys.chats, [chat({ id: "a" })]);
    applyServerEvent(qc, event({ id: "new" }), idle);
    expect(chatsOf(qc)?.map((c) => c.id)).toEqual(["new", "a"]);
  });

  it("replaces a chat it had, for example after a rename", () => {
    const qc = newClient();
    qc.setQueryData(keys.chats, [chat({ id: "a", name: "Old" })]);
    applyServerEvent(qc, event({ id: "a", name: "New" }), idle);
    expect(chatsOf(qc)).toHaveLength(1);
    expect(chatsOf(qc)?.[0]?.name).toBe("New");
  });

  it("keeps the unread count for a chat that is not open", () => {
    const qc = newClient();
    qc.setQueryData(keys.chats, [chat()]);
    expect(applyServerEvent(qc, event({ unread: 3 }), viewing("elsewhere"))).toEqual([]);
    expect(chatsOf(qc)?.[0]?.unread).toBe(3);
  });

  it("clears the unread count and marks it read for the chat that is open", () => {
    const qc = newClient();
    qc.setQueryData(keys.chats, [chat()]);
    expect(applyServerEvent(qc, event({ unread: 3 }), viewing("chat1"))).toEqual([
      { type: "markRead", chatId: "chat1" },
    ]);
    expect(chatsOf(qc)?.[0]?.unread).toBe(0);
  });

  it("asks for nothing when the open chat has nothing unread", () => {
    const qc = newClient();
    qc.setQueryData(keys.chats, [chat()]);
    expect(applyServerEvent(qc, event({ unread: 0 }), viewing("chat1"))).toEqual([]);
  });
});

describe("chat:removed", () => {
  it("drops the chat and forgets its messages, and keeps other chats", () => {
    const qc = newClient();
    qc.setQueryData(keys.chats, [chat({ id: "a" }), chat({ id: "b" })]);
    seedMessages(qc, "a", pagesOf([message({ chatId: "a" })]));
    seedMessages(qc, "b", pagesOf([message({ chatId: "b" })]));
    applyServerEvent(qc, { event: "chat:removed", payload: { chatId: "a" } }, idle);
    expect(chatsOf(qc)?.map((c) => c.id)).toEqual(["b"]);
    expect(qc.getQueryData(keys.messages("a"))).toBeUndefined();
    expect(qc.getQueryData(keys.messages("b"))).toBeDefined();
  });

  it("is harmless for a chat it never had", () => {
    const qc = newClient();
    qc.setQueryData(keys.chats, [chat({ id: "a" })]);
    applyServerEvent(qc, { event: "chat:removed", payload: { chatId: "zzz" } }, idle);
    expect(chatsOf(qc)).toHaveLength(1);
  });
});

describe("typing", () => {
  const typing = (isTyping: boolean): ServerEventMessage => ({
    event: "typing",
    payload: { chatId: "chat1", contactId: "bob", name: "Bob", isTyping },
  });

  it("says who is typing", () => {
    expect(applyServerEvent(newClient(), typing(true), idle)).toEqual([
      { type: "typing", chatId: "chat1", name: "Bob" },
    ]);
  });

  it("clears the name when they stop", () => {
    expect(applyServerEvent(newClient(), typing(false), idle)).toEqual([
      { type: "typing", chatId: "chat1", name: null },
    ]);
  });
});

describe("presence", () => {
  it("flips one contact online or offline", () => {
    const qc = newClient();
    qc.setQueryData<ContactDto[]>(keys.contacts, [
      contact({ id: "bob" }),
      contact({ id: "carol" }),
    ]);
    applyServerEvent(qc, { event: "presence", payload: { contactId: "bob", online: true } }, idle);
    expect(qc.getQueryData<ContactDto[]>(keys.contacts)?.map((c) => c.online)).toEqual([
      true,
      false,
    ]);
    applyServerEvent(qc, { event: "presence", payload: { contactId: "bob", online: false } }, idle);
    expect(qc.getQueryData<ContactDto[]>(keys.contacts)?.map((c) => c.online)).toEqual([
      false,
      false,
    ]);
  });

  it("does not invent a contact list that was never loaded", () => {
    const qc = newClient();
    applyServerEvent(qc, { event: "presence", payload: { contactId: "bob", online: true } }, idle);
    expect(qc.getQueryData(keys.contacts)).toBeUndefined();
  });
});

describe("status:new", () => {
  const event = (over: Partial<StatusDto> = {}): ServerEventMessage => ({
    event: "status:new",
    payload: { status: status(over) },
  });

  it("adds a status once, even if the event repeats", () => {
    const qc = newClient();
    qc.setQueryData<StatusDto[]>(keys.statuses, [status({ id: "s0" })]);
    applyServerEvent(qc, event({ id: "s1" }), idle);
    applyServerEvent(qc, event({ id: "s1" }), idle);
    expect(qc.getQueryData<StatusDto[]>(keys.statuses)?.map((s) => s.id)).toEqual(["s0", "s1"]);
  });

  it("does not invent a status list that was never loaded", () => {
    const qc = newClient();
    applyServerEvent(qc, event(), idle);
    expect(qc.getQueryData(keys.statuses)).toBeUndefined();
  });
});
