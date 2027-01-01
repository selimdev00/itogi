import { useId, useState, useEffect, useRef } from "react";
import { CalendarDays, ChevronDown, UserRound } from "lucide-react";
import {
  type Meeting,
  type Task,
  type Mention,
  type Question,
  labels,
  questionText,
  meetingText,
  taskText,
  NO_TASKS,
} from "@/lib/meeting";
import { afterLayout, scrollBehavior } from "@/lib/navigation";
import { Button, Expand, Heading } from "@/components/ui";
import { CopyButton } from "@/components/copy-button";

type Highlight = (quote: string, start?: number) => void;
function Quotes({
  mentions,
  highlight,
}: {
  mentions: (Partial<Mention> & { text: string })[];
  highlight: Highlight;
}) {
  return (
    <ol>
      {mentions.map(({ text, start, kind }, i) => (
        <li className="mt-3" key={i}>
          {mentions.length > 1 && kind && (
            <p className="text-sm font-bold text-muted">
              {i + 1}. {labels[kind]}
            </p>
          )}
          <blockquote className="my-2 rounded-md bg-quote px-4 py-2.5 font-serif leading-relaxed whitespace-pre-wrap italic">
            {text}
          </blockquote>
          <Button
            variant="link"
            className="mx-1.5 mb-1.5"
            onClick={() => highlight(text, start)}
          >
            Выделить в тексте
            {mentions.length > 1 && (
              <span className="sr-only">реплику {i + 1}</span>
            )}
          </Button>
        </li>
      ))}
    </ol>
  );
}

function QuestionRow({
  item,
  highlight,
}: {
  item: Question;
  highlight: Highlight;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <li className="border-t border-line py-5 last:border-b">
      <h3 className="text-[17px] font-bold">{item.description}</h3>
      <p className="mt-2">{item.question}</p>
      {item.options.length > 0 && (
        <ul className="my-3 list-disc space-y-1 pl-5 marker:text-accent">
          {item.options.map((o, i) => (
            <li key={i}>{o}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <Button
          variant="link"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          Ход обсуждения · {item.mentions.length}
          <ChevronDown className={open ? "rotate-180" : ""} />
        </Button>
        <CopyButton text={questionText(item)} label="Скопировать вопрос" />
      </div>
      <Expand open={open} id={id}>
        <Quotes mentions={item.mentions} highlight={highlight} />
      </Expand>
    </li>
  );
}

type TaskProps = {
  task: Task;
  open: boolean;
  onToggle: () => void;
  highlight: Highlight;
};

function TaskRow({ task, open, onToggle, highlight }: TaskProps) {
  const id = useId();
  return (
    <li className="border-t border-line py-3 last:border-b">
      <div className="flex items-start">
        <button
          type="button"
          className="group min-w-0 flex-1 py-2 pr-1 text-left text-[17px] font-[730] hover:text-accent motion-safe:transition-colors"
          aria-expanded={open}
          aria-controls={id}
          onClick={onToggle}
        >
          <span>{task.description}</span>
          <span className="mt-2.5 flex flex-wrap gap-x-4.5 gap-y-2 text-sm font-[550] text-muted [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1.5 [&_svg]:size-4">
            {task.assignee && (
              <span>
                <UserRound />
                {task.assignee}
              </span>
            )}
            {task.deadline && (
              <span>
                <CalendarDays />
                {task.deadline}
              </span>
            )}
            <span className="text-accent">
              {task.mentions && task.mentions.length > 1
                ? "Ход обсуждения · " + task.mentions.length
                : "Цитата"}
              <ChevronDown className="motion-safe:duration-250 ease-settle group-aria-expanded:rotate-180 motion-safe:transition-transform" />
            </span>
          </span>
        </button>
        <CopyButton text={taskText(task)} />
      </div>
      <Expand id={id} open={open}>
        <Quotes
          mentions={task.mentions ?? [{ text: task.evidence }]}
          highlight={highlight}
        />
      </Expand>
    </li>
  );
}

export function Results({
  data,
  highlight,
}: {
  data: Meeting;
  highlight: Highlight;
}) {
  const [opened, setOpened] = useState<number | null>(null);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const section = ref.current;
    if (!section) return;
    section.focus({ preventScroll: true });
    const stacked = window.matchMedia("(width < 64rem)");
    if (!stacked.matches) return;
    let cancelled = false;
    void afterLayout(section).then((focused) => {
      if (!cancelled && focused && stacked.matches) {
        section.scrollIntoView({ block: "start", behavior: scrollBehavior() });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return (
    <section
      aria-label="Итоги встречи"
      className="min-w-0 scroll-mt-6 pt-2.5 wrap-anywhere outline-none motion-safe:animate-reveal lg:motion-safe:[animation-delay:150ms]"
      tabIndex={-1}
      ref={ref}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Heading>Резюме встречи</Heading>
        <CopyButton text={meetingText(data)} label="Скопировать всё" />
      </div>
      <p className="mt-4 mb-8 font-serif text-[17px] leading-relaxed sm:text-[19px]">
        {data.summary}
      </p>
      <Heading>
        Задачи{" "}
        <span className="ml-1 align-middle font-sans text-base font-semibold text-accent">
          {data.tasks.length}
        </span>
      </Heading>
      {data.tasks.length ? (
        <ul className="mt-4">
          {data.tasks.map((task, i) => (
            <TaskRow
              key={task.evidence + i}
              task={task}
              open={opened === i}
              onToggle={() => setOpened(opened === i ? null : i)}
              highlight={highlight}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-4">{NO_TASKS}</p>
      )}
      {data.questions?.length ? (
        <div className="mt-8">
          <Heading>Нужно уточнить</Heading>
          <ul className="mt-4">
            {data.questions.map((item, i) => (
              <QuestionRow key={i} item={item} highlight={highlight} />
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
