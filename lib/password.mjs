import { z } from "zod";

export const minimumPasswordLength = 7;
export const passwordMessage = `Password must be at least ${minimumPasswordLength} characters.`;
export const newPassword = z.string({ error: passwordMessage }).refine(
  (value) => Array.from(value).length >= minimumPasswordLength,
  passwordMessage,
);
