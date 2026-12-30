import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "itogi";
export const SESSION_SECONDS = 86400;
export function session(
  expires = Date.now() + SESSION_SECONDS * 1000,
  key = process.env.ITOGI_ACCESS_KEY,
) {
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
export function authorized(
  cookie?: string,
  key = process.env.ITOGI_ACCESS_KEY,
) {
  if (!key) return true;
  const expiry = Number(cookie?.split(".")[0]);
  return (
    Number.isSafeInteger(expiry) &&
    expiry > Date.now() &&
    matches(cookie, session(expiry, key)!)
  );
}

export function login(req: Request, key: string | undefined, secure: boolean) {
  const token = session(undefined, key);
  if (
    !key ||
    !token ||
    !matches(req.headers.get("authorization") ?? "", "Bearer " + key)
  )
    return new Response(null, { status: 401 });
  return new Response(null, {
    status: 204,
    headers: {
      "Cache-Control": "no-store",
      "Set-Cookie": `${SESSION_COOKIE}=${token}; Max-Age=${SESSION_SECONDS}; Path=/; HttpOnly; SameSite=Strict${secure ? "; Secure" : ""}`,
    },
  });
}
