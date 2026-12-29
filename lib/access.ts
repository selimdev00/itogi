import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "itogi";
export const SESSION_SECONDS = 86400;
export function session(expires = Date.now() + SESSION_SECONDS * 1000) {
  const key = process.env.ITOGI_ACCESS_KEY;
  if (!key) return null;
  const signature = createHmac("sha256", key)
    .update("itogi:review:" + expires)
    .digest("hex");
  return expires + "." + signature;
}

export function matches(value: string | undefined, expected: string) {
  const supplied = Buffer.from(value ?? "");
  const target = Buffer.from(expected);
  return supplied.length === target.length && timingSafeEqual(supplied, target);
}
export function authorized(cookie?: string) {
  if (!process.env.ITOGI_ACCESS_KEY) return true;
  const expiry = Number(cookie?.split(".")[0]);
  return (
    Number.isSafeInteger(expiry) &&
    expiry > Date.now() &&
    matches(cookie, session(expiry)!)
  );
}
