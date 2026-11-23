"use client";

import { EMOJI } from "../../constants";

export function EmojiTray({ onPick }: { onPick: (emoji: string) => void }) {
  return (
    <fieldset
      aria-label="Emoji"
      className="bg-muted mb-2 flex min-w-0 flex-wrap gap-1 rounded-xl p-2"
    >
      {EMOJI.map((emoji) => (
        <button
          className="hover:bg-surface grid size-9 place-items-center rounded-lg text-xl transition-colors"
          key={emoji}
          onClick={() => onPick(emoji)}
          type="button"
        >
          {emoji}
        </button>
      ))}
    </fieldset>
  );
}
