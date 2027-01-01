import { test, expect, type Page } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { HISTORY_KEY } from "../lib/history";

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const summary = "Макет готовят к релизу.";
const text = "Аня: Я подготовлю макет.";
const result = {
  summary,
  tasks: [
    {
      description: "Подготовить макет",
      assignee: "Аня",
      deadline: null,
      evidence: text,
    },
  ],
};
const history = (page: Page) =>
  page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? "[]"),
    HISTORY_KEY,
  );

test.beforeEach(async ({ page }) => {
  await page.goto("/#key=test-only");
  await expect(page.getByRole("textbox")).toBeVisible();
  await expect(page).toHaveURL("/");
});

test("sample sizes, protecting drafts and undo after clearing", async ({
  page,
}) => {
  const editor = page.getByRole("textbox");
  await button(page, "Вставить пример").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("listitem")).toHaveCount(5);
  expect(
    (await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id),
  ).toEqual([]);
  await button(page, /Короткий/).click();
  const short = await editor.inputValue();
  expect(short).toContain("Борис");
  await button(page, "Примеры").click();
  await button(page, /Средний/).click();
  const medium = await editor.inputValue();
  expect(medium.length).toBeGreaterThan(short.length);
  await editor.fill(text);
  await button(page, "Примеры").click();
  await button(page, /Длинный/).click();
  await button(page, "Отмена").click();
  await expect(editor).toHaveValue(text);
  await button(page, /Длинный/).click();
  await button(page, "Заменить").click();
  const long = await editor.inputValue();
  expect(long.length).toBeGreaterThan(medium.length);
  expect(long).toContain("[19:57]");
  await button(page, "Очистить").click();
  await button(page, "Вернуть текст").click();
  await expect(editor).toHaveValue(long);
  expect(await history(page)).toEqual([]);
});

test("lock edits, cancel, clear and resubmit while a stale response arrives", async ({
  page,
}) => {
  // Simulate a transport that still delivers the response after cancellation.
  await page.evaluate(() => {
    const original = window.fetch;
    window.fetch = (input, init) =>
      String(input) === "/api/summarize"
        ? original(input, { ...init, signal: undefined })
        : original(input, init);
  });
  const gates = [Promise.withResolvers<void>(), Promise.withResolvers<void>()];
  let requests = 0;
  await page.route("**/api/summarize", async (route) => {
    const index = requests++;
    await gates[index]?.promise;
    await route.fulfill({
      json: index === 0 ? { summary: "Устаревший ответ", tasks: [] } : result,
    });
  });
  const editor = page.getByRole("textbox");
  await editor.fill("Первый текст");
  await editor.press("Control+Enter");
  await expect.poll(() => requests).toBe(1);
  await expect(editor).not.toBeEditable();
  await expect(button(page, "Очистить")).toBeDisabled();
  await expect(button(page, "История")).toBeDisabled();
  await expect(button(page, "Примеры")).toHaveCount(0);
  await expect(button(page, "Подводим итоги…")).toBeDisabled();
  await editor.press("Control+a");
  await editor.press("Backspace");
  await editor.press("Control+Enter");
  await editor.press("Meta+Enter");
  await expect(editor).toHaveValue("Первый текст");
  await button(page, "Остановить").click();
  await expect(editor).toBeEditable();
  await expect(editor).toHaveValue("Первый текст");
  await button(page, "Очистить").click();
  await expect(editor).toHaveValue("");
  await editor.fill(text);
  await editor.press("Control+Enter");
  await expect.poll(() => requests).toBe(2);
  const late = page.waitForResponse("**/api/summarize");
  gates[0].resolve();
  await (await late).finished();
  await expect(editor).not.toBeEditable();
  await expect(button(page, "Остановить")).toBeVisible();
  await expect(page.getByText("Устаревший ответ")).toHaveCount(0);
  expect(await history(page)).toEqual([]);
  gates[1].resolve();
  await expect(page.getByRole("region")).toContainText(summary);
  expect(
    (await history(page)).map((item: { text: string }) => item.text),
  ).toEqual([text]);
  expect(requests).toBe(2);
});

