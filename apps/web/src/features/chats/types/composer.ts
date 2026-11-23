import type { ReplyPreview } from "@/lib/api/types";

/** What the person is replying to: the preview the server keeps, plus how to show it. */
export interface ReplyDraft {
  label: string;
  preview: ReplyPreview;
  snippet: string;
}

export interface EditDraft {
  allowEmpty: boolean;
  id: string;
  text: string;
}
