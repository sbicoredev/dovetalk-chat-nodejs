"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useApi } from "@/lib/api/context";
import type { ChatDto, CreateChatInput, UpdateChatInput } from "@/lib/api/types";
import { keys } from "@/lib/queries/keys";

import {
  type MessagesData,
  patchChat,
  restoreChat,
  snapshotChat,
  updateChats,
  upsertChat,
} from "./cache";

export function useCreateChat() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateChatInput) => api.chats.create(input),
    onSuccess: (chat) => {
      upsertChat(qc, chat);
      void qc.invalidateQueries({ queryKey: keys.messages(chat.id) });
    },
  });
}

export function useUpdateChat() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateChatInput }) =>
      api.chats.update(id, input),
    onMutate: async ({ id, input }) => {
      await qc.cancelQueries({ queryKey: keys.chats });
      const previous = qc.getQueryData<ChatDto[]>(keys.chats);
      const { archived, pinned, muted } = input;
      patchChat(qc, id, (c) => ({
        ...c,
        ...(archived !== undefined && { archived }),
        ...(pinned !== undefined && { pinned }),
        ...(muted !== undefined && { muted }),
      }));
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) {
        qc.setQueryData(keys.chats, context.previous);
      }
    },
    onSuccess: (chat, { id, input }) => {
      upsertChat(qc, chat);
      // Renaming a group adds a notice to the conversation.
      if (input.name !== undefined) {
        void qc.invalidateQueries({ queryKey: keys.messages(id) });
      }
    },
  });
}

export function useDeleteChat() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.chats.remove(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: keys.chats });
      const previous = qc.getQueryData<ChatDto[]>(keys.chats);
      updateChats(qc, (chats) => chats.filter((c) => c.id !== id));
      return { previous };
    },
    onError: (_error, _id, context) => {
      if (context?.previous) {
        qc.setQueryData(keys.chats, context.previous);
      }
    },
    onSuccess: (_void, id) => qc.removeQueries({ queryKey: keys.messages(id) }),
  });
}

export function useClearChat() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.chats.clear(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: keys.messages(id) });
      const snapshot = snapshotChat(qc, id);
      qc.setQueryData<MessagesData>(keys.messages(id), {
        pages: [{ items: [], nextCursor: null }],
        pageParams: [null],
      });
      patchChat(qc, id, (c) => ({ ...c, lastMessage: null, unread: 0 }));
      return { snapshot };
    },
    onError: (_error, id, context) => {
      if (context) {
        restoreChat(qc, id, context.snapshot);
      }
    },
  });
}

/** Tells the server the chat was read. Failures are not worth a toast. */
export function useMarkRead() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.chats.markRead(id),
    meta: { silent: true },
    onMutate: (id) => patchChat(qc, id, (c) => (c.unread > 0 ? { ...c, unread: 0 } : c)),
  });
}

export function useAddMembers() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, memberIds }: { id: string; memberIds: string[] }) =>
      api.chats.addMembers(id, memberIds),
    onSuccess: (chat) => {
      upsertChat(qc, chat);
      void qc.invalidateQueries({ queryKey: keys.messages(chat.id) });
    },
  });
}

export function useRemoveMember() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, contactId }: { id: string; contactId: string }) =>
      api.chats.removeMember(id, contactId),
    onSuccess: (chat) => {
      upsertChat(qc, chat);
      void qc.invalidateQueries({ queryKey: keys.messages(chat.id) });
    },
  });
}