test("history persists, restores quotes without an API call and deletes with confirmation", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/summarize", async (r) => {
    calls++;
    await r.fulfill({
      json: calls === 1 ? result : { summary: "Новая встреча.", tasks: [] },
    });
  });
  const editor = page.getByRole("textbox");
  await editor.fill(text);
  await editor.press("Control+Enter");
  await expect(page.getByRole("region")).toContainText(summary);
  await editor.fill("Новая встреча.");
  await editor.press("Control+Enter");
  await expect(page.getByRole("region")).toContainText("Новая встреча.");
  await page.reload();
  await button(page, "История").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("listitem")).toHaveCount(2);
  await expect(dialog.getByRole("listitem").first()).toContainText(
    "Новая встреча.",
  );
  expect(
    (await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id),
  ).toEqual([]);
  await button(page, /Макет готовят/).click();
  await expect(editor).toHaveValue(text);
  await button(page, /Цитата/).click();
  await button(page, "Выделить в тексте").click();
  await expect(editor).toBeFocused();
  expect(calls).toBe(2);
  await button(page, "История").click();
  await button(page, /Удалить встречу/)
    .first()
    .click();
  await button(page, "Отмена").click();
  await expect(dialog.getByRole("listitem")).toHaveCount(2);
  await button(page, /Удалить встречу/)
    .first()
    .click();
  await button(page, "Удалить").click();
  await expect(dialog.getByRole("listitem")).toHaveCount(1);
  await button(page, "Очистить историю").click();
  await button(page, "Удалить все").click();
  await expect(dialog.getByText(/Здесь появятся/)).toBeVisible();
  expect(await history(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(editor).toHaveValue(text);
});

test("cancel refresh retains prior result and does not add a duplicate", async ({
  page,
}) => {
  let calls = 0;
  const delayed = Promise.withResolvers<void>();
  await page.route("**/api/summarize", async (r) => {
    if (++calls === 2) await delayed.promise;
    await r.fulfill({ json: result });
  });
  const editor = page.getByRole("textbox");
  await editor.fill(text);
  await editor.press("Control+Enter");
  await button(page, "Обновить итоги").click();
  await expect.poll(() => calls).toBe(2);
  await button(page, "Остановить").click();
  delayed.resolve();
  await expect(editor).toBeEditable();
  await expect(page.getByRole("region")).toContainText(summary);
  await button(page, "Обновить итоги").click();
  await expect.poll(() => calls).toBe(3);
  await expect(button(page, "Обновить итоги")).toBeEnabled();
  expect(await history(page)).toHaveLength(1);
});

test("no history on failure, storage errors do not hide results", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/summarize", async (r) =>
    r.fulfill(
      ++calls === 1
        ? { status: 429, json: { error: "Занято" } }
        : { json: result },
    ),
  );
  const editor = page.getByRole("textbox");
  await editor.fill(text);
  await editor.press("Control+Enter");
  await expect(button(page, "Повторить")).toBeEnabled();
  await expect(editor).toBeEditable();
  expect(await history(page)).toEqual([]);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Full", "QuotaExceededError");
    };
  });
  await button(page, "Повторить").click();
  await expect(page.getByRole("region")).toContainText(summary);
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Не удалось обновить историю",
  );
  await expect(editor).toHaveValue(text);
});

test("an expired session hides private data and preserves the draft for retry", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/summarize", (r) =>
    r.fulfill(
      ++calls === 1
        ? { status: 401, json: { error: "Нужен ключ" } }
        : { json: result },
    ),
  );
  const editor = page.getByRole("textbox");
  await editor.fill(text);
  await editor.press("Control+Enter");
  const key = page.getByLabel("Ключ доступа к демонстрации");
  await expect(key).toBeVisible();
  await expect(button(page, "История")).toHaveCount(0);
  expect(await history(page)).toEqual([]);
  await key.fill("test-only");
  await button(page, "Открыть").click();
  await expect(editor).toHaveValue(text);
  await editor.press("Control+Enter");
  await expect(page.getByRole("region")).toContainText(summary);
  expect(await history(page)).toHaveLength(1);
});

