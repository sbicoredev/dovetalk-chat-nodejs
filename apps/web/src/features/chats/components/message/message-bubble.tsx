"use client";

import { Forward } from "lucide-react";
import type { CSSProperties } from "react";

import type { ClientMessage } from "@/entities/chat";
import { useToggleReaction } from "@/entities/chat";
import type { ContactDto } from "@/lib/api/types";
import { useMe } from "@/lib/auth/me";
import { cn, firstName } from "@/lib/utils";

import type { Quote } from "../../types/message";
import { MessageActions } from "./message-actions";
import { MessageContent } from "./message-content";
import { MessageMeta } from "./message-meta";
import { MessageReactions } from "./message-reactions";
import { ReplyQuote } from "./reply-quote";
import { SendFailure } from "./send-failure";

interface Props {
  chatId: string;
  firstInRun: boolean;
  /** True briefly after jumping to this message from a reply quote. */
  flash: boolean;
  group: boolean;
  /** Search text to highlight inside this message. */
  highlight: string;
  /** True when this is the search match currently in focus. */
  isCurrentMatch: boolean;
  lastInRun: boolean;
  message: ClientMessage;
  mine: boolean;
  onEdit: (message: ClientMessage) => void;
  onForward: (message: ClientMessage) => void;
  onJumpTo: (messageId: string) => void;
  onReply: (message: ClientMessage) => void;
  quote?: Quote;
  sender?: ContactDto;
}

export function MessageBubble(props: Props) {
  const {
    chatId,
    message,
    mine,
    firstInRun,
    lastInRun,
    group,
    sender,
    quote,
    highlight,
    isCurrentMatch,
    flash,
    onReply,
    onEdit,
    onForward,
    onJumpTo,
  } = props;
  const me = useMe();
  const toggle = useToggleReaction();
  const toggleReaction = (emoji: string) => toggle.mutate({ chatId, messageId: message.id, emoji });

  if (message.kind === "system") {
    return (
      <div className="my-3 flex justify-center" id={`msg-${message.id}`}>
        <span className="bg-muted text-muted-foreground rounded-full px-3 py-1 text-xs">
          {message.text}
        </span>
      </div>
    );
  }

  const { deleted } = message;
  const reactions = Object.entries(message.reactions);

  const actions = (
    <MessageActions
      chatId={chatId}
      message={message}
      mine={mine}
      onEdit={onEdit}
      onForward={onForward}
      onReply={onReply}
      onToggleReaction={toggleReaction}
    />
  );

  return (
    <div
      className={cn(
        "group flex items-center gap-1",
        mine ? "justify-end" : "justify-start",
        firstInRun ? "mt-3" : "mt-0.5",
        reactions.length > 0 && "mb-2",
      )}
      id={`msg-${message.id}`}
    >
      {mine ? actions : null}

      <div
        className={cn(
          "flex max-w-[82%] flex-col md:max-w-[70%]",
          mine ? "items-end" : "items-start",
        )}
      >
        <div
          className={cn(
            "rounded-[18px] px-3.5 py-2 text-[15px] leading-snug shadow-sm transition-shadow",
            mine ? "bg-primary text-primary-foreground" : "bg-bubble-in text-foreground",
            lastInRun && (mine ? "rounded-br-[5px]" : "rounded-bl-[5px]"),
            flash && "ring-accent ring-2",
          )}
        >
          {group && !mine && firstInRun && sender ? (
            <p
              className="mb-0.5 text-xs font-semibold text-[hsl(var(--h)_55%_36%)] dark:text-[hsl(var(--h)_70%_72%)]"
              style={{ "--h": sender.hue } as CSSProperties}
            >
              {firstName(sender.name)}
            </p>
          ) : null}

          {message.forwarded && !deleted ? (
            <p className="mb-0.5 flex items-center gap-1 text-xs italic opacity-75">
              <Forward className="size-3" />
              Forwarded
            </p>
          ) : null}

          {quote ? <ReplyQuote mine={mine} onJumpTo={onJumpTo} quote={quote} /> : null}

          <MessageContent
            highlight={highlight}
            isCurrentMatch={isCurrentMatch}
            message={message}
            mine={mine}
          />

          <MessageMeta message={message} />
        </div>

        {message.failed ? <SendFailure chatId={chatId} message={message} /> : null}

        <MessageReactions meId={me.id} onToggle={toggleReaction} reactions={reactions} />
      </div>

      {mine ? null : actions}
    </div>
  );
}
