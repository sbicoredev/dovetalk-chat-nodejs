"use client";

import { Check, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { useSendMessage } from "@/entities/chat";
import { formatDuration } from "@/lib/utils";

import type { ReplyDraft } from "../../types/composer";
import { makeBars } from "../../utils/waveform";

interface Props {
  chatId: string;
  /** Called when recording ends, whether the note was sent or thrown away. */
  onDone: () => void;
  onSent: () => void;
  reply: ReplyDraft | null;
}

/** Replaces the text box while a voice note is being recorded. */
export function VoiceRecorder({ chatId, reply, onSent, onDone }: Props) {
  const send = useSendMessage();
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    setSeconds(0);
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="border-border bg-surface flex items-center gap-3 border-t px-4 py-3">
      <Button aria-label="Cancel recording" onClick={onDone} size="icon" variant="ghost">
        <Trash2 className="size-5" />
      </Button>
      <div className="flex flex-1 items-center gap-3" role="status">
        <span aria-hidden="true" className="bg-danger size-2.5 animate-pulse rounded-full" />
        <span className="text-sm">Recording voice message</span>
        <span className="text-muted-foreground text-sm tabular-nums">
          {formatDuration(seconds)}
        </span>
      </div>
      <Button
        aria-label="Send voice message"
        onClick={() => {
          const duration = Math.max(1, seconds);
          send.mutate({
            chatId,
            replyTo: reply?.preview ?? null,
            input: {
              clientId: crypto.randomUUID(),
              kind: "voice",
              duration,
              bars: makeBars(Math.floor(Math.random() * 1_000_000)),
              replyToId: reply?.preview.id,
            },
          });
          onSent();
          onDone();
        }}
        size="icon"
        variant="primary"
      >
        <Check className="size-5" />
      </Button>
    </div>
  );
}
