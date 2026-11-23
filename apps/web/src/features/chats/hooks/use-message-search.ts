"use client";

import { useEffect, useMemo, useState } from "react";

import type { ClientMessage } from "@/entities/chat";

/**
 * The in-chat search: which messages match, which match is in focus, and how to step through
 * them. Matches are ordered oldest first, and the first one in focus is the newest.
 */
export function useMessageSearch(messages: ClientMessage[], enabled: boolean) {
  const [findOpen, setFindOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [offsetFromEnd, setOffsetFromEnd] = useState(0);

  const searching = findOpen && query.trim().length > 0;

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!(findOpen && q && enabled)) {
      return [];
    }
    return messages
      .filter(
        (m) =>
          m.kind !== "system" &&
          !m.deleted &&
          ((m.text ?? "").toLowerCase().includes(q) ||
            (m.attachment?.name ?? "").toLowerCase().includes(q)),
      )
      .map((m) => m.id);
  }, [enabled, messages, findOpen, query]);

  const currentIndex = matches.length > 0 ? Math.max(0, matches.length - 1 - offsetFromEnd) : -1;
  const currentMatchId = currentIndex >= 0 ? matches[currentIndex] : null;

  useEffect(() => {
    if (!currentMatchId) {
      return;
    }
    document.getElementById(`msg-${currentMatchId}`)?.scrollIntoView({ block: "center" });
  }, [currentMatchId]);

  const closeFind = () => {
    setFindOpen(false);
    setQuery("");
    setOffsetFromEnd(0);
  };

  const toggleFind = () => (findOpen ? closeFind() : setFindOpen(true));

  const changeQuery = (value: string) => {
    setQuery(value);
    setOffsetFromEnd(0);
  };

  const step = (direction: "older" | "newer") => {
    if (matches.length === 0) {
      return;
    }
    setOffsetFromEnd((offset) => {
      const index = Math.max(0, matches.length - 1 - offset);
      const next =
        direction === "older"
          ? (index - 1 + matches.length) % matches.length
          : (index + 1) % matches.length;
      return matches.length - 1 - next;
    });
  };

  return {
    findOpen,
    query,
    searching,
    matches,
    currentIndex,
    currentMatchId,
    changeQuery,
    closeFind,
    toggleFind,
    step,
  };
}
