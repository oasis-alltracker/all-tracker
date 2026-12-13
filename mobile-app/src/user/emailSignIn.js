// Email sign-in's rules and wording, kept free of the app so they can be tested.
// The backend checks everything again; this only spares a pointless request.

export const CODE_LENGTH = 6;
export const RESEND_SECONDS = 30; // matches the backend

export function tidyEmail(value) {
  return value.trim().toLowerCase();
}

export function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(tidyEmail(value));
}

// Digits only, at most six. Pasting "Your code is 123 456" still works.
export function tidyCode(value) {
  return value.replace(/\D/g, "").slice(0, CODE_LENGTH);
}

// Toasts, as { text1, text2 }. TODO(copy): drafts, not yet approved.
export const messages = {
  invalidEmail: {
    text1: "Please enter a valid email address.",
    text2: "",
  },
  limit: {
    text1: "Too many codes",
    text2: "Please wait an hour, or sign in with Apple or Google.",
  },
  incorrectCode: {
    text1: "That code isn't right",
    text2: "Please check it and try again.",
  },
  expired: {
    text1: "That code has expired",
    text2: "Tap Send a new code.",
  },
  tooManyTries: {
    text1: "Too many tries",
    text2: "Tap Send a new code.",
  },
  resent: { text1: "New code sent", text2: "Check your email." },
  failed: { text1: "Something went wrong", text2: "Please try again later." },
};
