"use client";

import { CornerUpLeft, FileText, Loader2, Pencil, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { AttachmentDto } from "@/lib/api/types";
import { formatBytes } from "@/lib/utils";

import type { ReplyDraft } from "../../types/composer";

export function EditBanner({ onCancel }: { onCancel: () => void }) {
  return (
    <div className="bg-muted mb-2 flex items-center gap-2 rounded-xl px-3 py-2 text-sm">
      <Pencil className="text-muted-foreground size-4 shrink-0" />
      <span className="flex-1 font-medium">Editing message</span>
      <Button aria-label="Cancel editing" onClick={onCancel} size="icon-sm" variant="ghost">
        <X className="size-4" />
      </Button>
    </div>
  );
}

export function ReplyBanner({ reply, onCancel }: { onCancel: () => void; reply: ReplyDraft }) {
  return (
    <div className="border-primary bg-muted dark:border-accent mb-2 flex items-center gap-2 rounded-xl border-l-4 px-3 py-2 text-sm">
      <CornerUpLeft className="text-muted-foreground size-4 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold">Replying to {reply.label}</p>
        <p className="text-muted-foreground truncate">{reply.snippet}</p>
      </div>
      <Button aria-label="Cancel reply" onClick={onCancel} size="icon-sm" variant="ghost">
        <X className="size-4" />
      </Button>
    </div>
  );
}

interface AttachmentProps {
  attachment: AttachmentDto | null;
  onRemove: () => void;
  preparing: boolean;
}

/** The file about to be sent, or a note that it is still being prepared. */
export function AttachmentBanner({ preparing, attachment, onRemove }: AttachmentProps) {
  if (!(preparing || attachment)) {
    return null;
  }
  return (
    <div className="bg-muted mb-2 flex items-center gap-3 rounded-xl px-3 py-2 text-sm">
      {preparing ? (
        <>
          <Loader2 className="text-muted-foreground size-5 animate-spin" />
          <span className="flex-1">Preparing attachment…</span>
        </>
      ) : attachment ? (
        <>
          {attachment.mime.startsWith("image/") ? (
            // biome-ignore lint/performance/noImgElement: attachments and profile photos are blob:, data: and presigned URLs that next/image cannot optimise.
            <img
              alt=""
              className="size-12 rounded-lg object-cover"
              height={48}
              src={attachment.url}
              width={48}
            />
          ) : (
            <FileText className="text-muted-foreground size-8 shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{attachment.name}</p>
            <p className="text-muted-foreground text-xs">{formatBytes(attachment.size)}</p>
          </div>
          <Button aria-label="Remove attachment" onClick={onRemove} size="icon-sm" variant="ghost">
            <X className="size-4" />
          </Button>
        </>
      ) : null}
    </div>
  );
}
