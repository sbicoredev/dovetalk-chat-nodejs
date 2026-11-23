"use client";

import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

import { useApi } from "@/lib/api/context";
import { MESSAGE_PAGE_SIZE } from "@/lib/constants";
import { keys } from "@/lib/queries/keys";

import { type ClientMessagePage, flattenMessages, withUnsent } from "./cache";

export function useChats() {
  const api = useApi();
  return useQuery({ queryKey: keys.chats, queryFn: () => api.chats.list() });
}

/** `data` is `undefined` while loading and `null` when the chat doesn't exist. */
export function useChat(chatId: string) {
  const api = useApi();
  return useQuery({
    queryKey: keys.chats,
    queryFn: () => api.chats.list(),
    select: (chats) => chats.find((c) => c.id === chatId) ?? null,
  });
}

/**
 * Messages come in pages, newest page first. `messages` is every loaded message, oldest first.
 * Call `fetchNextPage` to load older ones.
 */
export function useMessages(chatId: string) {
  const api = useApi();
  const qc = useQueryClient();
  const query = useInfiniteQuery({
    queryKey: keys.messages(chatId),
    queryFn: async ({ pageParam }): Promise<ClientMessagePage> => {
      const page: ClientMessagePage = await api.chats.messages(chatId, {
        before: pageParam,
        limit: MESSAGE_PAGE_SIZE,
      });
      // Only the newest page (no cursor) has room for messages that are not on the server yet.
      return pageParam === null ? withUnsent(page, qc.getQueryData(keys.messages(chatId))) : page;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    staleTime: 60_000,
  });
  const messages = useMemo(() => flattenMessages(query.data), [query.data]);
  return { ...query, messages };
}
