import { authorized, login, SESSION_COOKIE } from "./lib/access";
import { createBudget } from "./lib/budget";
import type { Inference } from "./lib/generate";
import { summarize } from "./lib/summarize";

type Env = {
  ITOGI_ACCESS_KEY?: string;
  AI: Inference;
  REQUESTS: { limit(options: { key: string }): Promise<{ success: boolean }> };
};

const reserve = createBudget(8, Infinity);

export default {
  async fetch(req: Request, env: Env) {
    const path = new URL(req.url).pathname;
    const key = env.ITOGI_ACCESS_KEY;
    // A missing secret must never turn a public deployment into an open API.
    if (!key || !env.AI) return new Response(null, { status: 503 });
    const cookie = (req.headers.get("cookie") ?? "")
      .split(/;\s*/)
      .find((part) => part.startsWith(SESSION_COOKIE + "="))
      ?.slice(SESSION_COOKIE.length + 1);
    const signedIn = authorized(cookie, key);
    if (path === "/api/access") {
      if (req.method === "GET")
        return new Response(null, {
          status: signedIn ? 204 : 401,
          headers: { "Cache-Control": "no-store" },
        });
      if (req.method === "POST") return login(req, key, true);
    }
    if (path === "/api/summarize" && req.method === "POST") {
      if (signedIn && !(await env.REQUESTS.limit({ key: "demo" })).success)
        return Response.json(
          { error: "Сервис занят. Повторите через минуту." },
          { status: 429 },
        );
      return summarize(req, signedIn, reserve, env.AI);
    }
    return new Response(null, { status: 404 });
  },
};
