"use client";

import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { ListError, ListSkeleton } from "@/components/chat-list-state";
import { NotFoundPanel } from "@/components/not-found-panel";
import { Button } from "@/components/ui/button";
import {
  type ClientMessage,
  chatMeta,
  describeMessage,
  isChatBlocked,
  senderLabel,
  useChat,
  useMarkRead,
  useMessages,
} from "@/entities/chat";
import { useContactsById, useSetBlocked } from "@/entities/contact";
import { errorMessage } from "@/lib/api/errors";
import { useMe } from "@/lib/auth/me";
import { notify, useUi } from "@/lib/stores/ui";

import { useConversationScroll } from "../../hooks/use-conversation-scroll";
import { useMessageSearch } from "../../hooks/use-message-search";
import type { EditDraft, ReplyDraft } from "../../types/composer";
import type { Quote } from "../../types/message";
import { Composer } from "../composer/composer";
import { ConversationHeader, subtitleFor } from "./conversation-header";
import { MessageList } from "./message-list";
import { SearchBar } from "./search-bar";

export function Conversation() {
  const { id } = useParams<{ id: string }>();
  // Keyed by chat so reply, edit and search state reset when you switch chats.
  return <ConversationBody id={id} key={id} />;
}

function ConversationBody({ id }: { id: string }) {
  const me = useMe();
  const contactsById = useContactsById();
  const openDialog = useUi((s) => s.openDialog);
  const setActive = useUi((s) => s.setActiveChat);
  const typingName = useUi((s) => s.typing[id] ?? null);

  const { data: chat } = useChat(id);
  const history = useMessages(id);
  const { messages } = history;
  const setBlocked = useSetBlocked();
  const markRead = useMarkRead();

  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [reply, setReply] = useState<ReplyDraft | null>(null);
  const [editing, setEditing] = useState<EditDraft | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);

  useEffect(() => {
    setActive(id);
    return () => setActive(null);
  }, [id, setActive]);

  useEffect(
    () => () => {
      if (flashTimer.current) {
        clearTimeout(flashTimer.current);
      }
    },
    [],
  );

  // Opening a chat, or getting a message while it is open, marks it read.
  const unread = chat?.unread ?? 0;
  const { mutate: markChatRead } = markRead;
  useEffect(() => {
    if (unread > 0) {
      markChatRead(id);
    }
  }, [unread, id, markChatRead]);

  const search = useMessageSearch(messages, !!chat);
  const { scrollerRef, topRef, endRef, loadEarlier } = useConversationScroll({
    history,
    messages,
    typingName,
    id,
    searching: search.searching,
  });

  if (chat === undefined || history.isPending) {
    return history.isError ? (
      <ListError message={errorMessage(history.error)} onRetry={() => void history.refetch()} />
    ) : (
      <ListSkeleton />
    );
  }
  if (!chat) {
    return (
      <NotFoundPanel
        body="It may have been deleted. Go back to your chats to pick another one."
        href="/"
        label="Back to chats"
        title="This chat is gone"
      />
    );
  }

  const meta = chatMeta(chat, contactsById);
  const contactId = chat.type === "direct" ? chat.memberIds[0] : undefined;
  const contact = contactId ? contactsById.get(contactId) : undefined;
  const blocked = isChatBlocked(chat, contactsById);

  const label = (senderId: string) => senderLabel(senderId, me.id, contactsById);

  const quoteFor = (m: ClientMessage): Quote | undefined => {
    const r = m.replyTo;
    if (!r) {
      return undefined;
    }
    return {
      id: r.id,
      label: label(r.senderId),
      snippet: describeMessage({
        kind: r.kind,
        text: r.text,
        deleted: r.deleted,
        attachmentName: r.text,
      }),
    };
  };

  const jumpTo = (messageId: string) => {
    const el = document.getElementById(`msg-${messageId}`);
    if (!el) {
      notify("That message is further back. Load earlier messages to see it.");
      return;
    }
    el.scrollIntoView({ block: "center" });
    setFlashId(messageId);
    if (flashTimer.current) {
      clearTimeout(flashTimer.current);
    }
    flashTimer.current = setTimeout(() => setFlashId(null), 1400);
  };

  return (
    <>
      <ConversationHeader
        blocked={blocked}
        chat={chat}
        contact={contact}
        findOpen={search.findOpen}
        meta={meta}
        onToggleFind={search.toggleFind}
        subtitle={subtitleFor(chat, meta, blocked, contactsById)}
      />

      {search.findOpen ? (
        <SearchBar
          currentIndex={search.currentIndex}
          matchCount={search.matches.length}
          onClose={search.closeFind}
          onQueryChange={search.changeQuery}
          onStep={search.step}
          query={search.query}
        />
      ) : null}

      <MessageList
        chatId={chat.id}
        contactsById={contactsById}
        currentMatchId={search.currentMatchId}
        endRef={endRef}
        flashId={flashId}
        group={meta.group}
        hasEarlier={!!history.hasNextPage}
        isLoadingEarlier={history.isFetchingNextPage}
        messages={messages}
        onEdit={(m) => {
          setReply(null);
          setEditing({ id: m.id, text: m.text ?? "", allowEmpty: m.kind !== "text" });
        }}
        onForward={(m) => openDialog("forward", { chatId: chat.id, messageId: m.id })}
        onJumpTo={jumpTo}
        onLoadEarlier={loadEarlier}
        onReply={(m) => {
          setEditing(null);
          setReply({
            preview: {
              id: m.id,
              senderId: m.senderId,
              kind: m.kind,
              text: m.text ?? m.attachment?.name ?? null,
              deleted: m.deleted,
            },
            label: label(m.senderId),
            snippet: describeMessage({
              kind: m.kind,
              text: m.text,
              deleted: m.deleted,
              attachmentName: m.attachment?.name,
            }),
          });
        }}
        quoteFor={quoteFor}
        scrollerRef={scrollerRef}
        searchQuery={search.searching ? search.query : ""}
        title={meta.title}
        topRef={topRef}
        typingName={typingName}
      />

      {blocked && contact ? (
        <div className="border-border bg-surface flex items-center justify-between gap-3 border-t px-4 py-3 text-sm">
          <p>You blocked {contact.name}. Unblock to send messages.</p>
          <Button
            onClick={() => setBlocked.mutate({ id: contact.id, blocked: false })}
            size="sm"
            variant="primary"
          >
            Unblock
          </Button>
        </div>
      ) : (
        <Composer
          chatId={chat.id}
          editing={editing}
          onCancelEdit={() => setEditing(null)}
          onCancelReply={() => setReply(null)}
          reply={reply}
        />
      )}
    </>
  );
}
