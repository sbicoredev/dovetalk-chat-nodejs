"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { ClientMessage } from "@/entities/chat";
import { cn, formatDuration } from "@/lib/utils";

export function VoiceMessage({ message, mine }: { message: ClientMessage; mine: boolean }) {
  const duration = message.duration ?? 1;
  const bars = message.bars ?? [];
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const startedAt = useRef(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `elapsed` is read only when playback starts.
  useEffect(() => {
    if (!playing) {
      return;
    }
    startedAt.current = performance.now() - elapsed * 1000;
    const timer = setInterval(() => {
      const next = (performance.now() - startedAt.current) / 1000;
      if (next >= duration) {
        setPlaying(false);
        setElapsed(0);
      } else {
        setElapsed(next);
      }
    }, 100);
    return () => clearInterval(timer);
  }, [playing, duration]);

  const playedBars = Math.floor((elapsed / duration) * bars.length);

  return (
    <div className="flex min-w-[210px] items-center gap-3">
      <button
        aria-label={playing ? "Pause voice message" : "Play voice message"}
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-full transition-colors",
          mine
            ? "bg-white/20 hover:bg-white/30"
            : "bg-primary/10 text-primary hover:bg-primary/20 dark:text-foreground dark:bg-white/10",
        )}
        onClick={() => setPlaying((p) => !p)}
        type="button"
      >
        {playing ? <Pause className="size-4" /> : <Play className="size-4 translate-x-px" />}
      </button>
      <div aria-hidden="true" className="flex h-7 flex-1 items-center gap-[2px]">
        {bars.map((height, i) => (
          <span
            className={cn(
              "w-[3px] rounded-full bg-current",
              i < playedBars ? "opacity-100" : "opacity-40",
            )}
            key={i}
            style={{ height: `${height}%` }}
          />
        ))}
      </div>
      <span className="w-9 text-xs tabular-nums">
        {formatDuration(playing ? elapsed : duration)}
      </span>
    </div>
  );
}
