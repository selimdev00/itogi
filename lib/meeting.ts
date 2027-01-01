import { z } from "zod";

export const LIMIT = 30000;
export const EMPTY = "Вставьте текст встречи, чтобы подвести итоги.";
export const LONG = "Сократите текст до 30 000 знаков и попробуйте снова.";
export const NO_TASKS = "На встрече не договорились о конкретных задачах.";
export const transcript = z
  .string()
  .max(LIMIT, LONG)
  .refine((value) => !!value.trim(), EMPTY);
const field = z.string().trim().min(1);
export const labels = {
  context: "Контекст",
  confirm: "Договорённость",
  change: "Изменение",
  option: "Предложение",
  open: "Нет решения",
  cancel: "Отменено",
  done: "Выполнено",
};
const kind = z.enum(Object.keys(labels) as (keyof typeof labels)[]);
const mention = z.strictObject({
  kind,
  text: field.max(1200),
  start: z.int().nonnegative().max(LIMIT),
});
const details = {
  description: field.max(500),
  assignee: field.max(120).nullable(),
  deadline: field.max(120).nullable(),
};
const task = z.strictObject({
  ...details,
  evidence: field.max(1200),
  mentions: z.array(mention).min(1).max(100).optional(),
});
const question = z.strictObject({
  description: details.description,
  question: field.max(500),
  options: z.array(field.max(300)).max(40),
  mentions: z.array(mention).min(1).max(100),
});
export const meeting = z.strictObject({
  summary: field.max(2400),
  tasks: z.array(task).max(40),
  questions: z.array(question).max(40).optional(),
});
export const modelEvent = z.strictObject({
  source: z.int().positive(),
  kind: kind.exclude(["context"]),
  assignee: details.assignee.optional(),
  deadline: details.deadline.optional(),
});
export const modelMeeting = z.strictObject({
  summary: meeting.shape.summary,
  tasks: z
    .array(
      z.strictObject({
        description: details.description,
        mentions: z.array(modelEvent).min(1).max(100),
        question: question.shape.question.nullish(),
        options: question.shape.options.nullish(),
      }),
    )
    .max(80),
});
export type ModelTask = z.infer<typeof modelMeeting>["tasks"][number];
export type Meeting = z.infer<typeof meeting>;
export type Task = Meeting["tasks"][number];
export type Mention = z.infer<typeof mention>;
export type Question = z.infer<typeof question>;

function chronology(mentions: Mention[]) {
  return mentions
    .map((m, i) => i + 1 + ". " + labels[m.kind] + " — " + m.text)
    .join("\n");
}
export function questionText(item: Question) {
  return [
    item.description,
    item.question,
    ...item.options.map((o) => "• " + o),
    chronology(item.mentions),
  ].join("\n");
}
export function taskText(task: Task) {
  const title = [task.assignee, task.description, task.deadline]
    .filter(Boolean)
    .join(" — ");
  return task.mentions && task.mentions.length > 1
    ? title + "\nХод обсуждения\n" + chronology(task.mentions)
    : title;
}
export function meetingText(data: Meeting) {
  return [
    "Резюме встречи",
    data.summary,
    "",
    "Задачи",
    data.tasks.length
      ? data.tasks.map((t) => "• " + taskText(t)).join("\n")
      : NO_TASKS,
    ...(data.questions?.length
      ? ["", "Нужно уточнить", data.questions.map(questionText).join("\n\n")]
      : []),
  ].join("\n");
}
