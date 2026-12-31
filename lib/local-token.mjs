import { createHmac } from "node:crypto";

// Only the local launcher and its private CLI know the key. MongoDB holds a nonce
// and the same token digest as a hosted account, never a usable reset URL.
export function localToken(secret, nonce) {
  return createHmac("sha256", secret).update(nonce).digest("base64url");
}
