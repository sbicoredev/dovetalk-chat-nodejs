"use client";

import { Download, FileText } from "lucide-react";

import type { ClientMessage } from "@/entities/chat";
import type { AttachmentDto } from "@/lib/api/types";
import { cn, formatBytes } from "@/lib/utils";

import { Highlighted } from "./highlighted-text";
import { ImageLightbox } from "./lightbox";
import { VoiceMessage } from "./voice-message";

interface Props {
  highlight: string;
  isCurrentMatch: boolean;
  message: ClientMessage;
  mine: boolean;
}

interface Search {
  current: boolean;
  query: string;
}

/** What is inside the bubble: text, a photo, a file or a voice note. */
export function MessageContent({ message, mine, highlight, isCurrentMatch }: Props) {
  const search = { query: highlight, current: isCurrentMatch };
  const { attachment } = message;

  if (message.deleted) {
    return <p className="italic opacity-70">This message was deleted</p>;
  }
  if (message.kind === "voice") {
    return <VoiceMessage message={message} mine={mine} />;
  }
  if (message.kind === "image" && attachment) {
    return <ImageBody attachment={attachment} search={search} text={message.text} />;
  }
  if (message.kind === "file" && attachment) {
    return <FileBody attachment={attachment} mine={mine} search={search} text={message.text} />;
  }
  return <TextLine search={search} value={message.text ?? ""} />;
}

function TextLine({ value, search }: { value: string; search: Search }) {
  return (
    <p className="break-words whitespace-pre-wrap">
      <Highlighted current={search.current} query={search.query} value={value} />
    </p>
  );
}

function ImageBody({
  attachment,
  text,
  search,
}: {
  attachment: AttachmentDto;
  search: Search;
  text: string | null;
}) {
  return (
    <div className="space-y-1.5">
      <ImageLightbox attachment={attachment}>
        {/* biome-ignore lint/performance/noImgElement: attachments and profile photos are blob:, data: and presigned URLs that next/image cannot optimise. */}
        <img
          alt={attachment.name}
          className="max-h-72 w-auto max-w-full object-cover"
          height={attachment.height ?? undefined}
          src={attachment.url}
          width={attachment.width ?? undefined}
        />
      </ImageLightbox>
      {text ? <TextLine search={search} value={text} /> : null}
    </div>
  );
}

function FileBody({
  attachment,
  mine,
  text,
  search,
}: {
  attachment: AttachmentDto;
  mine: boolean;
  search: Search;
  text: string | null;
}) {
  return (
    <div className="space-y-1.5">
      <div
        className={cn(
          "flex min-w-[210px] items-center gap-3 rounded-xl p-2.5",
          mine ? "bg-black/15" : "bg-muted",
        )}
      >
        <FileText className="size-8 shrink-0 opacity-80" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">
            <Highlighted current={search.current} query={search.query} value={attachment.name} />
          </p>
          <p className="text-xs opacity-75">{formatBytes(attachment.size)}</p>
        </div>
        <a
          aria-label={`Download ${attachment.name}`}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-white/15 transition-colors hover:bg-white/25"
          download={attachment.name}
          href={attachment.url}
        >
          <Download className="size-4" />
        </a>
      </div>
      {text ? <TextLine search={search} value={text} /> : null}
    </div>
  );
}
