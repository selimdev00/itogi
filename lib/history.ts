import { z } from "zod";
import { meeting, LIMIT } from "@/lib/meeting";

export const HISTORY_LIMIT = 10;
export const HISTORY_KEY = "itogi:history:v1";
const entry = z.object({
  id: z.string().min(1),
  at: z.number().int().min(0).max(8640000000000000),
  text: z.string().min(1).max(LIMIT),
  result: meeting,
});
export type Entry = z.infer<typeof entry>;

export function readHistory(): Entry[] {
  const data = localStorage.getItem(HISTORY_KEY);
  if (!data) return [];
  let rows: unknown;
  try {
    rows = JSON.parse(data);
  } catch {
    return [];
  }
  if (!Array.isArray(rows)) return [];
  return rows
    .flatMap((row) => {
      const saved = entry.safeParse(row);
      return saved.success ? [saved.data] : [];
    })
    .slice(0, HISTORY_LIMIT);
}

export function prepend(entries: Entry[], item: Entry) {
  return [
    item,
    ...entries.filter((e) => e.text.trim() !== item.text.trim()),
  ].slice(0, HISTORY_LIMIT);
}
