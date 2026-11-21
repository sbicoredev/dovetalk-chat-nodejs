import { QueryClient } from "@tanstack/react-query";

import type { ChatDto, ContactDto, MessageDto, StatusDto } from "@/lib/api/types";
import type { ClientMessage, MessagesData } from "@/lib/queries/cache";
import { keys } from "@/lib/queries/keys";

export const ME = "me";

export function message(over: Partial<ClientMessage> = {}): ClientMessage {
  return {
    id: "m1",
    chatId: "chat1",
    clientId: null,
    senderId: "bob",
    kind: "text",
    text: "hello",
    createdAt: 1000,
    attachment: null,
    bars: null,
    duration: null,
    edited: false,
    deleted: false,
    forwarded: false,
    reactions: {},
    replyTo: null,
    ...over,
  };
}

export function chat(over: Partial<ChatDto> = {}): ChatDto {
  return {
    id: "chat1",
    type: "direct",
    name: null,
    hue: 10,
    memberIds: ["bob"],
    lastMessage: null,
    unread: 0,
    pinned: false,
    muted: false,
    archived: false,
    createdAt: 1,
    ...over,
  };
}

export function contact(over: Partial<ContactDto> = {}): ContactDto {
  return {
    id: "bob",
    name: "Bob",
    phone: "+1 555 010 0100",
    about: "",
    hue: 10,
    avatarUrl: null,
    online: false,
    blocked: false,
    saved: true,
    ...over,
  };
}

export function status(over: Partial<StatusDto> = {}): StatusDto {
  return { id: "s1", ownerId: "bob", text: "hi", color: 0, createdAt: 1, seen: false, ...over };
}

/** Pages are stored newest first, and each page oldest first, as the app loads them. */
export function pagesOf(...pages: MessageDto[][]): MessagesData {
  return {
    pageParams: pages.map((_, i) => (i === 0 ? null : `cursor-${i}`)),
    pages: pages.map((items, i) => ({
      items,
      nextCursor: i === pages.length - 1 ? null : `cursor-${i + 1}`,
    })),
  };
}

export function newClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Number.POSITIVE_INFINITY } },
  });
}

export function seedMessages(qc: QueryClient, chatId: string, data: MessagesData) {
  qc.setQueryData(keys.messages(chatId), data);
}

/** Everything loaded for a chat, oldest first. */
export function loadedMessages(qc: QueryClient, chatId: string): ClientMessage[] {
  const data = qc.getQueryData<MessagesData>(keys.messages(chatId));
  return (data?.pages ?? [])
    .slice()
    .reverse()
    .flatMap((p) => p.items);
}
