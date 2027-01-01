import { meeting, type Meeting, type ModelTask, type Mention } from "./meeting";

export function locate(lines: string[], text: string) {
  let cursor = 0;
  return lines.map((line) => {
    const start = text.indexOf(line, cursor);
    if (start < 0) throw new Error("Missing transcript span");
    cursor = start + line.length;
    return { text: line, start };
  });
}
type Span = ReturnType<typeof locate>[number];

function literal(text: string, value?: string | null) {
  if (!value) return null;
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return (
    text.match(
      new RegExp("(?<![\\p{L}\\d])" + escaped + "(?![\\p{L}\\d])", "iu"),
    )?.[0] ?? null
  );
}

// Only collapse duplicates anchored to the same decision. Identical titles
// at unrelated points can refer to different people or deliverables.
function group(tasks: ModelTask[]) {
  const groups: ModelTask[] = [];
  const firstSource = (task: ModelTask) =>
    Math.min(...task.mentions.map((m) => m.source));
  for (const item of tasks.toSorted(
    (a, b) => firstSource(a) - firstSource(b),
  )) {
    const candidates = groups.filter(
      (g) => g.description.toLowerCase() === item.description.toLowerCase(),
    );
    // An isolated amendment can only attach to one unambiguous earlier task.
    const amendment = item.mentions.every((m) =>
      ["change", "cancel", "done"].includes(m.kind),
    );
    const same =
      amendment &&
      candidates.length === 1 &&
      firstSource(candidates[0]) < firstSource(item)
        ? candidates[0]
        : candidates.find((g) =>
            g.mentions.some((a) =>
              item.mentions.some(
                (b) =>
                  a.source === b.source &&
                  a.kind === b.kind &&
                  a.assignee === b.assignee &&
                  a.deadline === b.deadline,
              ),
            ),
          );
    if (!same) {
      groups.push({ ...item, mentions: [...item.mentions] });
      continue;
    }
    same.mentions.push(...item.mentions);
    same.question ||= item.question;
    same.options = [
      ...new Set([...(same.options ?? []), ...(item.options ?? [])]),
    ];
  }
  return groups;
}

// A speaker may enumerate scenarios in a separate sentence. If a later
// deadline-only correction shortened the title, retain the literal list.
function withConditions(
  description: string,
  mentions: Mention[],
  deadline: string | null,
) {
  const final = mentions.findLast(
    (m) => m.kind === "change" || m.kind === "confirm",
  );
  if (
    !deadline ||
    !final?.text.includes(deadline) ||
    mentions.length < 2 ||
    !/срок|перенос|перенес/iu.test(final.text) ||
    /вместо|исключ|отмен|убира|теперь только|больше не/iu.test(final.text)
  )
    return description;
  for (const m of mentions) {
    if (m === final) break;
    if (m.kind !== "confirm") continue;
    const pair = m.text.match(
      /[.!]\s+(И (?:с|со|при|без|на) [^.!?]{2,90}, и (?:просто )?(?:с|со|при|без|на) [^.!?]{2,90})[.!]/iu,
    )?.[1];
    if (!pair) continue;
    const words = pair.toLowerCase().match(/[а-яёa-z]{6,}/giu) ?? [];
    if (
      !words.length ||
      words.some((w) => description.toLowerCase().includes(w.slice(0, 5)))
    )
      continue;
    const extended = description.replace(/[.]$/, "") + ". " + pair + ".";
    if (extended.length <= 500) return extended;
  }
  return description;
}

export function resolve(
  summary: string,
  items: ModelTask[],
  spans: Span[],
): Meeting {
  const tasks: Meeting["tasks"] = [];
  const questions: NonNullable<Meeting["questions"]> = [];
  for (const item of group(items)) {
    const mentions: Mention[] = [];
    let assignee: string | null = null,
      deadline: string | null = null;
    let active = false,
      disputed = false,
      closed = false;
    const seen = new Set<string>();
    for (const event of item.mentions.sort((a, b) => a.source - b.source)) {
      const span = spans[event.source - 1];
      if (!span) throw new Error("Unknown transcript line");
      const key = JSON.stringify(event);
      if (seen.has(key)) continue;
      seen.add(key);
      // Leaving a field unassigned does not put an agreed action in doubt.
      const missingOwner =
        active &&
        !assignee &&
        !item.options?.length &&
        /^(?:кто (?:возьмёт|возьмет|будет делать|отвечает)[^.!?]{0,40}|(?:исполнител|ответственн)[а-яё]* )[^.!?]{0,25}(?:не (?:решили|назначили|выбрали|определили|определён|назначен)|нет)[.!]?$/iu.test(
          span.text,
        );
      const kind =
        event.kind === "open" && missingOwner ? "context" : event.kind;
      mentions.push({ ...span, kind });
      if (kind === "cancel" || kind === "done") {
        active = disputed = false;
        closed = true;
        assignee = deadline = null;
      } else if (kind === "open") {
        disputed = true;
      } else if (kind === "confirm" || kind === "change") {
        active = true;
        closed = disputed = false;
        assignee = literal(span.text, event.assignee) ?? assignee;
        if (
          !/прежн|без изменени|не меня|тот же|как раньше/iu.test(
            event.deadline ?? "",
          )
        )
          deadline = literal(span.text, event.deadline) ?? deadline;
      }
    }
    if (closed) continue;
    const { description } = item;
    const asksOnlyForOwner =
      active &&
      !assignee &&
      !item.options?.length &&
      /^(?:кто|кому|кем) /iu.test(item.question ?? "") &&
      !/или|когда|срок/iu.test(item.question ?? "") &&
      mentions.some(
        (m) =>
          m.kind === "confirm" &&
          /договорились|решили|задач[ау]/iu.test(m.text),
      );
    if (
      (item.question && !asksOnlyForOwner) ||
      disputed ||
      (!active && mentions.length > 1)
    ) {
      // When nearly the whole call is one unresolved discussion, show
      // omitted turns as context, without assigning them a decision.
      const linked = new Set(mentions.map((m) => m.start));
      if (
        items.length === 1 &&
        mentions.length + spans.length - linked.size <= 100 &&
        linked.size >= spans.length * 0.75 &&
        linked.size < spans.length
      ) {
        for (const span of spans) {
          if (!linked.has(span.start))
            mentions.push({ ...span, kind: "context" });
        }
        mentions.sort((a, b) => a.start - b.start);
      }
      questions.push({
        description,
        question: item.question || "Какой вариант согласовать?",
        options: [
          ...new Set(
            item.options
              ?.map((option) =>
                option.replace(/\s*\(source\s*:?\s*\d+\)/gi, "").trim(),
              )
              .filter(Boolean),
          ),
        ],
        mentions,
      });
    } else if (active) {
      const evidence = mentions.findLast(
        (m) => m.kind === "confirm" || m.kind === "change",
      )!.text;
      tasks.push({
        description: withConditions(description, mentions, deadline),
        assignee,
        deadline,
        evidence,
        mentions,
      });
    }
  }
  return meeting.parse({
    summary,
    tasks,
    ...(questions.length ? { questions } : {}),
  });
}
