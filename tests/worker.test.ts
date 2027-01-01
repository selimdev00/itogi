import { expect, it, vi } from "vitest";
import worker from "../worker";
import { MODEL } from "@/lib/generate";

const origin = "https://example.test/api/";
const key = "test-key";
const text = "Оля проверит отчёт.";
const meeting = {
  summary: "Обсудили отчёт.",
  tasks: [
    {
      description: "Проверить отчёт",
      assignee: "Оля",
      deadline: null,
      evidence: text,
    },
  ],
};

const model = {
  ...meeting,
  tasks: meeting.tasks.map(({ evidence: _, ...task }) => ({
    description: task.description,
    mentions: [{ source: 1, kind: "confirm", assignee: task.assignee }],
  })),
};
function setup() {
  const run = vi.fn().mockResolvedValue({
    choices: [{ message: { content: JSON.stringify(model) } }],
  });
  const limit = vi.fn().mockResolvedValue({ success: true });
  const env = { ITOGI_ACCESS_KEY: key, AI: { run }, REQUESTS: { limit } };
  const submit = (cookie = "") =>
    worker.fetch(
      new Request(origin + "summarize", {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ text }),
      }),
      env,
    );
  return { env, run, limit, submit };
}
function login(token = key) {
  return new Request(origin + "access", {
    method: "POST",
    headers: { authorization: "Bearer " + token },
  });
}
it("keeps the public API locked when a secret is absent or invalid", async () => {
  const { env, run, submit } = setup();
  expect(
    (await worker.fetch(login(), { ...env, ITOGI_ACCESS_KEY: undefined }))
      .status,
  ).toBe(503);
  expect((await worker.fetch(login("invalid"), env)).status).toBe(401);
  expect((await submit()).status).toBe(401);
  expect(run).not.toHaveBeenCalled();
});
it("checks cookie, quota and response grounding before returning results", async () => {
  const { env, run, limit, submit } = setup();
  const response = await worker.fetch(login(), env);
  const header = response.headers.get("set-cookie")!;
  expect(header).toMatch(/HttpOnly.*SameSite=Strict.*Secure/);
  const cookie = "other=1; " + header.split(";")[0];
  const check = () =>
    worker.fetch(new Request(origin + "access", { headers: { cookie } }), env);
  expect((await check()).status).toBe(204);
  const result = await submit(cookie);
  expect(await result.json()).toMatchObject(meeting);
  expect(run).toHaveBeenCalledWith(
    MODEL,
    expect.objectContaining({ reasoning_effort: "low" }),
    expect.anything(),
  );
  limit.mockResolvedValueOnce({ success: false });
  expect((await submit(cookie)).status).toBe(429);
  expect(run).toHaveBeenCalledTimes(1);
  run.mockResolvedValueOnce({
    response: JSON.stringify({
      ...model,
      tasks: [
        { ...model.tasks[0], mentions: [{ source: 7, kind: "confirm" }] },
      ],
    }),
  });
  expect((await submit(cookie)).status).toBe(502);
  env.ITOGI_ACCESS_KEY = "rotated";
  expect((await check()).status).toBe(401);
});
