import type { NextRequest } from "next/server";
import { authorized } from "../../../lib/access";
import { z } from "zod";
import { generate, Offline } from "../../../lib/generate";
import { EMPTY, LIMIT, LONG, transcript } from "../../../lib/meeting";
import { createBudget } from "../../../lib/budget";

const requestSchema = z.strictObject({ text: transcript });
const reserve = createBudget(
  8,
  z.coerce
    .number()
    .int()
    .positive()
    .parse(process.env.MAX_REQUESTS ?? 100),
);
function fail(error: string, status: number) {
  return Response.json(
    { error },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
async function readBody(req: Request) {
  const reader = req.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0,
    body = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > LIMIT * 6 + 256) {
      await reader.cancel();
      throw new RangeError();
    }
    body += decoder.decode(value, { stream: true });
  }
  return JSON.parse(body + decoder.decode());
}

export async function POST(req: NextRequest) {
  if (!authorized(req.cookies.get("itogi")?.value))
    return fail("Введите ключ доступа ещё раз.", 401);
  if (
    req.headers.get("content-type")?.split(";")[0].trim() !== "application/json"
  )
    return fail(EMPTY, 415);
  if (req.headers.get("sec-fetch-site") === "cross-site")
    return fail("Откройте приложение и повторите запрос.", 403);
  let input;
  try {
    input = requestSchema.safeParse(await readBody(req));
  } catch (e) {
    return e instanceof RangeError ? fail(LONG, 413) : fail(EMPTY, 400);
  }
  if (!input.success)
    return input.error.issues[0]?.code === "too_big"
      ? fail(LONG, 413)
      : fail(EMPTY, 400);
  const release = reserve();
  if (release === "busy")
    return fail("Сервис занят. Повторите через минуту.", 429);
  if (release === "exhausted")
    return fail("Лимит демонстрации исчерпан. Свяжитесь с автором.", 429);
  const signal = AbortSignal.any([req.signal, AbortSignal.timeout(60000)]);
  try {
    const data = await generate(input.data.text, signal);
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (signal.aborted)
      return fail(
        "Обработка заняла слишком много времени. Попробуйте ещё раз.",
        504,
      );
    if (e instanceof Offline)
      return fail("Сервис обработки сейчас недоступен. Повторите позже.", 503);
    return fail(
      "Не удалось получить проверенное резюме. Попробуйте ещё раз.",
      502,
    );
  } finally {
    release();
  }
}
