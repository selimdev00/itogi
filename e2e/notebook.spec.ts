import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
const transcript = "Релиз в пятницу. Аня проверит форму.";
const sample = {
  summary: "Релиз в пятницу.",
  tasks: [
    {
      description: "Проверить форму",
      assignee: "Аня",
      deadline: null,
      evidence: "Аня проверит форму.",
    },
  ],
};

test.beforeEach(async ({ page }) => {
  await page.goto("/#key=test-only");
  await expect(page.getByRole("textbox")).toBeVisible();
  await expect(page).toHaveURL("/");
});
test("validation and undo", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/summarize", async (route) => {
    requests++;
    await route.abort();
  });
  await page.getByRole("textbox").fill("   ");
  await page.getByRole("button", { name: "Подвести итоги" }).click();
  await expect(page.getByRole("status")).toContainText("Вставьте текст");
  expect(requests).toBe(0);
  await page.getByRole("textbox").fill(transcript);
  await page.getByText("Очистить").click();
  await page.getByText("Вернуть текст").click();
  await expect(page.getByRole("textbox")).toHaveValue(transcript);
});
test("keyboard submit, error recovery, evidence and editing", async ({
  page,
}) => {
  let n = 0;
  await page.route("**/api/summarize", async (route) => {
    expect(route.request().postDataJSON()).toEqual({ text: transcript });
    if (!n++)
      return route.fulfill({
        status: 502,
        json: { error: "Произошла ошибка" },
      });
    return route.fulfill({ json: sample });
  });
  const editor = page.getByRole("textbox");
  await editor.fill(transcript);
  await editor.press("Control+Enter");
  await expect(page.getByRole("status")).toHaveText("Произошла ошибка");
  await expect(editor).toHaveValue(transcript);
  await page.getByRole("button", { name: "Повторить" }).click();
  await page.getByText("Цитата").click();
  await expect(page.locator("blockquote")).toHaveText(sample.tasks[0].evidence);
  await page.getByText("Выделить в тексте").click();
  expect(
    await editor.evaluate((e: HTMLTextAreaElement) =>
      e.value.slice(e.selectionStart, e.selectionEnd),
    ),
  ).toBe(sample.tasks[0].evidence);
  await editor.fill("Изменения");
  await expect(page.getByRole("region", { name: "Итоги встречи" })).toHaveCount(
    0,
  );
});
test("session, loading, no actions and accessible layout", async ({ page }) => {
  await page.reload();
  await page.getByText("Вставить пример").click();
  let finish!: () => void;
  const wait = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route("**/api/summarize", async (route) => {
    await wait;
    await route.fulfill({ json: { summary: "Обсудили тему.", tasks: [] } });
  });
  await page.getByRole("button", { name: "Подвести итоги" }).click();
  await expect(
    page.getByRole("button", { name: "Подводим итоги…" }),
  ).toBeDisabled();
  finish();
  await expect(
    page.getByText(/не договорились о конкретных задачах/),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  const audit = await new AxeBuilder({ page }).analyze();
  expect(
    audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
});
test("copy result and task", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.route("**/api/summarize", (r) => r.fulfill({ json: sample }));
  await page.getByRole("textbox").fill(transcript);
  await page.getByRole("button", { name: "Подвести итоги" }).click();
  await page.getByText("Скопировать всё").click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    sample.summary,
  );
  await page.getByRole("button", { name: "Скопировать задачу" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "Аня — Проверить форму",
  );
});
test("help, long excerpts and keyboard focus", async ({ page }) => {
  await page.getByRole("button", { name: "Как это работает" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  const editor = page.getByRole("textbox");
  await editor.fill("Обсуждение. ".repeat(600) + transcript);
  await page.route("**/api/summarize", (r) => r.fulfill({ json: sample }));
  await page.getByRole("button", { name: "Подвести итоги" }).click();
  await page.getByText("Цитата").click();
  await page.getByText("Выделить в тексте").click();
  await expect(editor).toBeFocused();
  await expect
    .poll(() =>
      editor.evaluate((e) => e.scrollHeight - e.scrollTop - e.clientHeight),
    )
    .toBeLessThan(80);
});

test("focusing the editor leaves the paper and margin unchanged", async ({
  page,
}) => {
  const editor = page.getByRole("textbox");
  const appearance = () =>
    editor.evaluate((field) => {
      const style = getComputedStyle(field);
      const paper = field.parentElement!;
      const margin = getComputedStyle(paper, "::after");
      return [
        style.outlineStyle,
        style.boxShadow,
        getComputedStyle(paper).boxShadow,
        margin.width,
        margin.backgroundColor,
      ];
    });
  const before = await appearance();
  await editor.focus();
  await expect(editor).toBeFocused();
  expect(await appearance()).toEqual(before);
  await page.keyboard.press("Tab");
  await expect(editor).not.toBeFocused();
});

test("reduced motion and retaining results on a failed refresh", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  let first = true;
  await page.route("**/api/summarize", (route) => {
    if (first) {
      first = false;
      return route.fulfill({ json: sample });
    }
    return route.fulfill({ status: 503, json: { error: "Попробуйте позже." } });
  });
  await page.getByRole("textbox").fill(transcript);
  await page.getByRole("button", { name: "Подвести итоги" }).click();
  const result = page.getByRole("region", { name: "Итоги встречи" });
  await expect(result).toHaveCSS("animation-name", "none");
  await expect(page.getByRole("main")).toHaveCSS("transition-duration", "0s");
  await page.getByText("Цитата").click();
  await expect(page.getByRole("blockquote")).toBeVisible();
  await page.getByRole("button", { name: "Обновить итоги" }).click();
  await expect(page.getByText("Попробуйте позже.")).toBeVisible();
  await expect(result).toContainText(sample.summary);
  await expect(page.getByRole("textbox")).toHaveValue(transcript);
});
