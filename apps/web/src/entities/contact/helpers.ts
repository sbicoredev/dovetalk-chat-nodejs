import type { ContactDto } from "@/lib/api/types";

export type ContactMap = Map<string, ContactDto>;

/**
 * Whether a contact belongs in the address book. The real API also lists people the person only
 * shares a chat with, or deleted from their contacts (`saved: false`): they stay in the list so
 * their messages can show a name, but they are not offered as contacts.
 */
export function isSavedContact(contact: ContactDto) {
  return contact.saved !== false;
}
