"use client";

import { cn } from "@/lib/utils";

import type { Quote } from "../../types/message";

interface Props {
  mine: boolean;
  onJumpTo: (messageId: string) => void;
  quote: Quote;
}

/** The quoted message above a reply. Pressing it jumps to the original. */
export function ReplyQuote({ quote, mine, onJumpTo }: Props) {
  if (quote === "missing") {
    return (
      <p
        className={cn(
          "mb-1.5 rounded-lg border-l-4 px-2.5 py-1.5 text-xs italic opacity-80",
          mine ? "border-white/50 bg-black/15" : "border-border bg-muted",
        )}
      >
        Original message unavailable
      </p>
    );
  }
  return (
    <button
      aria-label={`Go to the message from ${quote.label}`}
      className={cn(
        "mb-1.5 block w-full rounded-lg border-l-4 px-2.5 py-1.5 text-left text-xs",
        mine ? "border-white/60 bg-black/15" : "border-primary bg-muted dark:border-accent",
      )}
      onClick={() => onJumpTo(quote.id)}
      type="button"
    >
      <span className="block font-semibold">{quote.label}</span>
      <span className="line-clamp-2 opacity-80">{quote.snippet}</span>
    </button>
  );
}
