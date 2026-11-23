"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { STATUS_COLORS, useCreateStatus } from "@/entities/status";
import { useUi } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";

export function AddStatusForm() {
  const closeDialog = useUi((s) => s.closeDialog);
  const createStatus = useCreateStatus();
  const [text, setText] = useState("");
  const [color, setColor] = useState(0);
  const palette = STATUS_COLORS[color];

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) {
          return;
        }
        createStatus.mutate({ text: text.trim(), color }, { onSuccess: closeDialog });
      }}
    >
      <div
        className="font-display grid h-40 place-items-center rounded-xl px-6 text-center text-2xl leading-tight font-semibold"
        style={{ background: palette.bg, color: palette.fg }}
      >
        {text.trim() || "Type your update"}
      </div>

      <label className="mt-4 block text-sm font-medium" htmlFor="status-text">
        Status text
      </label>
      <textarea
        autoFocus
        className="border-border bg-surface placeholder:text-muted-foreground mt-1.5 w-full resize-none rounded-[10px] border px-3 py-2 text-sm"
        id="status-text"
        maxLength={120}
        onChange={(e) => setText(e.target.value)}
        placeholder="What is on your mind?"
        rows={2}
        value={text}
      />
      <p className="text-muted-foreground mt-1 text-right text-xs tabular-nums">
        {text.length}/120
      </p>

      <fieldset aria-label="Background color" className="mt-2 flex min-w-0 items-center gap-2">
        {STATUS_COLORS.map((c, i) => (
          <button
            aria-label={`Background ${i + 1}`}
            aria-pressed={color === i}
            className={cn(
              "border-border ring-offset-surface size-8 rounded-full border ring-offset-2",
              color === i && "ring-foreground ring-2",
            )}
            key={c.bg}
            onClick={() => setColor(i)}
            style={{ background: c.bg }}
            type="button"
          />
        ))}
      </fieldset>

      <div className="mt-5 flex justify-end">
        <Button disabled={!text.trim() || createStatus.isPending} type="submit" variant="primary">
          Post status
        </Button>
      </div>
    </form>
  );
}
