"use client";

import { useMemo, useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  chatMeta,
  compareChats,
  isChatBlocked,
  useChats,
  useForwardMessage,
} from "@/entities/chat";
import { useContactsById } from "@/entities/contact";
import { notify, useUi } from "@/lib/stores/ui";

export function ForwardForm() {
  const contactsById = useContactsById();
  const dialogData = useUi((s) => s.dialogData);
  const closeDialog = useUi((s) => s.closeDialog);
  const { data: allChats } = useChats();
  const forward = useForwardMessage();
  const [selected, setSelected] = useState<string[]>([]);

  const chats = useMemo(
    () => (allChats ?? []).filter((c) => !isChatBlocked(c, contactsById)).sort(compareChats),
    [allChats, contactsById],
  );

  const toggle = (id: string) =>
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  return (
    <div>
      <div className="scroll-thin -mx-2 max-h-72 overflow-y-auto px-2">
        {chats.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-sm">
            No chats to forward to. Start a chat first.
          </p>
        ) : (
          chats.map((chat) => {
            const meta = chatMeta(chat, contactsById);
            return (
              <label
                className="hover:bg-muted flex cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 transition-colors"
                key={chat.id}
              >
                <input
                  checked={selected.includes(chat.id)}
                  className="size-4 accent-[hsl(var(--primary))]"
                  onChange={() => toggle(chat.id)}
                  type="checkbox"
                />
                <Avatar group={meta.group} hue={meta.hue} name={meta.title} size="xs" />
                <span className="text-sm">{meta.title}</span>
              </label>
            );
          })
        )}
      </div>
      <div className="mt-5 flex items-center justify-between gap-3">
        <p className="text-muted-foreground text-xs">
          {selected.length === 0 ? "Pick at least one chat." : `${selected.length} selected`}
        </p>
        <Button
          disabled={selected.length === 0 || forward.isPending}
          onClick={() => {
            if (!dialogData.messageId) {
              return closeDialog();
            }
            forward.mutate(
              { messageId: dialogData.messageId, chatIds: selected },
              {
                onSuccess: () => {
                  notify(
                    selected.length === 1
                      ? "Message forwarded"
                      : `Message forwarded to ${selected.length} chats`,
                  );
                  closeDialog();
                },
              },
            );
          }}
          variant="primary"
        >
          Forward
        </Button>
      </div>
    </div>
  );
}
