"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { useCreateChat } from "@/entities/chat";
import { isSavedContact, useContacts } from "@/entities/contact";
import { useUi } from "@/lib/stores/ui";

export function NewChatForm() {
  const router = useRouter();
  const closeDialog = useUi((s) => s.closeDialog);
  const { data } = useContacts();
  const createChat = useCreateChat();
  const [query, setQuery] = useState("");

  const contacts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? [])
      .filter(isSavedContact)
      .filter((c) => !q || c.name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [data, query]);

  return (
    <div>
      <Input
        aria-label="Search contacts"
        autoFocus
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search contacts"
        value={query}
      />
      <div className="scroll-thin -mx-2 mt-3 max-h-72 overflow-y-auto px-2">
        {contacts.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-sm">
            No contacts match “{query}”.
          </p>
        ) : (
          contacts.map((c) => (
            <button
              className="hover:bg-muted flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors"
              disabled={createChat.isPending}
              key={c.id}
              onClick={() =>
                createChat.mutate(
                  { type: "direct", contactId: c.id },
                  {
                    onSuccess: (chat) => {
                      closeDialog();
                      router.push(`/chat/${chat.id}`);
                    },
                  },
                )
              }
              type="button"
            >
              <Avatar hue={c.hue} name={c.name} size="sm" src={c.avatarUrl ?? undefined} />
              <span className="font-display text-[15px] font-semibold">{c.name}</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
