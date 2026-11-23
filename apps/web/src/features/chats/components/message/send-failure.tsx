"use client";

import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle } from "lucide-react";

import type { ClientMessage } from "@/entities/chat";
import { discardMessage, useSendMessage } from "@/entities/chat";

interface Props {
  chatId: string;
  message: ClientMessage;
}

/** Shown under a message that could not be sent, with a way to retry or drop it. */
export function SendFailure({ chatId, message }: Props) {
  const qc = useQueryClient();
  const send = useSendMessage();

  return (
    <div className="text-danger mt-1 flex items-center gap-2 px-1 text-xs" role="alert">
      <AlertCircle aria-hidden="true" className="size-3.5" />
      <span>Not sent.</span>
      <button
        className="font-semibold underline underline-offset-2"
        onClick={() =>
          message.input &&
          send.mutate({
            chatId,
            input: message.input,
            attachment: message.attachment,
            replyTo: message.replyTo,
          })
        }
        type="button"
      >
        Retry
      </button>
      <button
        className="font-semibold underline underline-offset-2"
        onClick={() => message.clientId && discardMessage(qc, chatId, message.clientId)}
        type="button"
      >
        Discard
      </button>
    </div>
  );
}
