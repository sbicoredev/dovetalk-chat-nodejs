"use client";

import { cn, splitMatches } from "@/lib/utils";

export function Highlighted({
  value,
  query,
  current,
}: {
  value: string;
  query: string;
  current: boolean;
}) {
  return (
    <>
      {splitMatches(value, query).map((part, i) =>
        part.match ? (
          <mark
            className={cn(
              "bg-accent/70 text-accent-foreground rounded px-0.5",
              current && "bg-accent ring-accent ring-2",
            )}
            key={i}
          >
            {part.text}
          </mark>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}
