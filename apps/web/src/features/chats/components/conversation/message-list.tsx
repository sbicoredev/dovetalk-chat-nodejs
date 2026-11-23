"use client";

// biome-ignore lint/correctness/noUnresolvedImports: false positive. Biome's resolver does not see the const exports (Fragment, StrictMode, Suspense) that @types/react declares inside its export= namespace; Fragment is a real export of react.
import { Fragment, type RefObject } from "react";

import { Button } from "@/components/ui/button";
import type { ClientMessage } from "@/entities/chat";
import type { ContactMap } from "@/entities/contact";
import { useMe } from "@/lib/auth/me";
import { useNow } from "@/lib/hooks/use-now";
import { dayBucket, dayLabel } from "@/lib/utils";

import type { Quote } from "../../types/message";
import { MessageBubble } from "../message/message-bubble";
import { TypingBubble } from "../message/typing-bubble";

interface Props {
  chatId: string;
  contactsById: ContactMap;
  currentMatchId: string | null;
  endRef: RefObject<HTMLDivElement | null>;
  flashId: string | null;
  group: boolean;
  hasEarlier: boolean;
  isLoadingEarlier: boolean;
  messages: ClientMessage[];
  onEdit: (message: ClientMessage) => void;
  onForward: (message: ClientMessage) => void;
  onJumpTo: (messageId: string) => void;
  onLoadEarlier: () => void;
  onReply: (message: ClientMessage) => void;
  quoteFor: (message: ClientMessage) => Quote | undefined;
  scrollerRef: RefObject<HTMLDivElement | null>;
  /** The search text to highlight, or an empty string when no search is showing matches. */
  searchQuery: string;
  title: string;
  topRef: RefObject<HTMLDivElement | null>;
  typingName: string | null;
}

/** Two neighbours belong to one run when the same person sent both on the same day. */
function joins(a: ClientMessage | undefined, b: ClientMessage, now: number) {
  return (
    !!a &&
    a.senderId === b.senderId &&
    a.kind !== "system" &&
    dayBucket(a.createdAt, now) === dayBucket(b.createdAt, now)
  );
}

export function MessageList({
  chatId,
  contactsById,
  currentMatchId,
  endRef,
  flashId,
  group,
  hasEarlier,
  isLoadingEarlier,
  messages,
  onEdit,
  onForward,
  onJumpTo,
  onLoadEarlier,
  onReply,
  quoteFor,
  scrollerRef,
  searchQuery,
  title,
  topRef,
  typingName,
}: Props) {
  const me = useMe();
  const now = useNow();
  let lastBucket = -1;

  return (
    <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-8" ref={scrollerRef}>
      <div aria-hidden="true" ref={topRef} />
      {hasEarlier ? (
        <div className="mb-3 flex justify-center">
          <Button disabled={isLoadingEarlier} onClick={onLoadEarlier} size="sm" variant="secondary">
            {isLoadingEarlier ? "Loading…" : "Load earlier messages"}
          </Button>
        </div>
      ) : null}
      {messages.length === 0 ? (
        <p className="text-muted-foreground mx-auto mt-10 max-w-xs text-center text-sm">
          No messages yet. Say hello to {title}.
        </p>
      ) : null}

      {messages.map((message, i) => {
        const bucket = dayBucket(message.createdAt, now);
        const showDay = bucket !== lastBucket;
        lastBucket = bucket;
        const prev = messages[i - 1];
        const next = messages[i + 1];

        return (
          <Fragment key={message.id}>
            {showDay ? (
              <div className="my-4 flex justify-center first:mt-0">
                <span className="border-border bg-surface text-muted-foreground rounded-full border px-3 py-1 text-xs">
                  {dayLabel(bucket)}
                </span>
              </div>
            ) : null}
            <MessageBubble
              chatId={chatId}
              firstInRun={!joins(prev, message, now)}
              flash={message.id === flashId}
              group={group}
              highlight={searchQuery}
              isCurrentMatch={message.id === currentMatchId}
              lastInRun={!joins(next, message, now)}
              message={message}
              mine={message.senderId === me.id}
              onEdit={onEdit}
              onForward={onForward}
              onJumpTo={onJumpTo}
              onReply={onReply}
              quote={quoteFor(message)}
              sender={contactsById.get(message.senderId)}
            />
          </Fragment>
        );
      })}

      {typingName ? <TypingBubble name={typingName} /> : null}
      <div ref={endRef} />
    </div>
  );
}
