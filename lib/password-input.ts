import type { SyntheticEvent } from "react";
import { minimumPasswordLength, newPassword, passwordMessage } from "./password.mjs";

function validate({ currentTarget }: SyntheticEvent<HTMLInputElement>) {
  currentTarget.setCustomValidity(
    newPassword.safeParse(currentTarget.value).success ? "" : passwordMessage,
  );
}

export const newPasswordProps = {
  minLength: minimumPasswordLength,
  onInvalid: validate,
  onInput: validate,
};
