"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateChat } from "@/entities/chat";
import { isSavedContact, useContacts } from "@/entities/contact";
import { useUi } from "@/lib/stores/ui";

export function NewGroupForm() {
  const router = useRouter();
  const closeDialog = useUi((s) => s.closeDialog);
  const { data } = useContacts();
  const createChat = useCreateChat();
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<string[]>([]);

  const contacts = useMemo(
    () => (data ?? []).filter(isSavedContact).sort((a, b) => a.name.localeCompare(b.name)),
    [data],
  );
  const canCreate = name.trim().length > 0 && selected.length >= 2 && !createChat.isPending;

  const toggle = (id: string) =>
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!canCreate) {
          return;
        }
        createChat.mutate(
          { type: "group", name: name.trim(), memberIds: selected },
          {
            onSuccess: (chat) => {
              closeDialog();
              router.push(`/chat/${chat.id}`);
            },
          },
        );
      }}
    >
      <label className="block text-sm font-medium" htmlFor="group-name">
        Group name
      </label>
      <Input
        autoFocus
        className="mt-1.5"
        id="group-name"
        maxLength={40}
        onChange={(e) => setName(e.target.value)}
        placeholder="Weekend plans"
        value={name}
      />

      <fieldset className="mt-4">
        <legend className="text-sm font-medium">
          Members{" "}
          <span className="text-muted-foreground font-normal">({selected.length} selected)</span>
        </legend>
        <div className="scroll-thin -mx-2 mt-1.5 max-h-56 overflow-y-auto px-2">
          {contacts.map((c) => (
            <label
              className="hover:bg-muted flex cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 transition-colors"
              key={c.id}
            >
              <input
                checked={selected.includes(c.id)}
                className="size-4 accent-[hsl(var(--primary))]"
                onChange={() => toggle(c.id)}
                type="checkbox"
              />
              <Avatar hue={c.hue} name={c.name} size="xs" />
              <span className="text-sm">{c.name}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-5 flex items-center justify-between gap-3">
        <p className="text-muted-foreground text-xs">
          {canCreate ? "Ready to create." : "Add a name and pick at least two people."}
        </p>
        <Button disabled={!canCreate} type="submit" variant="primary">
          Create group
        </Button>
      </div>
    </form>
  );
}
