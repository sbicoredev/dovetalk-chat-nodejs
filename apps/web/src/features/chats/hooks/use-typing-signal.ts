"use client";

import { useEffect, useRef } from "react";

import { useRealtime } from "@/lib/api/context";

/** Tells the server when the person starts and stops typing in a chat. */
export function useTypingSignal(chatId: string) {
  const realtime = useRealtime();
  const lastTypingSent = useRef(0);
  const typingStop = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopTyping = () => {
    if (typingStop.current) {
      clearTimeout(typingStop.current);
    }
    typingStop.current = null;
    if (lastTypingSent.current) {
      realtime.emit("typing", { chatId, isTyping: false });
    }
    lastTypingSent.current = 0;
  };

  /** Tells the server we're typing, at most every 3 seconds, and again when we stop. */
  const signalTyping = () => {
    const now = Date.now();
    if (now - lastTypingSent.current > 3000) {
      realtime.emit("typing", { chatId, isTyping: true });
      lastTypingSent.current = now;
    }
    if (typingStop.current) {
      clearTimeout(typingStop.current);
    }
    typingStop.current = setTimeout(stopTyping, 4000);
  };

  useEffect(
    () => () => {
      if (typingStop.current) {
        clearTimeout(typingStop.current);
      }
    },
    [],
  );

  return { signalTyping, stopTyping };
}
