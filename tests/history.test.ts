import { afterEach, expect, it, vi } from "vitest";
import { prepend, readHistory, type Entry } from "@/lib/history";

const entry = (n: number): Entry => ({
  id: String(n),
  at: n,
  text: "Встреча " + n,
  result: { summary: "Тема " + n, tasks: [] },
});

afterEach(() => vi.unstubAllGlobals());

it("retains the ten most recent transcripts and replaces a repeated one", () => {
  let entries: Entry[] = [];
  for (let i = 0; i < 12; i++) entries = prepend(entries, entry(i));
  expect(entries.map((e) => e.at)).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  const updated = prepend(entries, { ...entry(15), text: " Встреча 7 " });
  expect(updated.map((e) => e.at)).toEqual([15, 11, 10, 9, 8, 6, 5, 4, 3, 2]);
});
it("handles corrupt storage and skips invalid records", () => {
  const getItem = vi
    .fn()
    .mockReturnValueOnce("{")
    .mockReturnValueOnce("null")
    .mockReturnValueOnce(
      JSON.stringify([entry(1), { ...entry(2), result: {} }, null, entry(3)]),
    );
  vi.stubGlobal("localStorage", { getItem });
  expect(readHistory()).toEqual([]);
  expect(readHistory()).toEqual([]);
  expect(readHistory()).toEqual([entry(1), entry(3)]);
});
