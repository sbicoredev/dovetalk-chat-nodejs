"use client";

import { Check, Mic, Paperclip, SendHorizontal, Smile } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useEditMessage, useSendMessage } from "@/entities/chat";
import { useMe } from "@/lib/auth/me";

import { useAttachment } from "../../hooks/use-attachment";
import { useTypingSignal } from "../../hooks/use-typing-signal";
import type { EditDraft, ReplyDraft } from "../../types/composer";
import { AttachmentBanner, EditBanner, ReplyBanner } from "./composer-banners";
import { EmojiTray } from "./emoji-tray";
import { VoiceRecorder } from "./voice-recorder";

interface Props {
  chatId: string;
  editing: EditDraft | null;
  onCancelEdit: () => void;
  onCancelReply: () => void;
  reply: ReplyDraft | null;
}

// Grows the box with its content, up to 140 px. Pure, so it lives outside the component.
function resize(el: HTMLTextAreaElement) {
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
}

function placeholderFor(hasAttachment: boolean, enterToSend: boolean) {
  if (hasAttachment) {
    return "Add a caption";
  }
  return enterToSend ? "Write a message" : "Write a message (Ctrl+Enter to send)";
}

export function Composer({ chatId, reply, onCancelReply, editing, onCancelEdit }: Props) {
  const me = useMe();
  const send = useSendMessage();
  const edit = useEditMessage();
  const { signalTyping, stopTyping } = useTypingSignal(chatId);
  const { attachment, setAttachment, preparing, pickFile } = useAttachment();
  const { enterToSend } = me.preferences;
  const [text, setText] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const [recording, setRecording] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Entering edit mode fills the box with the message being edited.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a new edit draft should refill the box; setAttachment is stable.
  useEffect(() => {
    if (!editing) {
      return;
    }
    setText(editing.text);
    setAttachment(null);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) {
        return;
      }
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
      resize(el);
    });
  }, [editing]);

  useEffect(() => {
    if (reply) {
      inputRef.current?.focus();
    }
  }, [reply]);

  const clearBox = () => {
    setText("");
    setAttachment(null);
    setShowEmoji(false);
    if (inputRef.current) {
      inputRef.current.style.height = "auto";
    }
  };

  const submitEdit = (editDraft: EditDraft) => {
    const value = text.trim();
    if (!(value || editDraft.allowEmpty)) {
      return;
    }
    edit.mutate({ chatId, messageId: editDraft.id, text: value });
    onCancelEdit();
    clearBox();
  };

  const submit = () => {
    if (editing) {
      submitEdit(editing);
      return;
    }
    if (preparing) {
      return;
    }
    const value = text.trim();
    const base = { chatId, replyTo: reply?.preview ?? null };
    const replyToId = reply?.preview.id;
    if (attachment) {
      send.mutate({
        ...base,
        attachment,
        input: {
          clientId: crypto.randomUUID(),
          kind: attachment.mime.startsWith("image/") ? "image" : "file",
          text: value || undefined,
          attachmentId: attachment.id,
          replyToId,
        },
      });
    } else if (value) {
      send.mutate({
        ...base,
        input: { clientId: crypto.randomUUID(), kind: "text", text: value, replyToId },
      });
    } else {
      return;
    }
    stopTyping();
    onCancelReply();
    clearBox();
  };

  const cancelEditing = () => {
    onCancelEdit();
    clearBox();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape") {
      if (editing) {
        cancelEditing();
      } else if (reply) {
        onCancelReply();
      }
      return;
    }
    if (e.key !== "Enter") {
      return;
    }
    const sendKey = enterToSend ? !e.shiftKey : e.ctrlKey || e.metaKey;
    if (sendKey) {
      e.preventDefault();
      submit();
    }
  };

  if (recording) {
    return (
      <VoiceRecorder
        chatId={chatId}
        onDone={() => setRecording(false)}
        onSent={onCancelReply}
        reply={reply}
      />
    );
  }

  const hasContent = text.trim().length > 0 || !!attachment;
  const canSend = editing ? text.trim().length > 0 || editing.allowEmpty : hasContent;

  return (
    <div className="border-border bg-surface border-t px-4 py-3">
      {editing ? <EditBanner onCancel={cancelEditing} /> : null}
      {reply && !editing ? <ReplyBanner onCancel={onCancelReply} reply={reply} /> : null}
      <AttachmentBanner
        attachment={attachment}
        onRemove={() => setAttachment(null)}
        preparing={preparing}
      />
      {showEmoji ? (
        <EmojiTray
          onPick={(emoji) => {
            setText((t) => t + emoji);
            inputRef.current?.focus();
          }}
        />
      ) : null}

      <div className="flex items-end gap-2">
        <Button
          aria-label="Emoji"
          aria-pressed={showEmoji}
          onClick={() => setShowEmoji((v) => !v)}
          size="icon"
          variant="ghost"
        >
          <Smile className="size-5" />
        </Button>
        <input
          aria-label="Choose a file to attach"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            void pickFile(file);
          }}
          ref={fileRef}
          type="file"
        />
        <Button
          aria-label="Attach file"
          disabled={!!editing || preparing}
          onClick={() => fileRef.current?.click()}
          size="icon"
          variant="ghost"
        >
          <Paperclip className="size-5" />
        </Button>
        <textarea
          aria-label="Message"
          className="border-border bg-background placeholder:text-muted-foreground max-h-[140px] min-h-10 flex-1 resize-none rounded-[10px] border px-3 py-2 text-[15px] leading-6"
          onChange={(e) => {
            setText(e.target.value);
            resize(e.currentTarget);
            if (!editing && e.target.value.trim()) {
              signalTyping();
            }
          }}
          onKeyDown={onKeyDown}
          placeholder={placeholderFor(!!attachment, enterToSend)}
          ref={inputRef}
          rows={1}
          value={text}
        />
        {canSend ? (
          <Button
            aria-label={editing ? "Save edit" : "Send message"}
            onClick={submit}
            size="icon"
            variant="primary"
          >
            {editing ? <Check className="size-5" /> : <SendHorizontal className="size-5" />}
          </Button>
        ) : (
          <Button
            aria-label="Record voice message"
            disabled={!!editing || preparing}
            onClick={() => setRecording(true)}
            size="icon"
            variant="secondary"
          >
            <Mic className="size-5" />
          </Button>
        )}
      </div>
    </div>
  );
}
