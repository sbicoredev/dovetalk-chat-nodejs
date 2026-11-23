"use client";

import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Ban,
  Bell,
  BellOff,
  EllipsisVertical,
  Eraser,
  Phone,
  Pin,
  PinOff,
  Search,
  Trash2,
  Video,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { type chatMeta, useClearChat, useDeleteChat, useUpdateChat } from "@/entities/chat";
import { type ContactMap, useSetBlocked } from "@/entities/contact";
import type { ChatDto, ContactDto } from "@/lib/api/types";
import { useUi } from "@/lib/stores/ui";
import { firstName } from "@/lib/utils";

export type ChatMeta = ReturnType<typeof chatMeta>;

/** The line under the chat title: who is in a group, or whether the person is online. */
export function subtitleFor(
  chat: ChatDto,
  meta: ChatMeta,
  blocked: boolean,
  contactsById: ContactMap,
) {
  if (meta.group) {
    return [
      "You",
      ...chat.memberIds.map((m) => firstName(contactsById.get(m)?.name ?? "Someone")),
    ].join(", ");
  }
  if (blocked) {
    return "Blocked";
  }
  return meta.online ? "Online" : "Offline";
}

interface Props {
  blocked: boolean;
  chat: ChatDto;
  contact: ContactDto | undefined;
  findOpen: boolean;
  meta: ChatMeta;
  onToggleFind: () => void;
  subtitle: string;
}

export function ConversationHeader({
  chat,
  meta,
  subtitle,
  contact,
  blocked,
  findOpen,
  onToggleFind,
}: Props) {
  const router = useRouter();
  const startCall = useUi((s) => s.startCall);
  const openDialog = useUi((s) => s.openDialog);
  const updateChat = useUpdateChat();
  const setBlocked = useSetBlocked();
  const clearChat = useClearChat();
  const deleteChat = useDeleteChat();

  const titleContent = (
    <>
      <Avatar
        group={meta.group}
        hue={meta.hue}
        name={meta.title}
        online={meta.online}
        src={meta.avatarUrl}
      />
      <div className="min-w-0 flex-1">
        <h1 className="font-display truncate text-lg leading-tight font-semibold">{meta.title}</h1>
        <p className="text-muted-foreground truncate text-sm">{subtitle}</p>
      </div>
    </>
  );
  const titleClass =
    "-m-1 flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left transition-colors hover:bg-muted/60";

  return (
    <header className="border-border bg-surface flex items-center gap-1.5 border-b px-3 py-3 md:gap-2 md:px-5">
      <Link aria-label="Back to chats" className="md:hidden" href="/">
        <Button size="icon" tabIndex={-1} variant="ghost">
          <ArrowLeft className="size-5" />
        </Button>
      </Link>

      {meta.group ? (
        <button
          aria-label={`Group info for ${meta.title}`}
          className={titleClass}
          onClick={() => openDialog("groupInfo", { chatId: chat.id })}
          type="button"
        >
          {titleContent}
        </button>
      ) : contact ? (
        <Link
          aria-label={`Contact info for ${meta.title}`}
          className={titleClass}
          href={`/contacts/${contact.id}`}
        >
          {titleContent}
        </Link>
      ) : (
        <div className={titleClass}>{titleContent}</div>
      )}

      <Button
        aria-label="Search in chat"
        aria-pressed={findOpen}
        onClick={onToggleFind}
        size="icon"
        variant="ghost"
      >
        <Search className="size-5" />
      </Button>
      <Button
        aria-label="Voice call"
        disabled={blocked}
        onClick={() =>
          startCall({ name: meta.title, hue: meta.hue, group: meta.group, mode: "voice" })
        }
        size="icon"
        variant="ghost"
      >
        <Phone className="size-5" />
      </Button>
      <Button
        aria-label="Video call"
        disabled={blocked}
        onClick={() =>
          startCall({ name: meta.title, hue: meta.hue, group: meta.group, mode: "video" })
        }
        size="icon"
        variant="ghost"
      >
        <Video className="size-5" />
      </Button>
      <Menu>
        <MenuTrigger render={<Button aria-label="Chat options" size="icon" variant="ghost" />}>
          <EllipsisVertical className="size-5" />
        </MenuTrigger>
        <MenuContent>
          <MenuItem
            icon={chat.pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />}
            onClick={() => updateChat.mutate({ id: chat.id, input: { pinned: !chat.pinned } })}
          >
            {chat.pinned ? "Unpin chat" : "Pin chat"}
          </MenuItem>
          <MenuItem
            icon={chat.muted ? <Bell className="size-4" /> : <BellOff className="size-4" />}
            onClick={() => updateChat.mutate({ id: chat.id, input: { muted: !chat.muted } })}
          >
            {chat.muted ? "Unmute notifications" : "Mute notifications"}
          </MenuItem>
          <MenuItem
            icon={
              chat.archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />
            }
            onClick={() => {
              updateChat.mutate({ id: chat.id, input: { archived: !chat.archived } });
              if (!chat.archived) {
                router.push("/");
              }
            }}
          >
            {chat.archived ? "Unarchive chat" : "Archive chat"}
          </MenuItem>
          {contact ? (
            <MenuItem
              icon={<Ban className="size-4" />}
              onClick={() => setBlocked.mutate({ id: contact.id, blocked: !contact.blocked })}
            >
              {contact.blocked ? "Unblock contact" : "Block contact"}
            </MenuItem>
          ) : null}
          <MenuSeparator />
          <MenuItem icon={<Eraser className="size-4" />} onClick={() => clearChat.mutate(chat.id)}>
            Clear messages
          </MenuItem>
          <MenuItem
            danger
            icon={<Trash2 className="size-4" />}
            onClick={() => {
              deleteChat.mutate(chat.id);
              router.push("/");
            }}
          >
            Delete chat
          </MenuItem>
        </MenuContent>
      </Menu>
    </header>
  );
}
