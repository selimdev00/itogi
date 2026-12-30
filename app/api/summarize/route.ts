import type { NextRequest } from "next/server";
import { SESSION_COOKIE, authorized } from "@/lib/access";
import { z } from "zod";
import { createBudget } from "@/lib/budget";
import { summarize } from "@/lib/summarize";

const reserve = createBudget(
  8,
  z.coerce
    .number()
    .int()
    .positive()
    .parse(process.env.MAX_REQUESTS ?? 100),
);

export function POST(req: NextRequest) {
  return summarize(
    req,
    authorized(req.cookies.get(SESSION_COOKIE)?.value),
    reserve,
  );
}
