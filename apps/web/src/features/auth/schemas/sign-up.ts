import { PASSWORD_MAX, PASSWORD_MIN, PROFILE_NAME_MAX } from "@/lib/api/types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

export interface SignUpFields {
  email: string;
  name: string;
  password: string;
  phone: string;
}

/** What is wrong with a sign-up form, before it is sent. The server checks it all again. */
export function signUpProblem({ email, name, password }: SignUpFields): string | null {
  if (!name.trim()) {
    return "Enter your name.";
  }
  if (name.trim().length > PROFILE_NAME_MAX) {
    return `Your name can be at most ${PROFILE_NAME_MAX} characters.`;
  }
  if (!EMAIL_PATTERN.test(email.trim())) {
    return "Enter a valid email address.";
  }
  if (password.length < PASSWORD_MIN) {
    return `Choose a password of at least ${PASSWORD_MIN} characters.`;
  }
  if (password.length > PASSWORD_MAX) {
    return `Passwords can be at most ${PASSWORD_MAX} characters.`;
  }
  return null;
}
