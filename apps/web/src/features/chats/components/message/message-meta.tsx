"use client";

import { Loader2 } from "lucide-react";

import { Time } from "@/components/time";
import type { ClientMessage } from "@/entities/chat";

/** The small line at the bottom of a bubble: "Edited", then "Sending" or the time. */
export function MessageMeta({ message }: { message: ClientMessage }) {
  return (
    <p className="mt-0.5 flex items-center justify-end gap-1.5 text-right text-[11px] tabular-nums opacity-70">
      {message.edited && !message.deleted ? <span>Edited</span> : null}
      {message.pending ? (
        <span className="inline-flex items-center gap-1">
          <Loader2 aria-hidden="true" className="size-3 animate-spin" />
          Sending
        </span>
      ) : (
        <span>
          <Time ts={message.createdAt} />
        </span>
      )}
    </p>
  );
}
