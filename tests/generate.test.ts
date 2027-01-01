import { expect, it, vi } from "vitest";
import { generate } from "@/lib/generate";

const first = "Аня: Я сверю данные.";
const last = "Борис: Я отправлю отчёт.";
const long = [first, ...Array(23).fill("Обсуждение."), last].join("\n");
const task = {
  description: "Сверить данные",
  assignee: "Аня",
  deadline: null,
  source: 1,
};
const missed = {
  description: "Отправить отчёт",
  assignee: "Борис",
  deadline: null,
  source: 25,
};
const initial = {
  response: JSON.stringify({
    summary: "План готов.",
    tasks: [
      {
        description: task.description,
        mentions: [{ kind: "confirm", assignee: task.assignee, source: 1 }],
      },
    ],
  }),
};
const signal = new AbortController().signal;

it("skips the second call for short transcripts and covered promises", async () => {
  const run = vi.fn().mockResolvedValue(initial);
  await generate(first + "\n" + last, signal, { run });
  await generate(long.replace(last, "До встречи."), signal, { run });
  await generate(
    long.replace(last, "Оля: Я могу собрать отчёт. Я покажу, где он. Вот он."),
    signal,
    { run },
  );
  await generate(
    long.replace(last, "Оля: В таблице два листа. Я покажу, где итог. Вот он."),
    signal,
    { run },
  );
  expect(run).toHaveBeenCalledTimes(4);
});

it("adds a missed promise only once and keeps literal evidence", async () => {
  const run = vi
    .fn()
    .mockResolvedValueOnce(initial)
    .mockResolvedValueOnce({
      response: JSON.stringify({
        tasks: [task, { ...missed, assignee: "Оля" }, missed, missed],
      }),
    });
  const result = await generate(long, signal, { run });
  expect(result.tasks.map((t) => [t.assignee, t.evidence])).toEqual([
    ["Аня", first],
    ["Борис", last],
  ]);
});

it.each([
  "invalid JSON",
  JSON.stringify({ tasks: [{ ...missed, source: 26 }] }),
])(
  "retains the validated first answer on invalid review %s",
  async (response) => {
    const run = vi
      .fn()
      .mockResolvedValueOnce(initial)
      .mockResolvedValueOnce({ response });
    const result = await generate(long, signal, { run });
    expect(run).toHaveBeenCalledTimes(2);
    expect(result.tasks).toMatchObject([{ evidence: first }]);
  },
);
