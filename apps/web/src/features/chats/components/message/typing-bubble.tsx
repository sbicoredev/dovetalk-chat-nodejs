"use client";

export function TypingBubble({ name }: { name: string }) {
  return (
    <div aria-label={`${name} is typing`} className="mt-3 flex justify-start" role="status">
      <div className="bg-bubble-in flex items-center gap-1 rounded-[18px] rounded-bl-[5px] px-4 py-3 shadow-sm">
        {[0, 1, 2].map((i) => (
          <span
            className="animate-typing bg-muted-foreground size-1.5 rounded-full"
            key={i}
            style={{ animationDelay: `${i * 150}ms` }}
          />
        ))}
      </div>
    </div>
  );
}
