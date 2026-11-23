/** The message a reply points at, or "missing" when it is no longer in the chat. */
export type Quote = { id: string; label: string; snippet: string } | "missing";
