export interface ContactFieldErrors {
  name?: string;
  phone?: string;
}

/** What is wrong with a contact's name and number, before it is sent. */
export function contactProblems({
  name,
  phone,
}: {
  name: string;
  phone: string;
}): ContactFieldErrors {
  const problems: ContactFieldErrors = {};
  if (!name.trim()) {
    problems.name = "Enter a name.";
  }
  if (phone.replace(/\D/gu, "").length < 7) {
    problems.phone = "Enter a phone number with at least 7 digits.";
  }
  return problems;
}
