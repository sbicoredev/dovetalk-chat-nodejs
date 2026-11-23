"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Copy, CornerUpLeft, Forward, Pencil, Trash2 } from "lucide-react";

import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import type { ClientMessage } from "@/entities/chat";
import { discardMessage, useDeleteMessage } from "@/entities/chat";
import { useMe } from "@/lib/auth/me";
import { notify } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";

import { REACTIONS } from "../../constants";

interface Props {
  chatId: string;
  message: ClientMessage;
  mine: boolean;
  onEdit: (message: ClientMessage) => void;
  onForward: (message: ClientMessage) => void;
  onReply: (message: ClientMessage) => void;
  onToggleReaction: (emoji: string) => void;
}

export function MessageActions({
  chatId,
  message,
  mine,
  onEdit,
  onForward,
  onReply,
  onToggleReaction,
}: Props) {
  const me = useMe();
  const qc = useQueryClient();
  const remove = useDeleteMessage();
  const { deleted } = message;
  const unsent = !!message.pending || !!message.failed;
  const copyable = !deleted && !!message.text;
  const editable = mine && !deleted && !unsent && message.kind !== "voice";
  const copyText = (value: string) => {
    navigator.clipboard.writeText(value).then(
      () => notify("Copied to clipboard"),
      () => notify("Couldn't copy. Select the text and copy it yourself."),
    );
  };

  return (
    <Menu>
      <MenuTrigger
        render={
          <button
            aria-label="Message actions"
            className="text-muted-foreground hover:bg-muted grid size-7 shrink-0 place-items-center rounded-full opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100 pointer-coarse:opacity-100"
            type="button"
          />
        }
      >
        <ChevronDown className="size-4" />
      </MenuTrigger>
      <MenuContent align={mine ? "end" : "start"}>
        {deleted || unsent ? null : (
          <>
            <MenuGroup aria-label="React" className="flex gap-0.5 px-0.5 pb-0.5">
              {REACTIONS.map((emoji) => (
                <MenuItem
                  aria-label={`React with ${emoji}`}
                  className={cn(
                    "size-9 justify-center px-0 py-0 text-lg",
                    message.reactions[emoji]?.includes(me.id) && "bg-muted",
                  )}
                  key={emoji}
                  onClick={() => onToggleReaction(emoji)}
                >
                  {emoji}
                </MenuItem>
              ))}
            </MenuGroup>
            <MenuSeparator />
            <MenuItem icon={<CornerUpLeft className="size-4" />} onClick={() => onReply(message)}>
              Reply
            </MenuItem>
            {copyable ? (
              <MenuItem
                icon={<Copy className="size-4" />}
                onClick={() => copyText(message.text ?? "")}
              >
                Copy text
              </MenuItem>
            ) : null}
            <MenuItem icon={<Forward className="size-4" />} onClick={() => onForward(message)}>
              Forward
            </MenuItem>
            {editable ? (
              <MenuItem icon={<Pencil className="size-4" />} onClick={() => onEdit(message)}>
                Edit
              </MenuItem>
            ) : null}
            <MenuSeparator />
          </>
        )}
        {unsent && !message.failed ? null : (
          <MenuItem
            danger
            icon={<Trash2 className="size-4" />}
            onClick={() => {
              if (message.failed && message.clientId) {
                discardMessage(qc, chatId, message.clientId);
                return;
              }
              remove.mutate({ chatId, messageId: message.id, scope: "me" });
              notify("Message deleted for you");
            }}
          >
            {message.failed ? "Discard" : "Delete for me"}
          </MenuItem>
        )}
        {mine && !deleted && !unsent ? (
          <MenuItem
            danger
            icon={<Trash2 className="size-4" />}
            onClick={() => {
              remove.mutate({ chatId, messageId: message.id, scope: "everyone" });
              notify("Message deleted for everyone");
            }}
          >
            Delete for everyone
          </MenuItem>
        ) : null}
      </MenuContent>
    </Menu>
  );
}
