"use client";

import { UserMinus, UserPlus } from "lucide-react";
import { useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAddMembers, useChats, useRemoveMember, useUpdateChat } from "@/entities/chat";
import { isSavedContact, useContacts, useContactsById } from "@/entities/contact";
import { useMe } from "@/lib/auth/me";
import { useUi } from "@/lib/stores/ui";

export function GroupInfoForm() {
  const contactsById = useContactsById();
  const dialogData = useUi((s) => s.dialogData);
  const closeDialog = useUi((s) => s.closeDialog);
  const me = useMe();
  const { data: chats } = useChats();
  const { data: contacts = [] } = useContacts();
  const updateChat = useUpdateChat();
  const addMembers = useAddMembers();
  const removeMember = useRemoveMember();
  const chat = chats?.find((c) => c.id === dialogData.chatId);
  const [name, setName] = useState(chat?.name ?? "");
  const [adding, setAdding] = useState(false);
  const [toAdd, setToAdd] = useState<string[]>([]);

  if (chat?.type !== "group") {
    return <p className="text-muted-foreground text-sm">This group no longer exists.</p>;
  }

  const candidates = contacts
    .filter((c) => isSavedContact(c) && !chat.memberIds.includes(c.id))
    .sort((a, b) => a.name.localeCompare(b.name));
  const nameChanged = name.trim() !== "" && name.trim() !== chat.name;
  const canRemove = chat.memberIds.length > 2;

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-sm font-medium" htmlFor="group-rename">
          Group name
        </label>
        <div className="mt-1.5 flex gap-2">
          <Input
            id="group-rename"
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            value={name}
          />
          <Button
            disabled={!nameChanged}
            onClick={() => updateChat.mutate({ id: chat.id, input: { name: name.trim() } })}
            variant="primary"
          >
            Save
          </Button>
        </div>
      </div>

      <section aria-label="Members">
        <div className="flex items-center justify-between pb-1">
          <h3 className="font-display text-sm font-semibold">
            {chat.memberIds.length + 1} members
          </h3>
          {candidates.length > 0 && !adding ? (
            <Button onClick={() => setAdding(true)} size="sm">
              <UserPlus className="size-4" />
              Add members
            </Button>
          ) : null}
        </div>

        {adding ? (
          <div className="border-border mb-3 rounded-xl border p-2">
            <div className="scroll-thin max-h-44 overflow-y-auto">
              {candidates.map((c) => (
                <label
                  className="hover:bg-muted flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 transition-colors"
                  key={c.id}
                >
                  <input
                    checked={toAdd.includes(c.id)}
                    className="size-4 accent-[hsl(var(--primary))]"
                    onChange={() =>
                      setToAdd((cur) =>
                        cur.includes(c.id) ? cur.filter((x) => x !== c.id) : [...cur, c.id],
                      )
                    }
                    type="checkbox"
                  />
                  <Avatar hue={c.hue} name={c.name} size="xs" />
                  <span className="text-sm">{c.name}</span>
                </label>
              ))}
            </div>
            <div className="mt-2 flex justify-end gap-2">
              <Button
                onClick={() => {
                  setAdding(false);
                  setToAdd([]);
                }}
                size="sm"
              >
                Cancel
              </Button>
              <Button
                disabled={toAdd.length === 0}
                onClick={() => {
                  addMembers.mutate({ id: chat.id, memberIds: toAdd });
                  setAdding(false);
                  setToAdd([]);
                }}
                size="sm"
                variant="primary"
              >
                Add {toAdd.length > 0 ? toAdd.length : ""}
              </Button>
            </div>
          </div>
        ) : null}

        <ul className="space-y-0.5">
          <li className="flex items-center gap-3 rounded-lg px-1 py-1.5">
            <Avatar hue={me.hue} name="You" size="xs" src={me.avatarUrl ?? undefined} />
            <span className="flex-1 text-sm">You</span>
          </li>
          {chat.memberIds.map((id) => {
            const c = contactsById.get(id);
            if (!c) {
              return null;
            }
            return (
              <li className="flex items-center gap-3 rounded-lg px-1 py-1.5" key={id}>
                <Avatar hue={c.hue} name={c.name} size="xs" />
                <span className="flex-1 text-sm">{c.name}</span>
                <Button
                  aria-label={`Remove ${c.name} from the group`}
                  disabled={!canRemove}
                  onClick={() => removeMember.mutate({ id: chat.id, contactId: id })}
                  size="icon-sm"
                  title={canRemove ? undefined : "A group needs at least two other members"}
                  variant="ghost"
                >
                  <UserMinus className="size-4" />
                </Button>
              </li>
            );
          })}
        </ul>
        {canRemove ? null : (
          <p className="text-muted-foreground mt-2 text-xs">
            A group keeps at least two other members. Add someone before removing more.
          </p>
        )}
      </section>

      <div className="flex justify-end">
        <Button onClick={closeDialog} variant="primary">
          Done
        </Button>
      </div>
    </div>
  );
}