test("cancel aborts the actual fetch signal without an error", async ({
  page,
}) => {
  await page.evaluate(() => {
    const original = window.fetch;
    window.fetch = (input, init) =>
      String(input) === "/api/summarize"
        ? new Promise<Response>((_, reject) =>
            init?.signal?.addEventListener("abort", () => {
              document.title = "aborted";
              reject(init.signal?.reason);
            }),
          )
        : original(input, init);
  });
  const editor = page.getByRole("textbox");
  await editor.fill(text);
  await editor.press("Control+Enter");
  await button(page, "Остановить").click();
  await expect(page).toHaveTitle("aborted");
  await expect(page.getByRole("status")).toHaveCount(0);
  await expect(editor).toBeEditable();
  await expect(editor).toHaveValue(text);
  expect(await history(page)).toEqual([]);
});

test("discussion, exact repeated quote, copy and restore", async ({
  page,
  context,
}, info) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await button(page, "Вставить пример").click();
  await button(page, /Спор без решения/).click();
  const field = page.getByRole("textbox");
  const raw = await field.inputValue();
  const lines = raw.split("\n");
  let start = 0;
  const mentions = lines.map((text, i) => {
    const item = { text, start, kind: i === 9 ? "open" : "option" };
    start += text.length + 1;
    return item;
  });
  const question = "Кто и когда перенесёт архив?";
  const json = {
    summary: "Перенос архива обсудили, решение отложили.",
    tasks: [],
    questions: [
      {
        description: "Перенести архив",
        question,
        options: [
          "Пятница после десяти",
          "Суббота утром",
          "Воскресенье ночью",
          "Понедельник до открытия",
        ],
        mentions,
      },
    ],
  };
  await page.route("**/api/summarize", (route) => route.fulfill({ json }));
  await button(page, "Подвести итоги").click();
  await expect(
    page.getByRole("heading", { name: "Нужно уточнить" }),
  ).toBeVisible();
  await expect(page.getByText(question)).toBeVisible();
  await button(page, "Скопировать всё").click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "Нужно уточнить",
  );
  await button(page, "Скопировать вопрос").click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    lines[9],
  );
  await page.reload();
  await button(page, "История").click();
  await button(page, /Перенос архива обсудили/).click();
  await button(page, /Ход обсуждения/).click();
  await expect(page.locator("blockquote")).toHaveCount(10);
  await page.evaluate(() =>
    Promise.allSettled(document.getAnimations().map((a) => a.finished)),
  );
  expect(
    (await new AxeBuilder({ page }).analyze()).violations.flatMap((v) =>
      v.nodes.map((n) => n.failureSummary),
    ),
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("heading", { name: "Нужно уточнить" })
    .evaluate((e) => e.scrollIntoView());
  await page.screenshot({
    path: "/tmp/itogi-review-" + info.project.name + ".png",
  });
  await button(page, /Выделить в тексте/)
    .nth(7)
    .click();
  expect(
    await field.evaluate((e: HTMLTextAreaElement) => e.selectionStart),
  ).toBe(raw.lastIndexOf(lines[4]));
});

test("changed deadline keeps original owner and both quotes", async ({
  page,
}) => {
  await button(page, "Вставить пример").click();
  await button(page, /Смена срока/).click();
  const field = page.getByRole("textbox");
  const raw = await field.inputValue();
  const [first, second] = raw.split("\n");
  const task = {
    description: "Подготовить отчёт по возвратам с разбивкой по магазинам",
    assignee: "Аня",
    deadline: "на пятницу",
    evidence: second,
    mentions: [
      { start: 0, text: first, kind: "confirm" },
      { start: first.length + 1, text: second, kind: "change" },
    ],
  };
  await page.route("**/api/summarize", (route) =>
    route.fulfill({
      json: { summary: "Срок сдачи отчёта перенесли.", tasks: [task] },
    }),
  );
  await button(page, "Подвести итоги").click();
  await button(page, /Аня.*на пятницу.*Ход обсуждения/).click();
  await expect(page.locator("blockquote")).toHaveText([first, second]);
  for (const [i, pos] of [0, first.length + 1].entries()) {
    await button(page, /Выделить в тексте/)
      .nth(i)
      .click();
    await expect(field).toBeFocused();
    expect(
      await field.evaluate((e: HTMLTextAreaElement) => e.selectionStart),
    ).toBe(pos);
  }
});
