"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

import type { ClientMessage, useMessages } from "@/entities/chat";

interface Options {
  history: ReturnType<typeof useMessages>;
  id: string;
  messages: ClientMessage[];
  /** True while the in-chat search is showing matches: the view then follows the match. */
  searching: boolean;
  typingName: string | null;
}

/**
 * Scrolling of the message list: older messages load when you reach the top without the view
 * jumping, and the view follows new messages at the bottom.
 */
export function useConversationScroll({ history, messages, typingName, id, searching }: Options) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  /** Scroll position before older messages were added, so the view doesn't jump. */
  const beforePrepend = useRef<{ height: number; top: number } | null>(null);

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = history;
  const loadEarlier = () => {
    const el = scrollerRef.current;
    if (!hasNextPage || isFetchingNextPage) {
      return;
    }
    if (el) {
      beforePrepend.current = { height: el.scrollHeight, top: el.scrollTop };
    }
    void fetchNextPage();
  };
  const loadEarlierRef = useRef(loadEarlier);
  loadEarlierRef.current = loadEarlier;

  // Scrolling to the top loads the next page of older messages.
  // biome-ignore lint/correctness/useExhaustiveDependencies: hasNextPage and history.isPending are triggers, not values read here: the observer must be set up again once the top sentinel exists or disappears.
  useEffect(() => {
    const target = topRef.current;
    const root = scrollerRef.current;
    if (!(target && root) || typeof IntersectionObserver === "undefined") {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          loadEarlierRef.current();
        }
      },
      { root, rootMargin: "120px 0px 0px 0px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasNextPage, history.isPending]);

  // After older messages are added above, put the view back where it was.
  const oldestId = messages[0]?.id;
  // biome-ignore lint/correctness/useExhaustiveDependencies: oldestId is the trigger: a new oldest message means a page was prepended.
  useLayoutEffect(() => {
    const saved = beforePrepend.current;
    const el = scrollerRef.current;
    if (!(saved && el)) {
      return;
    }
    beforePrepend.current = null;
    el.scrollTop = saved.top + (el.scrollHeight - saved.height);
  }, [oldestId]);

  // Go to the bottom for new messages only, not when older ones load above.
  const lastId = messages.at(-1)?.id;
  // biome-ignore lint/correctness/useExhaustiveDependencies: lastId, typingName and id are triggers: scroll to the bottom for a new last message, a typing line or another chat.
  useEffect(() => {
    if (searching) {
      return;
    }
    endRef.current?.scrollIntoView({ block: "end" });
  }, [lastId, typingName, id, searching]);

  return { scrollerRef, topRef, endRef, loadEarlier };
}
