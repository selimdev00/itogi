import { describe, it, expect, vi, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/summarize/route";
import { POST as login } from "@/app/api/access/route";
import { authorized, session } from "@/lib/access";
import { parseResult, generate, Offline, sources } from "@/lib/generate";
import { createBudget } from "@/lib/budget";
import { LIMIT, meetingText, NO_TASKS } from "@/lib/meeting";

vi.mock("@/lib/generate", async (load) => ({
  ...(await load<typeof import("@/lib/generate")>()),
  generate: vi.fn(),
}));
const text = "Аня проверит форму.";
const task = {
  description: "Проверить форму",
  assignee: "Аня",
  deadline: null,
  evidence: text,
};
const sample = { summary: "Обсудили форму.", tasks: [task] };
function request(body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest("http://localhost/api/summarize", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", ...headers },
  });
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
describe("output", () => {
  const modelTask = {
    kind: "confirm",
    assignee: task.assignee,
    deadline: null,
    source: 1,
  };
  const json = (changes = {}) =>
    JSON.stringify({
      ...sample,
      tasks: [
        {
          description: task.description,
          mentions: [{ ...modelTask, ...changes }],
        },
      ],
    });
  it("uses the original source including the speaker", () => {
    const line = "[01:05] Аня: Я проверю форму.";
    expect(
      parseResult(json({ source: 2 }), sources("Обсуждение.\n\n" + line))
        .tasks[0],
    ).toMatchObject({ ...task, evidence: line });
  });
  it("keeps long unbroken transcripts within the source size limit", () => {
    const input = "обсуждение ".repeat(1200) + "\n" + text;
    const lines = sources(input);
    expect(
      lines.every((s) => s.length > 0 && s.length <= 1200 && input.includes(s)),
    ).toBe(true);
    expect(lines.at(-1)).toBe(text);
  });
  it("rejects invented or invalid sources", () => {
    for (const source of [0, 2, 1.5, "1"])
      expect(() => parseResult(json({ source }), [text])).toThrow();
    expect(() => parseResult(json({ evidence: "Другое" }), [text])).toThrow();
  });
  it("keeps the original casing when a deadline starts a sentence", () => {
    const line = "Катя: До пятницы нужно проверить расписание.";
    const item = parseResult(json({ assignee: null, deadline: "до пятницы" }), [
      line,
    ]).tasks[0];
    expect(item).toMatchObject({
      assignee: null,
      deadline: "До пятницы",
      evidence: line,
    });
  });
  it("omits ungrounded assignments and release dates", () => {
    expect(
      parseResult(json({ assignee: "Борис", deadline: "в пятницу" }), [
        text,
        "Борис: Релиз в пятницу.",
      ]).tasks[0],
    ).toMatchObject({ deadline: null, assignee: null });
  });
  it("rejects invalid structured output", () =>
    expect(() => parseResult('{"summary":"ok"}', [text])).toThrow());
  it("explicitly describes no actions", () =>
    expect(meetingText({ ...sample, tasks: [] })).toContain(NO_TASKS));
});
describe("request", () => {
  it.each([
    ["   ", 400],
    ["x".repeat(LIMIT + 1), 413],
    ["x".repeat(LIMIT * 7), 413],
  ] as const)("validates input %#", async (value, status) => {
    vi.stubEnv("ITOGI_ACCESS_KEY", "");
    expect((await POST(request({ text: value }))).status).toBe(status);
    expect(generate).not.toHaveBeenCalled();
  });
  it("does not accept cross-site requests", async () => {
    vi.stubEnv("ITOGI_ACCESS_KEY", "");
    expect(
      (await POST(request({ text }, { "sec-fetch-site": "cross-site" })))
        .status,
    ).toBe(403);
  });
  it("rejects bad access keys and expired or modified sessions", async () => {
    vi.stubEnv("ITOGI_ACCESS_KEY", "sample");
    expect(login(request({}, { authorization: "Bearer wrong" })).status).toBe(
      401,
    );
    expect((await POST(request({ text }))).status).toBe(401);
    expect(authorized(session(Date.now() - 1000)!)).toBe(false);
    expect(authorized(session()! + "1")).toBe(false);
    expect(generate).not.toHaveBeenCalled();
  });
  it("exchanges access for an HTTP-only cookie and returns a private response", async () => {
    vi.stubEnv("ITOGI_ACCESS_KEY", "sample");
    const res = login(request({}, { authorization: "Bearer sample" }));
    const cookie = res.headers.get("set-cookie")!;
    expect(cookie).toMatch(/httponly/i);
    expect(cookie).not.toContain("sample");
    vi.mocked(generate).mockResolvedValueOnce(sample);
    const result = await POST(
      request({ text }, { cookie: cookie.split(";")[0] }),
    );
    expect(result.headers.get("cache-control")).toContain("no-store");
    expect(await result.json()).toEqual(sample);
  });
  it("keeps upstream details private", async () => {
    vi.stubEnv("ITOGI_ACCESS_KEY", "");
    vi.mocked(generate)
      .mockRejectedValueOnce(new Error("private"))
      .mockRejectedValueOnce(new Offline());
    const result = await POST(request({ text }));
    expect(result.status).toBe(502);
    expect(await result.text()).not.toContain("private");
    expect((await POST(request({ text }))).status).toBe(503);
  });
  it("limits simultaneous, rolling and cumulative requests", () => {
    const reserve = createBudget(2, 3, 1);
    const first = reserve(0);
    expect(reserve(1)).toBe("busy");
    if (typeof first === "function") first();
    const second = reserve(5);
    if (typeof second === "function") second();
    expect(reserve(50)).toBe("busy");
    expect(typeof reserve(60000)).toBe("function");
    expect(reserve(150000)).toBe("exhausted");
  });
});
