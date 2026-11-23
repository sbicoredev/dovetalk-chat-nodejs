"use client";

import { cn } from "@/lib/utils";

interface Props {
  meId: string;
  onToggle: (emoji: string) => void;
  reactions: [string, string[]][];
}

/** The reaction chips under a bubble. Pressing one toggles your own reaction. */
export function MessageReactions({ reactions, meId, onToggle }: Props) {
  if (reactions.length === 0) {
    return null;
  }

  return (
    <div className="relative z-10 -mt-1.5 flex flex-wrap gap-1 px-2">
      {reactions.map(([emoji, who]) => {
        const reacted = who.includes(meId);
        return (
          <button
            aria-label={`${emoji} from ${who.length} ${who.length === 1 ? "person" : "people"}${reacted ? ", including you" : ""}`}
            aria-pressed={reacted}
            className={cn(
              "bg-surface inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-xs shadow-sm",
              reacted ? "border-primary dark:border-accent" : "border-border",
            )}
            key={emoji}
            onClick={() => onToggle(emoji)}
            type="button"
          >
            <span>{emoji}</span>
            {who.length > 1 ? <span className="tabular-nums">{who.length}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
