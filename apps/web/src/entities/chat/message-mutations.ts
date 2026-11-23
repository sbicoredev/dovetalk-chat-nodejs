"use client";

import { type QueryClient, useMutation, useQueryClient } from "@tanstack/react-query";

import { useApi } from "@/lib/api/context";
import type {
  AttachmentDto,
  DeleteScope,
  MeDto,
  ReplyPreview,
  SendMessageInput,
} from "@/lib/api/types";
import { keys } from "@/lib/queries/keys";

import {
  appendMessage,
  asDeleted,
  type ClientMessage,
  lastLoadedMessage,
  mapMessages,
  markSendFailed,
  patchChat,
  refreshReplyPreviews,
  restoreChat,
  snapshotChat,
  toggleReactionIn,
} from "./cache";

const meIdOf = (qc: QueryClient) => qc.getQueryData<MeDto>(keys.me)?.id ?? "";

export interface SendVars {
  /** Shown in the optimistic bubble before the server answers. */
  attachment?: AttachmentDto | null;
  chatId: string;
  input: SendMessageInput;
  replyTo?: ReplyPreview | null;
}

/**
 * Shows the message at once, then swaps in the server's copy. If sending fails the bubble
 * stays, marked as failed, and calling `mutate` again with the same variables retries it.
 */
export function useSendMessage() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ chatId, input }: SendVars) => api.messages.send(chatId, input),
    onMutate: async ({ chatId, input, attachment, replyTo }) => {
      await qc.cancelQueries({ queryKey: keys.messages(chatId) });
      const optimistic: ClientMessage = {
        id: `pending-${input.clientId}`,
        chatId,
        clientId: input.clientId,
        senderId: meIdOf(qc),
        kind: input.kind,
        text: input.text?.trim() || null,
        duration: input.duration ?? null,
        bars: input.bars ?? null,
        attachment: attachment ?? null,
        createdAt: Date.now(),
        replyTo: replyTo ?? null,
        reactions: {},
        edited: false,
        deleted: false,
        forwarded: false,
        pending: true,
        input,
      };
      appendMessage(qc, optimistic);
      patchChat(qc, chatId, (c) => ({ ...c, lastMessage: optimistic }));
    },
    onSuccess: (message, { chatId }) => {
      appendMessage(qc, message);
      patchChat(qc, chatId, (c) => ({ ...c, lastMessage: message }));
    },
    onError: (_error, { chatId, input }) => markSendFailed(qc, chatId, input.clientId),
  });
}

/** Removes a message that failed to send. */
export function discardMessage(qc: QueryClient, chatId: string, clientId: string) {
  mapMessages(qc, chatId, (m) => (m.clientId === clientId ? null : m));
  patchChat(qc, chatId, (c) => ({ ...c, lastMessage: lastLoadedMessage(qc, chatId) }));
}

export function useEditMessage() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId, text }: { chatId: string; messageId: string; text: string }) =>
      api.messages.edit(messageId, text),
    onMutate: async ({ chatId, messageId, text }) => {
      await qc.cancelQueries({ queryKey: keys.messages(chatId) });
      const snapshot = snapshotChat(qc, chatId);
      const edit = (m: ClientMessage): ClientMessage => ({
        ...m,
        text: text.trim() || null,
        edited: true,
      });
      let edited: ClientMessage | undefined;
      mapMessages(qc, chatId, (m) => {
        if (m.id !== messageId) {
          return m;
        }
        edited = edit(m);
        return edited;
      });
      patchChat(qc, chatId, (c) =>
        c.lastMessage?.id === messageId ? { ...c, lastMessage: edit(c.lastMessage) } : c,
      );
      if (edited) {
        refreshReplyPreviews(qc, edited);
      }
      return { snapshot };
    },
    onError: (_error, { chatId }, context) => {
      if (context) {
        restoreChat(qc, chatId, context.snapshot);
      }
    },
    onSuccess: (message, { chatId }) => {
      mapMessages(qc, chatId, (m) => (m.id === message.id ? message : m));
      patchChat(qc, chatId, (c) =>
        c.lastMessage?.id === message.id ? { ...c, lastMessage: message } : c,
      );
      refreshReplyPreviews(qc, message);
    },
  });
}

export function useDeleteMessage() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId, scope }: { chatId: string; messageId: string; scope: DeleteScope }) =>
      api.messages.remove(messageId, scope),
    onMutate: async ({ chatId, messageId, scope }) => {
      await qc.cancelQueries({ queryKey: keys.messages(chatId) });
      const snapshot = snapshotChat(qc, chatId);
      if (scope === "me") {
        mapMessages(qc, chatId, (m) => (m.id === messageId ? null : m));
        patchChat(qc, chatId, (c) =>
          c.lastMessage?.id === messageId
            ? { ...c, lastMessage: lastLoadedMessage(qc, chatId) }
            : c,
        );
      } else {
        let deleted: ClientMessage | undefined;
        mapMessages(qc, chatId, (m) => {
          if (m.id !== messageId) {
            return m;
          }
          deleted = asDeleted(m);
          return deleted;
        });
        patchChat(qc, chatId, (c) =>
          c.lastMessage?.id === messageId ? { ...c, lastMessage: asDeleted(c.lastMessage) } : c,
        );
        if (deleted) {
          refreshReplyPreviews(qc, deleted);
        }
      }
      return { snapshot };
    },
    onError: (_error, { chatId }, context) => {
      if (context) {
        restoreChat(qc, chatId, context.snapshot);
      }
    },
  });
}

export function useToggleReaction() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId, emoji }: { chatId: string; messageId: string; emoji: string }) =>
      api.messages.toggleReaction(messageId, emoji),
    onMutate: async ({ chatId, messageId, emoji }) => {
      await qc.cancelQueries({ queryKey: keys.messages(chatId) });
      const snapshot = snapshotChat(qc, chatId);
      const userId = meIdOf(qc);
      mapMessages(qc, chatId, (m) =>
        m.id === messageId ? { ...m, reactions: toggleReactionIn(m.reactions, emoji, userId) } : m,
      );
      return { snapshot };
    },
    onError: (_error, { chatId }, context) => {
      if (context) {
        restoreChat(qc, chatId, context.snapshot);
      }
    },
    onSuccess: (message, { chatId }) =>
      mapMessages(qc, chatId, (m) => (m.id === message.id ? message : m)),
  });
}

export function useForwardMessage() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId, chatIds }: { messageId: string; chatIds: string[] }) =>
      api.messages.forward(messageId, chatIds),
    onSuccess: (_messages, { chatIds }) => {
      void qc.invalidateQueries({ queryKey: keys.chats });
      for (const id of chatIds) {
        void qc.invalidateQueries({ queryKey: keys.messages(id) });
      }
    },
  });
}
