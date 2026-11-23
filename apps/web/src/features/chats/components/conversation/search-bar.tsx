"use client";

import { ChevronDown, ChevronUp, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";

interface Props {
  currentIndex: number;
  matchCount: number;
  onClose: () => void;
  onQueryChange: (value: string) => void;
  onStep: (direction: "older" | "newer") => void;
  query: string;
}

/** The search field under the chat header, with previous and next match buttons. */
export function SearchBar({
  query,
  matchCount,
  currentIndex,
  onQueryChange,
  onStep,
  onClose,
}: Props) {
  return (
    <div className="border-border bg-surface flex items-center gap-2 border-b px-4 py-2">
      <Search className="text-muted-foreground size-4 shrink-0" />
      <input
        aria-label="Search in this chat"
        autoFocus
        className="placeholder:text-muted-foreground h-9 min-w-0 flex-1 bg-transparent text-sm focus-visible:outline-none"
        onChange={(e) => onQueryChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onStep(e.shiftKey ? "newer" : "older");
          }
          if (e.key === "Escape") {
            onClose();
          }
        }}
        placeholder="Search in this chat"
        type="search"
        value={query}
      />
      <span className="text-muted-foreground shrink-0 text-xs tabular-nums" role="status">
        {query.trim()
          ? matchCount > 0
            ? `${currentIndex + 1} of ${matchCount}`
            : "No matches"
          : ""}
      </span>
      <Button
        aria-label="Previous match"
        disabled={matchCount === 0}
        onClick={() => onStep("older")}
        size="icon-sm"
        variant="ghost"
      >
        <ChevronUp className="size-4" />
      </Button>
      <Button
        aria-label="Next match"
        disabled={matchCount === 0}
        onClick={() => onStep("newer")}
        size="icon-sm"
        variant="ghost"
      >
        <ChevronDown className="size-4" />
      </Button>
      <Button aria-label="Close search" onClick={onClose} size="icon-sm" variant="ghost">
        <X className="size-4" />
      </Button>
    </div>
  );
}
