import { expect, it } from "vitest";
import { parseResult, sources } from "@/lib/generate";
import { meetingText, type ModelTask } from "@/lib/meeting";
import { CHANGES, DEBATE } from "@/lib/client";

function read(text: string, ...tasks: ModelTask[]) {
  return parseResult(
    JSON.stringify({ summary: "Встреча", tasks }),
    sources(text),
    text,
  );
}
const report: ModelTask = {
  description: "Подготовить отчёт с разбивкой по магазинам",
  mentions: [
    { source: 1, kind: "confirm", assignee: "Аня", deadline: "к среде" },
    { source: 2, kind: "change", deadline: "на пятницу" },
  ],
};
it("combines duplicate records in chronological order, preserving separate work", () => {
  const data = read(
    CHANGES,
    report,
    { ...report, mentions: report.mentions.toReversed() },
    {
      description: "Проверить остатки",
      mentions: [{ source: 3, kind: "confirm", assignee: "Аня" }],
    },
  );
  expect(data.tasks).toHaveLength(2);
  expect(data.tasks[0]).toMatchObject({
    assignee: "Аня",
    deadline: "на пятницу",
  });
  expect(data.tasks[0].mentions?.map((m) => m.text)).toEqual(
    CHANGES.split("\n").slice(0, 2),
  );
  expect(meetingText(data)).toContain("Ход обсуждения");
});
it("keeps deadline on handoff and ignores later speculation", () => {
  const data = read(CHANGES + "\nМиша: А может, к субботе?", {
    description: "Подготовить памятку",
    mentions: [
      { source: 4, kind: "confirm", assignee: "Миша", deadline: "к четвергу" },
      { source: 5, kind: "change", assignee: "Ира", deadline: "прежний" },
      { source: 7, kind: "option", assignee: "Миша", deadline: "к субботе" },
    ],
  });
  expect(data.tasks[0]).toMatchObject({
    assignee: "Ира",
    deadline: "к четвергу",
  });
});
it("retains each disputed occurrence and offsets through whitespace", () => {
  const text = "  \n" + DEBATE.replaceAll("\n", "\r\n  ");
  const data = read(text, {
    description: "Перенести архив",
    mentions: DEBATE.split("\n").map((_, i) => ({
      source: i + 1,
      kind: i === 9 ? "open" : "option",
    })),
    options: ["Пятница", "Суббота"],
    question: "Когда и кому поручить перенос?",
  });
  expect(data.tasks).toEqual([]);
  const issue = data.questions![0];
  expect(issue.mentions).toHaveLength(10);
  expect(issue.mentions[7].start).toBe(
    text.lastIndexOf(issue.mentions[4].text),
  );
  expect(meetingText(data)).toContain("Нужно уточнить");
  expect(meetingText(data)).toContain(issue.mentions[9].text);
});
it.each(["done", "cancel"] as const)(
  "excludes %s and does not reopen for a proposal",
  (kind) => {
    expect(
      read(CHANGES, {
        ...report,
        mentions: [
          ...report.mentions,
          { source: 3, kind },
          { source: 4, kind: "option" },
        ],
      }).tasks,
    ).toEqual([]);
  },
);
it("keeps distinct referents even for identical titles and multiple actions per turn", () => {
  const text = "Саша А: Проверю цены и остатки.\nСаша Б: Проверю цены.";
  const data = read(
    text,
    ...["Саша А", "Саша Б"].map((assignee, i): ModelTask => ({
      description: "Проверить цены",
      mentions: [{ source: i + 1, kind: "confirm", assignee }],
    })),
    {
      description: "Сверить остатки",
      mentions: [{ source: 1, kind: "confirm", assignee: "Саша А" }],
    },
  );
  expect(data.tasks.map((t) => t.assignee)).toEqual([
    "Саша А",
    "Саша А",
    "Саша Б",
  ]);
});
it("restores a dropped list of test conditions only for a deadline change", () => {
  const text =
    "Лиза: Проверю оплату к среде. И с картой, и без карты.\nИлья: Переносим срок на пятницу.";
  const data = read(text, { ...report, description: "Проверить оплату" });
  expect(data.tasks[0].description).toContain("И с картой, и без карты");
});
it("keeps an omitted closing turn as context without inventing a verdict", () => {
  const data = read(DEBATE, {
    description: "Перенести архив",
    question: "Когда переносить архив?",
    mentions: Array.from({ length: 9 }, (_, i) => ({
      source: i + 1,
      kind: "option",
    })),
  });
  expect(data.questions![0].mentions.at(-1)).toMatchObject({
    kind: "context",
    text: DEBATE.split("\n").at(-1),
  });
  expect(data.tasks).toHaveLength(0);
});
it("distinguishes an unassigned commitment from a dispute", () => {
  const data = read(
    "Решили собрать статистику до завтра. Кто возьмёт задачу, пока не решили.",
    {
      description: "Собрать статистику",
      question: "Кто будет собирать статистику?",
      mentions: [
        { source: 1, kind: "confirm", deadline: "до завтра" },
        { source: 2, kind: "open" },
      ],
    },
  );
  expect(data.tasks[0]).toMatchObject({
    deadline: "до завтра",
    assignee: null,
  });
  expect(data.questions).toBeUndefined();
});
it("folds a separately returned explicit correction into the only matching commitment", () => {
  const data = read(
    CHANGES,
    ...report.mentions
      .toReversed()
      .map((event) => ({ ...report, mentions: [event] })),
  );
  expect(data.tasks).toHaveLength(1);
  expect(data.tasks[0]).toMatchObject({
    assignee: "Аня",
    deadline: "на пятницу",
  });
});
