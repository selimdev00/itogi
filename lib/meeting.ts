import { z } from "zod";

export const LIMIT = 30000;
export const EMPTY = "Вставьте текст встречи, чтобы подвести итоги.";
export const LONG = "Сократите текст до 30 000 знаков и попробуйте снова.";
export const NO_TASKS = "На встрече не договорились о конкретных задачах.";
export const transcript = z.string().max(LIMIT, LONG).trim().min(1, EMPTY);
const field = z.string().trim().min(1);
const task = z.strictObject({
  description: field.max(500),
  assignee: field.max(120).nullable(),
  deadline: field.max(120).nullable(),
  evidence: field.max(1200),
});
export const meeting = z.strictObject({
  summary: field.max(2400),
  tasks: z.array(task).max(40),
});

export const modelMeeting = meeting.extend({
  tasks: z
    .array(task.omit({ evidence: true }).extend({ source: z.int().positive() }))
    .max(40),
});
export type ModelTask = z.infer<typeof modelMeeting>["tasks"][number];
export type Meeting = z.infer<typeof meeting>;
export type Task = Meeting["tasks"][number];

export function taskText(task: Task) {
  return [task.assignee, task.description, task.deadline]
    .filter(Boolean)
    .join(" — ");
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
  ].join("\n");
}
